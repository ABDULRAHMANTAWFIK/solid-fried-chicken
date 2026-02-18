const db = require('../config/database');
const whatsappService = require('../services/whatsappService');
const logger = require('../utils/logger');

class WhatsAppController {
    // إرسال رسالة
    async sendMessage(req, res) {
        const { phone, message, orderId } = req.body;

        try {
            logger.info(`User ${req.user.id} sending WhatsApp message to ${phone}`);

            const result = await whatsappService.sendMessage(phone, message, orderId);

            res.json({
                success: true,
                ...result
            });
        } catch (error) {
            logger.error('Error sending WhatsApp message:', error);
            res.status(500).json({ error: 'حدث خطأ في إرسال الرسالة' });
        }
    }

    // إرسال رسالة قالب
    async sendTemplate(req, res) {
        const { phone, templateName, components, orderId } = req.body;

        try {
            logger.info(`User ${req.user.id} sending WhatsApp template to ${phone}`);

            const result = await whatsappService.sendTemplate(
                phone, 
                templateName, 
                components, 
                orderId
            );

            res.json({
                success: true,
                ...result
            });
        } catch (error) {
            logger.error('Error sending WhatsApp template:', error);
            res.status(500).json({ error: 'حدث خطأ في إرسال القالب' });
        }
    }

    // إرسال إشعار إنشاء طلب
    async sendOrderCreatedNotification(req, res) {
        const { orderId } = req.params;

        try {
            // جلب بيانات الطلب والعميل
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

            const result = await whatsappService.sendOrderCreatedNotification(order, order.phone);

            res.json({
                success: true,
                ...result
            });
        } catch (error) {
            logger.error('Error sending order created notification:', error);
            res.status(500).json({ error: 'حدث خطأ في إرسال الإشعار' });
        }
    }

    // إرسال إشعار تحديث حالة
    async sendStatusUpdateNotification(req, res) {
        const { orderId } = req.params;
        const { newStatus } = req.body;

        try {
            // جلب بيانات الطلب والعميل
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

            const result = await whatsappService.sendStatusUpdateNotification(
                order, 
                order.phone, 
                newStatus
            );

            res.json({
                success: true,
                ...result
            });
        } catch (error) {
            logger.error('Error sending status update notification:', error);
            res.status(500).json({ error: 'حدث خطأ في إرسال الإشعار' });
        }
    }

    // إرسال رسالة تجريبية
    async sendTestMessage(req, res) {
        const { phone } = req.body;

        try {
            logger.info(`User ${req.user.id} sending test message to ${phone}`);

            const testMessage = `🔧 رسالة تجريبية من نظام سوليد فرايد تشيكن\n\n` +
                `✅ النظام يعمل بشكل صحيح\n` +
                `📅 التاريخ: ${new Date().toLocaleString('ar-EG')}\n` +
                `🕒 الوقت: ${new Date().toLocaleTimeString('ar-EG')}\n\n` +
                `شكراً لاستخدامك نظامنا ❤️`;

            const result = await whatsappService.sendMessage(phone, testMessage);

            res.json({
                success: true,
                message: 'تم إرسال الرسالة التجريبية',
                result
            });
        } catch (error) {
            logger.error('Error sending test message:', error);
            res.status(500).json({ error: 'حدث خطأ في إرسال الرسالة' });
        }
    }

    // جلب حالة التكوين
    async getConfig(req, res) {
        try {
            const isConfigured = whatsappService.isConfigured;

            res.json({
                isConfigured,
                phoneNumberId: isConfigured ? process.env.WHATSAPP_PHONE_NUMBER_ID : null,
                apiVersion: process.env.WHATSAPP_API_VERSION || 'v18.0'
            });
        } catch (error) {
            logger.error('Error getting WhatsApp config:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الإعدادات' });
        }
    }

    // جلب إحصائيات الواتساب
    async getStats(req, res) {
        try {
            const total = await db.get('SELECT COUNT(*) as count FROM whatsapp_logs');

            const sent = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'sent'");

            const failed = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'failed'");

            const skipped = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'skipped'");

            const today = new Date().toISOString().split('T')[0];
            const todayMessages = await db.get(
                "SELECT COUNT(*) as count FROM whatsapp_logs WHERE DATE(created_at) = ?",
                [today]
            );

            // إحصائيات الشهر الحالي
            const monthStart = new Date();
            monthStart.setDate(1);
            const monthMessages = await db.get(
                "SELECT COUNT(*) as count FROM whatsapp_logs WHERE created_at >= ?",
                [monthStart.toISOString()]
            );

            // معدل النجاح
            const successRate = total.count > 0 
                ? Math.round((sent.count / total.count) * 100) 
                : 0;

            res.json({
                total: total.count,
                sent: sent.count,
                failed: failed.count,
                skipped: skipped.count,
                today: todayMessages.count,
                thisMonth: monthMessages.count,
                successRate
            });
        } catch (error) {
            logger.error('Error getting WhatsApp stats:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب الإحصائيات' });
        }
    }

    // جلب سجل الواتساب
    async getLogs(req, res) {
        try {
            const { page = 1, limit = 20, status, phone, orderId, startDate, endDate } = req.query;
            const offset = (page - 1) * limit;

            let query = `
                SELECT wl.*, o.order_number, u.full_name as customer_name
                FROM whatsapp_logs wl
                LEFT JOIN orders o ON wl.order_id = o.id
                LEFT JOIN users u ON o.user_id = u.id
                WHERE 1=1
            `;
            const params = [];

            if (status) {
                query += ' AND wl.status = ?';
                params.push(status);
            }

            if (phone) {
                query += ' AND wl.recipient_phone LIKE ?';
                params.push(`%${phone}%`);
            }

            if (orderId) {
                query += ' AND wl.order_id = ?';
                params.push(orderId);
            }

            if (startDate) {
                query += ' AND DATE(wl.created_at) >= ?';
                params.push(startDate);
            }

            if (endDate) {
                query += ' AND DATE(wl.created_at) <= ?';
                params.push(endDate);
            }

            // جلب العدد الكلي
            const countQuery = `
                SELECT COUNT(*) as total 
                FROM whatsapp_logs wl 
                WHERE 1=1
                ${status ? ' AND status = ?' : ''}
                ${phone ? ' AND recipient_phone LIKE ?' : ''}
                ${orderId ? ' AND order_id = ?' : ''}
                ${startDate ? ' AND DATE(created_at) >= ?' : ''}
                ${endDate ? ' AND DATE(created_at) <= ?' : ''}
            `;

            const totalResult = await db.get(countQuery, params);
            const total = totalResult.total;

            query += ' ORDER BY wl.created_at DESC LIMIT ? OFFSET ?';
            params.push(parseInt(limit), parseInt(offset));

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
            logger.error('Error getting WhatsApp logs:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب السجلات' });
        }
    }

    // جلب سجل طلب معين
    async getOrderLogs(req, res) {
        try {
            const { orderId } = req.params;

            const logs = await db.all(
                `SELECT * FROM whatsapp_logs 
                 WHERE order_id = ? 
                 ORDER BY created_at DESC`,
                [orderId]
            );

            res.json(logs);
        } catch (error) {
            logger.error('Error getting order WhatsApp logs:', error);
            res.status(500).json({ error: 'حدث خطأ في جلب السجلات' });
        }
    }

    // إعادة إرسال رسالة
    async resendMessage(req, res) {
        try {
            const { logId } = req.params;

            const log = await db.get('SELECT * FROM whatsapp_logs WHERE id = ?', [logId]);

            if (!log) {
                return res.status(404).json({ error: 'السجل غير موجود' });
            }

            logger.info(`User ${req.user.id} resending message ID: ${logId}`);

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
            logger.error('Error resending message:', error);
            res.status(500).json({ error: 'حدث خطأ في إعادة الإرسال' });
        }
    }

    // التحقق من صحة رقم الهاتف
    async verifyPhone(req, res) {
        const { phone } = req.body;

        try {
            const cleanedPhone = whatsappService.cleanPhoneNumber(phone);
            const isValid = await whatsappService.verifyPhoneNumber(phone);

            res.json({
                valid: isValid,
                phone: cleanedPhone,
                message: isValid ? 'رقم هاتف صالح' : 'رقم هاتف غير صالح للواتساب'
            });
        } catch (error) {
            logger.error('Error verifying phone:', error);
            res.status(500).json({ error: 'حدث خطأ في التحقق من الرقم' });
        }
    }

    // تصدير السجلات كـ CSV
    async exportLogs(req, res) {
        try {
            const { startDate, endDate, status } = req.query;

            let query = 'SELECT * FROM whatsapp_logs WHERE 1=1';
            const params = [];

            if (startDate) {
                query += ' AND DATE(created_at) >= ?';
                params.push(startDate);
            }

            if (endDate) {
                query += ' AND DATE(created_at) <= ?';
                params.push(endDate);
            }

            if (status) {
                query += ' AND status = ?';
                params.push(status);
            }

            query += ' ORDER BY created_at DESC';

            const logs = await db.all(query, params);

            // إنشاء CSV
            const headers = ['التاريخ', 'رقم الطلب', 'رقم الهاتف', 'الرسالة', 'الحالة', 'رسالة الخطأ'];
            const csvRows = [headers.join(',')];

            for (const log of logs) {
                const row = [
                    new Date(log.created_at).toLocaleString('ar-EG'),
                    log.order_id || '',
                    log.recipient_phone,
                    `"${log.message_body.replace(/"/g, '""')}"`,
                    log.status,
                    `"${(log.error_message || '').replace(/"/g, '""')}"`
                ];
                csvRows.push(row.join(','));
            }

            const csv = csvRows.join('\n');

            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename=whatsapp-logs-${new Date().toISOString().split('T')[0]}.csv`);
            res.send('\uFEFF' + csv); // إضافة BOM للعربية

            logger.info(`User ${req.user.id} exported WhatsApp logs`);
        } catch (error) {
            logger.error('Error exporting logs:', error);
            res.status(500).json({ error: 'حدث خطأ في تصدير السجلات' });
        }
    }

    // تنظيف السجلات القديمة
    async cleanupLogs(req, res) {
        try {
            const { days = 30 } = req.query;

            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - days);

            const result = await db.run(
                'DELETE FROM whatsapp_logs WHERE created_at < ?',
                [cutoffDate.toISOString()]
            );

            logger.info(`User ${req.user.id} cleaned up ${result.changes} old WhatsApp logs`);

            res.json({
                success: true,
                deleted: result.changes,
                message: `تم حذف ${result.changes} سجل أقدم من ${days} يوم`
            });
        } catch (error) {
            logger.error('Error cleaning up logs:', error);
            res.status(500).json({ error: 'حدث خطأ في تنظيف السجلات' });
        }
    }
}

module.exports = new WhatsAppController();