const bcrypt = require('bcrypt');
const db = require('../config/database');
const logger = require('../utils/logger');

class UserController {
    // جلب الملف الشخصي
    async getProfile(req, res) {
        try {
            const user = await db.get(
                `SELECT id, email, phone, full_name, role, created_at, last_login 
                 FROM users WHERE id = ?`,
                [req.user.id]
            );

            if (!user) {
                return res.status(404).json({ error: 'المستخدم غير موجود' });
            }

            res.json(user);
        } catch (error) {
            logger.error('Error fetching profile:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الملف الشخصي' });
        }
    }

    // تحديث الملف الشخصي
    async updateProfile(req, res) {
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
                `UPDATE users 
                 SET full_name = ?, email = ?, phone = ?, updated_at = CURRENT_TIMESTAMP 
                 WHERE id = ?`,
                [fullName, email, phone, req.user.id]
            );

            logger.success(`Profile updated for user: ${req.user.id}`);

            res.json({ 
                success: true, 
                message: 'تم تحديث الملف الشخصي بنجاح' 
            });

        } catch (error) {
            logger.error('Error updating profile:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث الملف الشخصي' });
        }
    }

    // جلب عناوين المستخدم
    async getAddresses(req, res) {
        try {
            const addresses = await db.all(
                `SELECT * FROM addresses 
                 WHERE user_id = ? 
                 ORDER BY is_default DESC, created_at DESC`,
                [req.user.id]
            );

            res.json(addresses);
        } catch (error) {
            logger.error('Error fetching addresses:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب العناوين' });
        }
    }

    // إضافة عنوان جديد
    async addAddress(req, res) {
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
                `INSERT INTO addresses (user_id, address_line, city, notes, is_default, created_at)
                 VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
                [req.user.id, addressLine, city, notes || null, isDefault ? 1 : 0]
            );

            logger.success(`Address added for user: ${req.user.id}`);

            res.status(201).json({
                success: true,
                addressId: result.lastID,
                message: 'تم إضافة العنوان بنجاح'
            });

        } catch (error) {
            logger.error('Error adding address:', error);
            res.status(500).json({ error: 'حدث خطأ في إضافة العنوان' });
        }
    }

    // تحديث عنوان
    async updateAddress(req, res) {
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
                [addressLine, city, notes || null, isDefault ? 1 : 0, id]
            );

            logger.success(`Address updated for user: ${req.user.id}`);

            res.json({
                success: true,
                message: 'تم تحديث العنوان بنجاح'
            });

        } catch (error) {
            logger.error('Error updating address:', error);
            res.status(500).json({ error: 'حدث خطأ في تحديث العنوان' });
        }
    }

    // حذف عنوان
    async deleteAddress(req, res) {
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

            logger.success(`Address deleted for user: ${req.user.id}`);

            res.json({
                success: true,
                message: 'تم حذف العنوان بنجاح'
            });

        } catch (error) {
            logger.error('Error deleting address:', error);
            res.status(500).json({ error: 'حدث خطأ في حذف العنوان' });
        }
    }

    // تعيين عنوان كافتراضي
    async setDefaultAddress(req, res) {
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

            logger.success(`Default address set for user: ${req.user.id}`);

            res.json({
                success: true,
                message: 'تم تعيين العنوان كافتراضي'
            });

        } catch (error) {
            logger.error('Error setting default address:', error);
            res.status(500).json({ error: 'حدث خطأ في تعيين العنوان الافتراضي' });
        }
    }

    // جلب طلبات المستخدم
    async getOrders(req, res) {
        try {
            const orders = await db.all(
                `SELECT o.*, 
                        (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as items_count,
                        (SELECT status FROM order_status_history WHERE order_id = o.id ORDER BY created_at DESC LIMIT 1) as current_status
                 FROM orders o
                 WHERE o.user_id = ?
                 ORDER BY o.created_at DESC`,
                [req.user.id]
            );

            res.json(orders);
        } catch (error) {
            logger.error('Error fetching user orders:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الطلبات' });
        }
    }

    // جلب تفاصيل طلب معين
    async getOrderDetails(req, res) {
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
                `SELECT h.*, u.full_name as changed_by_name
                 FROM order_status_history h
                 LEFT JOIN users u ON h.changed_by = u.id
                 WHERE h.order_id = ? 
                 ORDER BY h.created_at ASC`,
                [order.id]
            );

            res.json({ order, items, history });
        } catch (error) {
            logger.error('Error fetching order details:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب تفاصيل الطلب' });
        }
    }

    // إعادة طلب (تكرار طلب سابق)
    async reorder(req, res) {
        const orderId = req.params.id;

        try {
            // بدء معاملة
            await db.run('BEGIN TRANSACTION');

            // جلب الطلب القديم
            const oldOrder = await db.get(
                'SELECT * FROM orders WHERE id = ? AND user_id = ?',
                [orderId, req.user.id]
            );

            if (!oldOrder) {
                await db.run('ROLLBACK');
                return res.status(404).json({ error: 'الطلب غير موجود' });
            }

            // جلب عناصر الطلب القديم
            const oldItems = await db.all(
                'SELECT * FROM order_items WHERE order_id = ?',
                [orderId]
            );

            // التحقق من توفر العناصر
            for (const item of oldItems) {
                const menuItem = await db.get(
                    'SELECT is_available FROM menu_items WHERE id = ?',
                    [item.menu_item_id]
                );

                if (!menuItem || !menuItem.is_available) {
                    await db.run('ROLLBACK');
                    return res.status(400).json({ 
                        error: 'بعض العناصر غير متوفرة حالياً' 
                    });
                }
            }

            // إنشاء طلب جديد
            const orderNumber = 'ORD' + Date.now() + Math.floor(Math.random() * 1000);
            
            const orderResult = await db.run(
                `INSERT INTO orders (order_number, user_id, restaurant_id, address_id, total_amount, payment_method, notes, status, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 'CREATED', CURRENT_TIMESTAMP)`,
                [orderNumber, req.user.id, oldOrder.restaurant_id, oldOrder.address_id, 
                 oldOrder.total_amount, oldOrder.payment_method, 'طلب متكرر']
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
                `INSERT INTO order_status_history (order_id, status, changed_by, created_at)
                 VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
                [newOrderId, 'CREATED', req.user.id]
            );

            await db.run('COMMIT');

            logger.success(`Order recreated for user: ${req.user.id}`);

            res.status(201).json({
                success: true,
                orderNumber,
                orderId: newOrderId,
                message: 'تم إعادة الطلب بنجاح'
            });

        } catch (error) {
            await db.run('ROLLBACK');
            logger.error('Error reordering:', error);
            res.status(500).json({ error: 'حدث خطأ في إعادة الطلب' });
        }
    }

    // إلغاء طلب (إذا كان بحالة CREATED فقط)
    async cancelOrder(req, res) {
        const orderId = req.params.id;

        try {
            const order = await db.get(
                'SELECT * FROM orders WHERE id = ? AND user_id = ?',
                [orderId, req.user.id]
            );

            if (!order) {
                return res.status(404).json({ error: 'الطلب غير موجود' });
            }

            if (order.status !== 'CREATED') {
                return res.status(400).json({ 
                    error: 'لا يمكن إلغاء الطلب بعد بدء تجهيزه' 
                });
            }

            await db.run(
                `UPDATE orders SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP 
                 WHERE id = ?`,
                [orderId]
            );

            await db.run(
                `INSERT INTO order_status_history (order_id, status, changed_by, created_at)
                 VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
                [orderId, 'CANCELLED', req.user.id]
            );

            logger.success(`Order cancelled by user: ${req.user.id}`);

            res.json({
                success: true,
                message: 'تم إلغاء الطلب بنجاح'
            });

        } catch (error) {
            logger.error('Error cancelling order:', error);
            res.status(500).json({ error: 'حدث خطأ في إلغاء الطلب' });
        }
    }
}

module.exports = new UserController();