const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const whatsappService = require('../services/whatsappService');

// جميع مسارات المسؤول تتطلب صلاحيات مسؤول
router.use(authMiddleware, adminMiddleware);

// ==================== لوحة التحكم ====================

// إحصائيات لوحة التحكم
router.get('/dashboard', async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];

        const stats = {
            todayOrders: 0,
            pendingOrders: 0,
            totalRevenue: 0,
            newCustomers: 0
        };

        // طلبات اليوم
        const todayOrders = await db.get(
            `SELECT COUNT(*) as count FROM orders WHERE DATE(created_at) = ?`,
            [today]
        );
        stats.todayOrders = todayOrders.count;

        // الطلبات قيد الانتظار
        const pendingOrders = await db.get(
            `SELECT COUNT(*) as count FROM orders WHERE status NOT IN ('DELIVERED', 'CANCELLED')`
        );
        stats.pendingOrders = pendingOrders.count;

        // إجمالي الإيرادات
        const totalRevenue = await db.get(
            `SELECT SUM(total_amount) as total FROM orders WHERE status = 'DELIVERED'`
        );
        stats.totalRevenue = totalRevenue.total || 0;

        // العملاء الجدد اليوم
        const newCustomers = await db.get(
            `SELECT COUNT(*) as count FROM users WHERE DATE(created_at) = ? AND role = 'customer'`,
            [today]
        );
        stats.newCustomers = newCustomers.count;

        // أحدث الطلبات
        const recentOrders = await db.all(
            `SELECT o.*, u.full_name as customer_name 
             FROM orders o
             JOIN users u ON o.user_id = u.id
             ORDER BY o.created_at DESC
             LIMIT 10`
        );

        res.json({ stats, recentOrders });
    } catch (error) {
        console.error('Error loading dashboard:', error);
        res.status(500).json({ error: 'حدث خطأ في تحميل لوحة التحكم' });
    }
});

// ==================== إدارة الطلبات ====================

// جلب جميع الطلبات مع إمكانية التصفية
router.get('/orders', async (req, res) => {
    try {
        const { page = 1, limit = 20, status, date, payment, search } = req.query;
        const offset = (page - 1) * limit;

        let query = `
            SELECT o.*, u.full_name as customer_name, u.phone as customer_phone
            FROM orders o
            JOIN users u ON o.user_id = u.id
            WHERE 1=1
        `;
        const params = [];
        const countParams = [];

        if (status) {
            query += ' AND o.status = ?';
            params.push(status);
            countParams.push(status);
        }

        if (date === 'today') {
            const today = new Date().toISOString().split('T')[0];
            query += ' AND DATE(o.created_at) = ?';
            params.push(today);
            countParams.push(today);
        } else if (date === 'week') {
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            query += ' AND o.created_at >= ?';
            params.push(weekAgo.toISOString());
            countParams.push(weekAgo.toISOString());
        } else if (date === 'month') {
            const monthAgo = new Date();
            monthAgo.setMonth(monthAgo.getMonth() - 1);
            query += ' AND o.created_at >= ?';
            params.push(monthAgo.toISOString());
            countParams.push(monthAgo.toISOString());
        }

        if (payment) {
            query += ' AND o.payment_method = ?';
            params.push(payment);
            countParams.push(payment);
        }

        if (search) {
            query += ' AND (o.order_number LIKE ? OR u.full_name LIKE ? OR u.phone LIKE ?)';
            const searchTerm = `%${search}%`;
            params.push(searchTerm, searchTerm, searchTerm);
            countParams.push(searchTerm, searchTerm, searchTerm);
        }

        // جلب العدد الكلي
        const countQuery = `SELECT COUNT(*) as total FROM orders o JOIN users u ON o.user_id = u.id WHERE 1=1` +
            (status ? ' AND o.status = ?' : '') +
            (date ? ' AND DATE(o.created_at) = ?' : '') +
            (payment ? ' AND o.payment_method = ?' : '') +
            (search ? ' AND (o.order_number LIKE ? OR u.full_name LIKE ? OR u.phone LIKE ?)' : '');

        const totalResult = await db.get(countQuery, countParams);
        const total = totalResult.total;

        query += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const orders = await db.all(query, params);

        res.json({
            orders,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / limit),
                totalItems: total,
                itemsPerPage: parseInt(limit)
            }
        });
    } catch (error) {
        console.error('Error fetching orders:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الطلبات' });
    }
});

// جلب تفاصيل طلب معين
router.get('/orders/:id', async (req, res) => {
    try {
        const order = await db.get(
            `SELECT o.*, u.full_name, u.email, u.phone,
                    a.address_line, a.city, a.notes as address_notes
             FROM orders o
             JOIN users u ON o.user_id = u.id
             LEFT JOIN addresses a ON o.address_id = a.id
             WHERE o.id = ?`,
            [req.params.id]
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
            `SELECT h.*, u.full_name as changed_by_name
             FROM order_status_history h
             LEFT JOIN users u ON h.changed_by = u.id
             WHERE h.order_id = ?
             ORDER BY h.created_at ASC`,
            [order.id]
        );

        const whatsappLogs = await db.all(
            `SELECT * FROM whatsapp_logs
             WHERE order_id = ?
             ORDER BY created_at DESC`,
            [order.id]
        );

        res.json({
            order,
            customer: {
                full_name: order.full_name,
                email: order.email,
                phone: order.phone
            },
            address: order.address_id ? {
                address_line: order.address_line,
                city: order.city,
                notes: order.address_notes
            } : null,
            items,
            history,
            whatsappLogs
        });
    } catch (error) {
        console.error('Error fetching order details:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب تفاصيل الطلب' });
    }
});

// تحديث حالة الطلب
router.put('/orders/:id/status', [
    body('newStatus').isIn(['CREATED', 'CONFIRMED', 'ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'])
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { newStatus, sendWhatsapp = true } = req.body;
    const orderId = req.params.id;
    const adminId = req.user.id;

    try {
        // جلب الطلب ومعلومات العميل
        const order = await db.get(
            `SELECT o.*, u.phone, u.full_name 
             FROM orders o
             JOIN users u ON o.user_id = u.id
             WHERE o.id = ?`,
            [orderId]
        );

        if (!order) {
            return res.status(404).json({ error: 'الطلب غير موجود' });
        }

        // بدء معاملة
        await db.run('BEGIN TRANSACTION');

        // تحديث حالة الطلب
        await db.run(
            `UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [newStatus, orderId]
        );

        // إضافة سجل الحالة
        await db.run(
            `INSERT INTO order_status_history (order_id, status, changed_by)
             VALUES (?, ?, ?)`,
            [orderId, newStatus, adminId]
        );

        await db.run('COMMIT');

        let whatsappResult = null;

        // إرسال إشعار واتساب إذا طلب ذلك
        if (sendWhatsapp && order.phone) {
            const statusLabels = {
                'CREATED': 'تم إنشاء الطلب',
                'CONFIRMED': 'تم التأكيد',
                'ASSIGNED': 'مع عامل التوصيل',
                'OUT_FOR_DELIVERY': 'في الطريق',
                'DELIVERED': 'تم التسليم',
                'CANCELLED': 'ملغي'
            };

            const message = `مرحباً ${order.full_name} 👋\n\nتم تحديث حالة طلبك رقم #${order.order_number} في مطعم سوليد فرايد تشيكن إلى:\n${statusLabels[newStatus]}\n\nشكراً لاختيارك لنا ❤️`;
            
            whatsappResult = await whatsappService.sendMessage(order.phone, message, orderId);
        }

        res.json({
            success: true,
            message: 'تم تحديث حالة الطلب بنجاح',
            whatsapp: whatsappResult
        });

    } catch (error) {
        await db.run('ROLLBACK');
        console.error('Error updating order status:', error);
        res.status(500).json({ error: 'حدث خطأ في تحديث حالة الطلب' });
    }
});

// ==================== إدارة القائمة (للمسؤول) ====================

// جلب جميع الأقسام (للمسؤول)
router.get('/menu/categories', async (req, res) => {
    try {
        const categories = await db.all(
            `SELECT * FROM menu_categories WHERE restaurant_id = 1 ORDER BY sort_order ASC`
        );
        res.json(categories);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الأقسام' });
    }
});

// إضافة قسم جديد
router.post('/menu/categories', [
    body('nameAr').notEmpty().withMessage('اسم القسم مطلوب')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { nameAr, nameEn, sortOrder = 0, isActive = true } = req.body;

    try {
        const result = await db.run(
            `INSERT INTO menu_categories (restaurant_id, name_ar, name_en, sort_order, is_active)
             VALUES (1, ?, ?, ?, ?)`,
            [nameAr, nameEn || null, sortOrder, isActive ? 1 : 0]
        );

        res.status(201).json({
            success: true,
            id: result.lastID,
            message: 'تم إضافة القسم بنجاح'
        });
    } catch (error) {
        console.error('Error adding category:', error);
        res.status(500).json({ error: 'حدث خطأ في إضافة القسم' });
    }
});

// تحديث قسم
router.put('/menu/categories/:id', [
    body('nameAr').notEmpty().withMessage('اسم القسم مطلوب')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { nameAr, nameEn, sortOrder, isActive } = req.body;

    try {
        await db.run(
            `UPDATE menu_categories 
             SET name_ar = ?, name_en = ?, sort_order = ?, is_active = ?
             WHERE id = ?`,
            [nameAr, nameEn || null, sortOrder || 0, isActive ? 1 : 0, id]
        );

        res.json({
            success: true,
            message: 'تم تحديث القسم بنجاح'
        });
    } catch (error) {
        console.error('Error updating category:', error);
        res.status(500).json({ error: 'حدث خطأ في تحديث القسم' });
    }
});

// حذف قسم
router.delete('/menu/categories/:id', async (req, res) => {
    const { id } = req.params;

    try {
        // التحقق من عدم وجود عناصر في هذا القسم
        const items = await db.get('SELECT COUNT(*) as count FROM menu_items WHERE category_id = ?', [id]);
        
        if (items.count > 0) {
            return res.status(400).json({ 
                error: 'لا يمكن حذف القسم لوجود عناصر تابعة له' 
            });
        }

        await db.run('DELETE FROM menu_categories WHERE id = ?', [id]);

        res.json({
            success: true,
            message: 'تم حذف القسم بنجاح'
        });
    } catch (error) {
        console.error('Error deleting category:', error);
        res.status(500).json({ error: 'حدث خطأ في حذف القسم' });
    }
});

// جلب عناصر القائمة (للمسؤول)
router.get('/menu/items', async (req, res) => {
    try {
        const { category } = req.query;
        let query = `SELECT * FROM menu_items`;
        const params = [];

        if (category) {
            query += ' WHERE category_id = ?';
            params.push(category);
        }

        query += ' ORDER BY sort_order';

        const items = await db.all(query, params);
        res.json(items);
    } catch (error) {
        console.error('Error fetching menu items:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب العناصر' });
    }
});

// جلب عنصر معين
router.get('/menu/items/:id', async (req, res) => {
    try {
        const item = await db.get(
            'SELECT * FROM menu_items WHERE id = ?',
            [req.params.id]
        );

        if (!item) {
            return res.status(404).json({ error: 'العنصر غير موجود' });
        }

        res.json(item);
    } catch (error) {
        console.error('Error fetching item:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب العنصر' });
    }
});

// إضافة عنصر جديد
router.post('/menu/items', [
    body('categoryId').notEmpty().withMessage('القسم مطلوب'),
    body('nameAr').notEmpty().withMessage('الاسم مطلوب'),
    body('price').isNumeric().withMessage('السعر يجب أن يكون رقماً')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { categoryId, nameAr, nameEn, descriptionAr, descriptionEn, price, imageUrl, isAvailable, isBestSeller, sortOrder = 0 } = req.body;

    try {
        const result = await db.run(
            `INSERT INTO menu_items 
             (category_id, name_ar, name_en, description_ar, description_en, price, image_url, is_available, is_best_seller, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [categoryId, nameAr, nameEn || null, descriptionAr || null, descriptionEn || null, price, imageUrl || null, isAvailable ? 1 : 0, isBestSeller ? 1 : 0, sortOrder]
        );

        res.status(201).json({
            success: true,
            id: result.lastID,
            message: 'تم إضافة العنصر بنجاح'
        });
    } catch (error) {
        console.error('Error adding item:', error);
        res.status(500).json({ error: 'حدث خطأ في إضافة العنصر' });
    }
});

// تحديث عنصر
router.put('/menu/items/:id', [
    body('categoryId').notEmpty().withMessage('القسم مطلوب'),
    body('nameAr').notEmpty().withMessage('الاسم مطلوب'),
    body('price').isNumeric().withMessage('السعر يجب أن يكون رقماً')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { categoryId, nameAr, nameEn, descriptionAr, descriptionEn, price, imageUrl, isAvailable, isBestSeller, sortOrder } = req.body;

    try {
        await db.run(
            `UPDATE menu_items 
             SET category_id = ?, name_ar = ?, name_en = ?, description_ar = ?, description_en = ?, 
                 price = ?, image_url = ?, is_available = ?, is_best_seller = ?, sort_order = ?
             WHERE id = ?`,
            [categoryId, nameAr, nameEn || null, descriptionAr || null, descriptionEn || null, price, imageUrl || null, isAvailable ? 1 : 0, isBestSeller ? 1 : 0, sortOrder || 0, id]
        );

        res.json({
            success: true,
            message: 'تم تحديث العنصر بنجاح'
        });
    } catch (error) {
        console.error('Error updating item:', error);
        res.status(500).json({ error: 'حدث خطأ في تحديث العنصر' });
    }
});

// تبديل حالة العنصر (تفعيل/تعطيل)
router.put('/menu/items/:id/toggle', async (req, res) => {
    const { id } = req.params;

    try {
        const item = await db.get('SELECT is_available FROM menu_items WHERE id = ?', [id]);
        
        if (!item) {
            return res.status(404).json({ error: 'العنصر غير موجود' });
        }

        await db.run(
            'UPDATE menu_items SET is_available = ? WHERE id = ?',
            [item.is_available ? 0 : 1, id]
        );

        res.json({
            success: true,
            message: `تم ${item.is_available ? 'تعطيل' : 'تفعيل'} العنصر بنجاح`
        });
    } catch (error) {
        console.error('Error toggling item:', error);
        res.status(500).json({ error: 'حدث خطأ في تحديث حالة العنصر' });
    }
});

// حذف عنصر
router.delete('/menu/items/:id', async (req, res) => {
    const { id } = req.params;

    try {
        // التحقق من عدم وجود طلبات لهذا العنصر
        const orders = await db.get('SELECT COUNT(*) as count FROM order_items WHERE menu_item_id = ?', [id]);
        
        if (orders.count > 0) {
            return res.status(400).json({ 
                error: 'لا يمكن حذف العنصر لوجود طلبات سابقة له' 
            });
        }

        await db.run('DELETE FROM menu_items WHERE id = ?', [id]);

        res.json({
            success: true,
            message: 'تم حذف العنصر بنجاح'
        });
    } catch (error) {
        console.error('Error deleting item:', error);
        res.status(500).json({ error: 'حدث خطأ في حذف العنصر' });
    }
});

// ==================== سجل الواتساب ====================

// جلب إحصائيات الواتساب
router.get('/whatsapp/stats', async (req, res) => {
    try {
        const stats = {
            total: 0,
            sent: 0,
            failed: 0,
            skipped: 0
        };

        const total = await db.get('SELECT COUNT(*) as count FROM whatsapp_logs');
        stats.total = total.count;

        const sent = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'sent'");
        stats.sent = sent.count;

        const failed = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'failed'");
        stats.failed = failed.count;

        const skipped = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'skipped'");
        stats.skipped = skipped.count;

        res.json(stats);
    } catch (error) {
        console.error('Error fetching WhatsApp stats:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الإحصائيات' });
    }
});

// جلب سجل الواتساب
router.get('/whatsapp/logs', async (req, res) => {
    try {
        const { page = 1, limit = 20, status, phone, order, date } = req.query;
        const offset = (page - 1) * limit;

        let query = 'SELECT * FROM whatsapp_logs WHERE 1=1';
        const params = [];
        const countParams = [];

        if (status) {
            query += ' AND status = ?';
            params.push(status);
            countParams.push(status);
        }

        if (phone) {
            query += ' AND recipient_phone LIKE ?';
            params.push(`%${phone}%`);
            countParams.push(`%${phone}%`);
        }

        if (order) {
            query += ' AND order_id = ?';
            params.push(order);
            countParams.push(order);
        }

        if (date) {
            query += ' AND DATE(created_at) = ?';
            params.push(date);
            countParams.push(date);
        }

        // جلب العدد الكلي
        const totalResult = await db.get(
            'SELECT COUNT(*) as total FROM whatsapp_logs WHERE 1=1' +
            (status ? ' AND status = ?' : '') +
            (phone ? ' AND recipient_phone LIKE ?' : '') +
            (order ? ' AND order_id = ?' : '') +
            (date ? ' AND DATE(created_at) = ?' : ''),
            countParams
        );
        const total = totalResult.total;

        query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
        params.push(limit, offset);

        const logs = await db.all(query, params);

        res.json({
            logs,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / limit),
                totalItems: total,
                itemsPerPage: parseInt(limit)
            }
        });
    } catch (error) {
        console.error('Error fetching WhatsApp logs:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب السجلات' });
    }
});

// التحقق من تكوين الواتساب
router.get('/whatsapp/config', async (req, res) => {
    const isConfigured = !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
    res.json({ isConfigured });
});

// إعادة إرسال رسالة واتساب
router.post('/whatsapp/resend', async (req, res) => {
    const { logId } = req.body;

    try {
        const log = await db.get('SELECT * FROM whatsapp_logs WHERE id = ?', [logId]);

        if (!log) {
            return res.status(404).json({ error: 'السجل غير موجود' });
        }

        const result = await whatsappService.sendMessage(
            log.recipient_phone,
            log.message_body,
            log.order_id
        );

        res.json({
            success: true,
            result
        });
    } catch (error) {
        console.error('Error resending message:', error);
        res.status(500).json({ error: 'حدث خطأ في إعادة الإرسال' });
    }
});

// تصدير السجلات
router.get('/whatsapp/export', async (req, res) => {
    try {
        const { status, phone, order, date } = req.query;

        let query = 'SELECT * FROM whatsapp_logs WHERE 1=1';
        const params = [];

        if (status) {
            query += ' AND status = ?';
            params.push(status);
        }

        if (phone) {
            query += ' AND recipient_phone LIKE ?';
            params.push(`%${phone}%`);
        }

        if (order) {
            query += ' AND order_id = ?';
            params.push(order);
        }

        if (date) {
            query += ' AND DATE(created_at) = ?';
            params.push(date);
        }

        query += ' ORDER BY created_at DESC';

        const logs = await db.all(query, params);

        // تحويل إلى CSV
        const csv = [
            ['التاريخ', 'رقم الطلب', 'رقم الهاتف', 'الرسالة', 'الحالة', 'رسالة الخطأ'].join(','),
            ...logs.map(log => [
                new Date(log.created_at).toLocaleString('ar-EG'),
                log.order_id || '',
                log.recipient_phone,
                `"${log.message_body.replace(/"/g, '""')}"`,
                log.status,
                log.error_message || ''
            ].join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename=whatsapp-logs.csv');
        res.send('\uFEFF' + csv); // إضافة BOM للعربية
    } catch (error) {
        console.error('Error exporting logs:', error);
        res.status(500).json({ error: 'حدث خطأ في تصدير السجلات' });
    }
});

module.exports = router;