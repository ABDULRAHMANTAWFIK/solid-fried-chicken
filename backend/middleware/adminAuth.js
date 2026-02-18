const jwt = require('jsonwebtoken');
const db = require('../config/database');

const authMiddleware = async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];

        if (!token) {
            return res.status(401).json({ error: 'غير مصرح - توكن مفقود' });
        }

        // التحقق من التوكن
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        
        // التحقق من وجود المستخدم
        const user = await db.get(
            'SELECT id, email, full_name, role FROM users WHERE id = ?', 
            [decoded.id]
        );

        if (!user) {
            return res.status(401).json({ error: 'المستخدم غير موجود' });
        }

        // إضافة المستخدم للطلب
        req.user = user;
        next();

    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ error: 'توكن غير صالح' });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'انتهت صلاحية التوكن' });
        }
        
        console.error('Auth middleware error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
};

// وسيط التحقق من صلاحية المسؤول
const adminMiddleware = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ error: 'غير مصرح - صلاحيات مسؤول مطلوبة' });
    }
};

module.exports = { authMiddleware, adminMiddleware };