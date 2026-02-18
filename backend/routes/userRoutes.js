const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcrypt');
const db = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

// جلب الملف الشخصي للمستخدم الحالي
router.get('/profile', authMiddleware, async (req, res) => {
    try {
        const user = await db.get(
            `SELECT id, email, phone, full_name, role, created_at 
             FROM users WHERE id = ?`,
            [req.user.id]
        );

        res.json(user);
    } catch (error) {
        console.error('Error fetching profile:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الملف الشخصي' });
    }
});

// تحديث الملف الشخصي
router.put('/profile', authMiddleware, [
    body('fullName').notEmpty().withMessage('الاسم مطلوب'),
    body('email').isEmail().withMessage('البريد الإلكتروني غير صالح'),
    body('phone').notEmpty().withMessage('رقم الهاتف مطلوب')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { fullName, email, phone } = req.body;

    try {
        // التحقق من عدم استخدام البريد أو الهاتف من قبل مستخدم آخر
        const existingUser = await db.get(
            `SELECT id FROM users WHERE (email = ? OR phone = ?) AND id != ?`,
            [email, phone, req.user.id]
        );

        if (existingUser) {
            return res.status(400).json({ 
                error: 'البريد الإلكتروني أو رقم الهاتف مستخدم من قبل حساب آخر' 
            });
        }

        await db.run(
            `UPDATE users SET full_name = ?, email = ?, phone = ?, updated_at = CURRENT_TIMESTAMP 
             WHERE id = ?`,
            [fullName, email, phone, req.user.id]
        );

        res.json({ 
            success: true, 
            message: 'تم تحديث الملف الشخصي بنجاح' 
        });

    } catch (error) {
        console.error('Error updating profile:', error);
        res.status(500).json({ error: 'حدث خطأ في تحديث الملف الشخصي' });
    }
});

// تغيير كلمة المرور
router.put('/change-password', authMiddleware, [
    body('currentPassword').notEmpty().withMessage('كلمة المرور الحالية مطلوبة'),
    body('newPassword').isLength({ min: 8 }).withMessage('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { currentPassword, newPassword } = req.body;

    try {
        // جلب المستخدم مع كلمة المرور
        const user = await db.get(
            'SELECT password_hash FROM users WHERE id = ?',
            [req.user.id]
        );

        // التحقق من كلمة المرور الحالية
        const validPassword = await bcrypt.compare(currentPassword, user.password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة' });
        }

        // تشفير كلمة المرور الجديدة
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await db.run(
            'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [hashedPassword, req.user.id]
        );

        res.json({ 
            success: true, 
            message: 'تم تغيير كلمة المرور بنجاح' 
        });

    } catch (error) {
        console.error('Error changing password:', error);
        res.status(500).json({ error: 'حدث خطأ في تغيير كلمة المرور' });
    }
});

// جلب عناوين المستخدم
router.get('/addresses', authMiddleware, async (req, res) => {
    try {
        const addresses = await db.all(
            `SELECT * FROM addresses 
             WHERE user_id = ? 
             ORDER BY is_default DESC, created_at DESC`,
            [req.user.id]
        );

        res.json(addresses);
    } catch (error) {
        console.error('Error fetching addresses:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب العناوين' });
    }
});

// إضافة عنوان جديد
router.post('/addresses', authMiddleware, [
    body('addressLine').notEmpty().withMessage('العنوان مطلوب'),
    body('city').notEmpty().withMessage('المدينة مطلوبة')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { addressLine, city, notes, isDefault } = req.body;

    try {
        if (isDefault) {
            // إزالة الخاصية الافتراضية من العناوين الأخرى
            await db.run(
                'UPDATE addresses SET is_default = 0 WHERE user_id = ?',
                [req.user.id]
            );
        }

        const result = await db.run(
            `INSERT INTO addresses (user_id, address_line, city, notes, is_default)
             VALUES (?, ?, ?, ?, ?)`,
            [req.user.id, addressLine, city, notes, isDefault ? 1 : 0]
        );

        res.status(201).json({
            success: true,
            addressId: result.lastID,
            message: 'تم إضافة العنوان بنجاح'
        });

    } catch (error) {
        console.error('Error adding address:', error);
        res.status(500).json({ error: 'حدث خطأ في إضافة العنوان' });
    }
});

// تحديث عنوان
router.put('/addresses/:id', authMiddleware, [
    body('addressLine').notEmpty().withMessage('العنوان مطلوب'),
    body('city').notEmpty().withMessage('المدينة مطلوبة')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { addressLine, city, notes, isDefault } = req.body;

    try {
        // التحقق من ملكية العنوان
        const address = await db.get(
            'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
            [id, req.user.id]
        );

        if (!address) {
            return res.status(404).json({ error: 'العنوان غير موجود' });
        }

        if (isDefault) {
            // إزالة الخاصية الافتراضية من العناوين الأخرى
            await db.run(
                'UPDATE addresses SET is_default = 0 WHERE user_id = ?',
                [req.user.id]
            );
        }

        await db.run(
            `UPDATE addresses 
             SET address_line = ?, city = ?, notes = ?, is_default = ?
             WHERE id = ?`,
            [addressLine, city, notes, isDefault ? 1 : 0, id]
        );

        res.json({
            success: true,
            message: 'تم تحديث العنوان بنجاح'
        });

    } catch (error) {
        console.error('Error updating address:', error);
        res.status(500).json({ error: 'حدث خطأ في تحديث العنوان' });
    }
});

// حذف عنوان
router.delete('/addresses/:id', authMiddleware, async (req, res) => {
    const { id } = req.params;

    try {
        // التحقق من ملكية العنوان
        const address = await db.get(
            'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
            [id, req.user.id]
        );

        if (!address) {
            return res.status(404).json({ error: 'العنوان غير موجود' });
        }

        await db.run('DELETE FROM addresses WHERE id = ?', [id]);

        res.json({
            success: true,
            message: 'تم حذف العنوان بنجاح'
        });

    } catch (error) {
        console.error('Error deleting address:', error);
        res.status(500).json({ error: 'حدث خطأ في حذف العنوان' });
    }
});

// تعيين عنوان كافتراضي
router.put('/addresses/:id/default', authMiddleware, async (req, res) => {
    const { id } = req.params;

    try {
        // التحقق من ملكية العنوان
        const address = await db.get(
            'SELECT * FROM addresses WHERE id = ? AND user_id = ?',
            [id, req.user.id]
        );

        if (!address) {
            return res.status(404).json({ error: 'العنوان غير موجود' });
        }

        // إزالة الخاصية الافتراضية من العناوين الأخرى
        await db.run('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [req.user.id]);

        // تعيين العنوان الجديد كافتراضي
        await db.run('UPDATE addresses SET is_default = 1 WHERE id = ?', [id]);

        res.json({
            success: true,
            message: 'تم تعيين العنوان كافتراضي'
        });

    } catch (error) {
        console.error('Error setting default address:', error);
        res.status(500).json({ error: 'حدث خطأ في تعيين العنوان الافتراضي' });
    }
});

// جلب طلبات المستخدم مع التفاصيل
router.get('/orders', authMiddleware, async (req, res) => {
    try {
        const orders = await db.all(
            `SELECT o.*, 
                    (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as items_count
             FROM orders o
             WHERE o.user_id = ?
             ORDER BY o.created_at DESC`,
            [req.user.id]
        );

        res.json(orders);
    } catch (error) {
        console.error('Error fetching user orders:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الطلبات' });
    }
});

// جلب تفاصيل طلب معين للمستخدم
router.get('/orders/:id', authMiddleware, async (req, res) => {
    try {
        const order = await db.get(
            `SELECT o.*, a.address_line, a.city, a.notes as address_notes
             FROM orders o
             LEFT JOIN addresses a ON o.address_id = a.id
             WHERE o.id = ? AND o.user_id = ?`,
            [req.params.id, req.user.id]
        );

        if (!order) {
            return res.status(404).json({ error: 'الطلب غير موجود' });
        }

        const items = await db.all(
            `SELECT oi.*, mi.name_ar, mi.name_en, mi.image_url
             FROM order_items oi
             JOIN menu_items mi ON oi.menu_item_id = mi.id
             WHERE oi.order_id = ?`,
            [order.id]
        );

        const history = await db.all(
            `SELECT * FROM order_status_history 
             WHERE order_id = ? 
             ORDER BY created_at ASC`,
            [order.id]
        );

        res.json({ order, items, history });
    } catch (error) {
        console.error('Error fetching order details:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب تفاصيل الطلب' });
    }
});

// إعادة طلب (تكرار طلب سابق)
router.post('/orders/:id/reorder', authMiddleware, async (req, res) => {
    try {
        // جلب الطلب القديم
        const oldOrder = await db.get(
            'SELECT * FROM orders WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );

        if (!oldOrder) {
            return res.status(404).json({ error: 'الطلب غير موجود' });
        }

        // جلب عناصر الطلب القديم
        const oldItems = await db.all(
            'SELECT * FROM order_items WHERE order_id = ?',
            [oldOrder.id]
        );

        // بدء معاملة
        await db.run('BEGIN TRANSACTION');

        // إنشاء طلب جديد
        const orderNumber = 'ORD' + Date.now() + Math.floor(Math.random() * 1000);
        
        const orderResult = await db.run(
            `INSERT INTO orders (order_number, user_id, restaurant_id, address_id, total_amount, payment_method, notes, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'CREATED')`,
            [orderNumber, req.user.id, oldOrder.restaurant_id, oldOrder.address_id, 
             oldOrder.total_amount, oldOrder.payment_method, 'طلب متكرر', 'CREATED']
        );

        const newOrderId = orderResult.lastID;

        // نسخ عناصر الطلب
        for (const item of oldItems) {
            await db.run(
                `INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price)
                 VALUES (?, ?, ?, ?)`,
                [newOrderId, item.menu_item_id, item.quantity, item.unit_price]
            );
        }

        // إضافة سجل الحالة
        await db.run(
            `INSERT INTO order_status_history (order_id, status, changed_by)
             VALUES (?, ?, ?)`,
            [newOrderId, 'CREATED', req.user.id]
        );

        await db.run('COMMIT');

        res.status(201).json({
            success: true,
            orderNumber,
            orderId: newOrderId,
            message: 'تم إعادة الطلب بنجاح'
        });

    } catch (error) {
        await db.run('ROLLBACK');
        console.error('Error reordering:', error);
        res.status(500).json({ error: 'حدث خطأ في إعادة الطلب' });
    }
});

module.exports = router;