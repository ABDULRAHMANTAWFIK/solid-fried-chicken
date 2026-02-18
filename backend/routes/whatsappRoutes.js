const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const whatsappService = require('../services/whatsappService');
const logger = require('../utils/logger');

// ==================== مسارات عامة (تحتاج مصادقة) ====================

// إرسال رسالة واتساب (للمستخدمين المسجلين)
router.post('/send', authMiddleware, [
    body('phone').notEmpty().withMessage('رقم الهاتف مطلوب'),
    body('message').notEmpty().withMessage('الرسالة مطلوبة'),
    body('orderId').optional().isInt()
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { phone, message, orderId } = req.body;

    try {
        logger.info(`User ${req.user.id} requesting WhatsApp message to ${phone}`);
        
        const result = await whatsappService.sendMessage(phone, message, orderId);
        
        res.json({
            success: true,
            ...result
        });
    } catch (error) {
        logger.error('Error sending WhatsApp message:', error);
        res.status(500).json({ error: 'حدث خطأ في إرسال الرسالة' });
    }
});

// ==================== مسارات المسؤول ====================

// التحقق من تكوين الواتساب
router.get('/config', authMiddleware, adminMiddleware, (req, res) => {
    const isConfigured = whatsappService.isConfigured;
    
    res.json({
        isConfigured,
        phoneNumberId: isConfigured ? process.env.WHATSAPP_PHONE_NUMBER_ID : null,
        apiVersion: process.env.WHATSAPP_API_VERSION || 'v18.0'
    });
});

// إحصائيات الواتساب
router.get('/stats', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        // إحصائيات عامة
        const totalMessages = await db.get('SELECT COUNT(*) as count FROM whatsapp_logs');
        
        const sentMessages = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'sent'");
        
        const failedMessages = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'failed'");
        
        const skippedMessages = await db.get("SELECT COUNT(*) as count FROM whatsapp_logs WHERE status = 'skipped'");
        
        // إحصائيات اليوم
        const today = new Date().toISOString().split('T')[0];
        const todayMessages = await db.get(
            "SELECT COUNT(*) as count FROM whatsapp_logs WHERE DATE(created_at) = ?",
            [today]
        );
        
        // إحصائيات الشهر
        const monthStart = new Date();
        monthStart.setDate(1);
        const monthMessages = await db.get(
            "SELECT COUNT(*) as count FROM whatsapp_logs WHERE created_at >= ?",
            [monthStart.toISOString()]
        );
        
        // أحدث 5 رسائل
        const recentMessages = await db.all(
            `SELECT wl.*, o.order_number 
             FROM whatsapp_logs wl
             LEFT JOIN orders o ON wl.order_id = o.id
             ORDER BY wl.created_at DESC
             LIMIT 5`
        );
        
        res.json({
            total: totalMessages.count,
            sent: sentMessages.count,
            failed: failedMessages.count,
            skipped: skippedMessages.count,
            today: todayMessages.count,
            thisMonth: monthMessages.count,
            recent: recentMessages
        });
    } catch (error) {
        logger.error('Error fetching WhatsApp stats:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب الإحصائيات' });
    }
});

// جلب سجل الواتساب مع تصفية
router.get('/logs', authMiddleware, adminMiddleware, async (req, res) => {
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
        const countParams = [];

        if (status) {
            query += ' AND wl.status = ?';
            params.push(status);
            countParams.push(status);
        }

        if (phone) {
            query += ' AND wl.recipient_phone LIKE ?';
            params.push(`%${phone}%`);
            countParams.push(`%${phone}%`);
        }

        if (orderId) {
            query += ' AND wl.order_id = ?';
            params.push(orderId);
            countParams.push(orderId);
        }

        if (startDate) {
            query += ' AND DATE(wl.created_at) >= ?';
            params.push(startDate);
            countParams.push(startDate);
        }

        if (endDate) {
            query += ' AND DATE(wl.created_at) <= ?';
            params.push(endDate);
            countParams.push(endDate);
        }

        // جلب العدد الكلي
        const countQuery = `SELECT COUNT(*) as total FROM whatsapp_logs wl WHERE 1=1` +
            (status ? ' AND status = ?' : '') +
            (phone ? ' AND recipient_phone LIKE ?' : '') +
            (orderId ? ' AND order_id = ?' : '') +
            (startDate ? ' AND DATE(created_at) >= ?' : '') +
            (endDate ? ' AND DATE(created_at) <= ?' : '');

        const totalResult = await db.get(countQuery, countParams);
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
        logger.error('Error fetching WhatsApp logs:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب السجلات' });
    }
});

// جلب سجل رسائل طلب معين
router.get('/order/:orderId', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const logs = await db.all(
            `SELECT * FROM whatsapp_logs 
             WHERE order_id = ? 
             ORDER BY created_at DESC`,
            [req.params.orderId]
        );

        res.json(logs);
    } catch (error) {
        logger.error('Error fetching order WhatsApp logs:', error);
        res.status(500).json({ error: 'حدث خطأ في جلب السجلات' });
    }
});

// إعادة إرسال رسالة
router.post('/resend/:logId', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const log = await db.get(
            'SELECT * FROM whatsapp_logs WHERE id = ?',
            [req.params.logId]
        );

        if (!log) {
            return res.status(404).json({ error: 'السجل غير موجود' });
        }

        logger.info(`Admin ${req.user.id} resending WhatsApp message ID: ${log.id}`);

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
});

// إرسال رسالة تجريبية
router.post('/test', authMiddleware, adminMiddleware, [
    body('phone').notEmpty().withMessage('رقم الهاتف مطلوب')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { phone } = req.body;

    try {
        const testMessage = `🔧 رسالة تجريبية من نظام سوليد فرايد تشيكن\n\n`;
        testMessage += `✅ نظام الواتساب يعمل بشكل صحيح\n`;
        testMessage += `📅 التاريخ: ${new Date().toLocaleString('ar-EG')}\n`;
        testMessage += `🕒 الوقت: ${new Date().toLocaleTimeString('ar-EG')}\n\n`;
        testMessage += `شكراً لاستخدامك نظامنا ❤️`;

        const result = await whatsappService.sendMessage(phone, testMessage);

        res.json({
            success: true,
            message: 'تم إرسال الرسالة التجريبية',
            result
        });
    } catch (error) {
        logger.error('Error sending test message:', error);
        res.status(500).json({ error: 'حدث خطأ في إرسال الرسالة التجريبية' });
    }
});

// تصدير السجلات كـ CSV
router.get('/export', authMiddleware, adminMiddleware, async (req, res) => {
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
        const csvRows = [];

        // إضافة headers
        csvRows.push(headers.join(','));

        // إضافة البيانات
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

        logger.info(`Admin ${req.user.id} exported WhatsApp logs`);
    } catch (error) {
        logger.error('Error exporting WhatsApp logs:', error);
        res.status(500).json({ error: 'حدث خطأ في تصدير السجلات' });
    }
});

// حذف سجلات قديمة
router.delete('/cleanup', authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { days = 30 } = req.query;
        
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);

        const result = await db.run(
            'DELETE FROM whatsapp_logs WHERE created_at < ?',
            [cutoffDate.toISOString()]
        );

        logger.info(`Admin ${req.user.id} cleaned up ${result.changes} old WhatsApp logs`);

        res.json({
            success: true,
            deleted: result.changes,
            message: `تم حذف ${result.changes} سجل أقدم من ${days} يوم`
        });
    } catch (error) {
        logger.error('Error cleaning up WhatsApp logs:', error);
        res.status(500).json({ error: 'حدث خطأ في تنظيف السجلات' });
    }
});

// تحديث إعدادات الواتساب
router.post('/settings', authMiddleware, adminMiddleware, [
    body('token').optional(),
    body('phoneNumberId').optional(),
    body('apiVersion').optional()
], async (req, res) => {
    // هذا يتطلب تعديل ملف .env - في الإنتاج يتم عبر واجهة منفصلة
    res.status(501).json({ error: 'هذه الميزة غير متوفرة حالياً' });
});

// التحقق من صحة رقم الهاتف
router.post('/verify-phone', authMiddleware, adminMiddleware, [
    body('phone').notEmpty().withMessage('رقم الهاتف مطلوب')
], async (req, res) => {
    const { phone } = req.body;

    try {
        const isValid = await whatsappService.verifyPhoneNumber(phone);
        
        res.json({
            valid: isValid,
            phone: whatsappService.cleanPhoneNumber(phone)
        });
    } catch (error) {
        logger.error('Error verifying phone:', error);
        res.status(500).json({ error: 'حدث خطأ في التحقق من الرقم' });
    }
});

module.exports = router;