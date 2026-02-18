const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authMiddleware } = require('../middleware/auth');
const whatsappService = require('../services/whatsappService');

// إنشاء طلب جديد
router.post('/', authMiddleware, [
    body('items').isArray().withMessage('يجب إرسال قائمة العناصر'),
    body('addressId').notEmpty().withMessage('عنوان التوصيل مطلوب'),
    body('paymentMethod').isIn(['cash', 'card']).withMessage('طريقة دفع غير صالحة')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { items, addressId, notes, paymentMethod } = req.body;
    const userId = req.user.id;

    try {
        // بدء معاملة
        await db.run('BEGIN TRANSACTION');

        // إنشاء رقم طلب فريد
        const orderNumber = 'ORD' + Date.now() + Math.floor(Math.random() * 1000);

        // حساب المجموع الكلي
        let totalAmount = 0;
        for (const item of items) {
            const menuItem = await db.get('SELECT price FROM menu_items WHERE id = ?', [item.id]);
            if (!menuItem) {
                throw new Error(`العنصر ${item.id} غير موجود`);
            }
            totalAmount += menuItem.price * item.quantity;
        }

        // إنشاء الطلب
        const orderResult = await db.run(
            `INSERT INTO orders (order_number, user_id, restaurant_id, address_id, total_amount, payment_method, notes, status)
             VALUES (?, ?, 1, ?, ?, ?, ?, 'CREATED')`,
            [orderNumber, userId, addressId, totalAmount, paymentMethod, notes]
        );

        const orderId = orderResult.lastID;

        // إضافة عناصر الطلب
        for (const item of items) {
            const menuItem = await db.get('SELECT price FROM menu_items WHERE id = ?', [item.id]);
            await db.run(
                `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price)
                 VALUES (?, ?, ?, ?)`,
                [orderId, item.id, item.quantity, menuItem.price]
            );
        }

        // إضافة سجل الحالة
        await db.run(
            `INSERT INTO order_status_history (order_id, status, changed_by)
             VALUES (?, ?, ?)`,
            [orderId, 'CREATED', userId]
        );

        // إنهاء المعاملة
        await db.run('COMMIT');

        // إرسال إشعار واتساب
        const user = await db.get('SELECT phone, full_name FROM users WHERE id = ?', [userId]);
        if (user && user.phone) {
            const trackingLink = `${process.env.BASE_URL || 'http://localhost:3000'}/tracking.html?order=${orderNumber}`;
            const message = `مرحباً ${user.full_name} 👋\n\nتم إنشاء طلبك رقم #${orderNumber} في مطعم سوليد فرايد تشيكن بنجاح ✅\n\nيمكنك تتبع طلبك عبر الرابط:\n${trackingLink}\n\nشكراً لاختيارك لنا ❤️`;
            
            // إرسال في الخلفية (لا ننتظر النتيجة)
            whatsappService.sendMessage(user.phone, message, orderId);
        }

        res.status(201).json({
            success: true,
            orderNumber,
            orderId,
            message: 'تم إنشاء الطلب بنجاح'
        });

    } catch (error) {
        await db.run('ROLLBACK');
        console.error('Error creating order:', error);
        res.status(500).json({ error: 'حدث خطأ في إنشاء الطلب' });
    }
});

// جلب طلبات المستخدم الحالي
router.get('/my-orders', authMiddleware, async (req, res) => {
    try {
        const orders = await db.all(
            `SELECT * FROM orders 
             WHERE user_id = ? 
             ORDER BY created_at DESC`,
            [req.user.id]
        );

        res.json(orders);
    } catch (error) {
        console.error('Error fetching user orders:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الطلبات' });
    }
});

// تتبع طلب معين
router.get('/:orderNumber/track', async (req, res) => {
    try {
        const { orderNumber } = req.params;

        // جلب الطلب
        const order = await db.get(
            `SELECT o.*, u.full_name, u.phone, u.email,
                    a.address_line, a.city, a.notes as address_notes
             FROM orders o
             JOIN users u ON o.user_id = u.id
             LEFT JOIN addresses a ON o.address_id = a.id
             WHERE o.order_number = ?`,
            [orderNumber]
        );

        if (!order) {
            return res.status(404).json({ error: 'الطلب غير موجود' });
        }

        // جلب عناصر الطلب
        const items = await db.all(
            `SELECT oi.*, mi.name_ar, mi.name_en, mi.image_url
             FROM order_items oi
             JOIN menu_items mi ON oi.menu_item_id = mi.id
             WHERE oi.order_id = ?`,
            [order.id]
        );

        // جلب تاريخ الحالات
        const history = await db.all(
            `SELECT * FROM order_status_history 
             WHERE order_id = ? 
             ORDER BY created_at ASC`,
            [order.id]
        );

        res.json({
            order,
            items,
            history,
            address: order.address_id ? {
                address_line: order.address_line,
                city: order.city,
                notes: order.address_notes
            } : null
        });

    } catch (error) {
        console.error('Error tracking order:', error);
        res.status(500).json({ error: 'حدث خطأ في تتبع الطلب' });
    }
});

// التحقق من صحة السلة قبل الدفع
router.post('/validate-cart', authMiddleware, async (req, res) => {
    const { items } = req.body;

    try {
        const validatedItems = [];
        const updatedPrices = {};

        for (const item of items) {
            const menuItem = await db.get(
                'SELECT * FROM menu_items WHERE id = ? AND is_available = 1',
                [item.id]
            );

            if (!menuItem) {
                return res.status(400).json({
                    valid: false,
                    error: `العنصر ${item.name || item.id} غير متوفر حالياً`
                });
            }

            // التحقق من تغير السعر
            if (menuItem.price !== item.price) {
                updatedPrices[item.id] = menuItem.price;
            }

            validatedItems.push({
                ...item,
                price: menuItem.price,
                name: menuItem.name_ar
            });
        }

        res.json({
            valid: true,
            items: validatedItems,
            updatedPrices: Object.keys(updatedPrices).length > 0 ? updatedPrices : null,
            total: validatedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0)
        });

    } catch (error) {
        console.error('Error validating cart:', error);
        res.status(500).json({ error: 'حدث خطأ في التحقق من السلة' });
    }
});

module.exports = router;