const jwt = require('jsonwebtoken');
const db = require('../config/database');
const logger = require('../utils/logger');

/**
 * وسيط المصادقة - التحقق من صحة التوكن
 */
const authMiddleware = async (req, res, next) => {
    try {
        // الحصول على التوكن من الهيدر
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ 
                error: 'غير مصرح - التوكن مطلوب' 
            });
        }

        const token = authHeader.split(' ')[1];

        // التحقق من صحة التوكن
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        
        // التحقق من وجود المستخدم في قاعدة البيانات
        const user = await db.get(
            'SELECT id, email, phone, full_name, role, is_active FROM users WHERE id = ?',
            [decoded.id]
        );

        if (!user) {
            logger.warn(`Authentication failed - user not found: ${decoded.id}`);
            return res.status(401).json({ error: 'المستخدم غير موجود' });
        }

        // التحقق من أن الحساب نشط
        if (user.is_active === 0) {
            logger.warn(`Authentication failed - account disabled: ${user.id}`);
            return res.status(403).json({ error: 'الحساب معطل' });
        }

        // إضافة المستخدم للطلب
        req.user = {
            id: user.id,
            email: user.email,
            phone: user.phone,
            fullName: user.full_name,
            role: user.role
        };

        logger.info(`User authenticated: ${user.id} (${user.role})`);
        next();

    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ error: 'توكن غير صالح' });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'انتهت صلاحية التوكن' });
        }
        
        logger.error('Auth middleware error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
};

/**
 * وسيط التحقق من صلاحية المسؤول
 */
const adminMiddleware = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'غير مصرح' });
    }

    if (req.user.role !== 'admin') {
        logger.warn(`Admin access denied for user: ${req.user.id}`);
        return res.status(403).json({ error: 'غير مصرح - صلاحيات مسؤول مطلوبة' });
    }

    logger.info(`Admin access granted: ${req.user.id}`);
    next();
};

/**
 * وسيط التحقق من صلاحية المستخدم (لنفسه فقط)
 */
const selfMiddleware = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'غير مصرح' });
    }

    const userId = parseInt(req.params.id || req.params.userId);
    
    // المسؤول يمكنه الوصول لأي مستخدم
    if (req.user.role === 'admin') {
        return next();
    }

    // المستخدم العادي يمكنه الوصول لنفسه فقط
    if (req.user.id !== userId) {
        logger.warn(`Self access denied - user ${req.user.id} trying to access ${userId}`);
        return res.status(403).json({ error: 'غير مصرح - لا يمكنك الوصول لهذا المستخدم' });
    }

    next();
};

/**
 * وسيط التحقق من صلاحيات متعددة
 */
const rolesMiddleware = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'غير مصرح' });
        }

        if (!allowedRoles.includes(req.user.role)) {
            logger.warn(`Role access denied - user ${req.user.id} with role ${req.user.role} needs ${allowedRoles.join(', ')}`);
            return res.status(403).json({ error: 'غير مصرح - صلاحيات غير كافية' });
        }

        next();
    };
};

/**
 * وسيط التحقق من ملكية المورد (للمطعم)
 */
const restaurantOwnerMiddleware = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({ error: 'غير مصرح' });
        }

        // المسؤول يمكنه الوصول لأي مطعم
        if (req.user.role === 'admin') {
            return next();
        }

        const restaurantId = parseInt(req.params.restaurantId || req.body.restaurantId || 1);

        // التحقق من أن المستخدم يملك المطعم (للتوسع المستقبلي)
        const ownership = await db.get(
            'SELECT * FROM restaurant_owners WHERE user_id = ? AND restaurant_id = ?',
            [req.user.id, restaurantId]
        );

        if (!ownership && req.user.role !== 'admin') {
            logger.warn(`Restaurant ownership denied - user ${req.user.id} for restaurant ${restaurantId}`);
            return res.status(403).json({ error: 'غير مصرح - لست مالك هذا المطعم' });
        }

        next();
    } catch (error) {
        logger.error('Restaurant owner middleware error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
};

/**
 * وسيط التحقق من صحة التوكن اختيارياً
 */
const optionalAuthMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return next();
        }

        const token = authHeader.split(' ')[1];

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
            
            const user = await db.get(
                'SELECT id, email, full_name, role FROM users WHERE id = ?',
                [decoded.id]
            );

            if (user) {
                req.user = {
                    id: user.id,
                    email: user.email,
                    fullName: user.full_name,
                    role: user.role
                };
            }
        } catch (error) {
            // تجاهل أخطاء التوكن - المستخدم سيعامل كضيف
        }

        next();
    } catch (error) {
        logger.error('Optional auth middleware error:', error);
        next();
    }
};

/**
 * وسيط تسجيل الخروج (إبطال التوكن)
 */
const logoutMiddleware = async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        
        if (token) {
            // يمكن إضافة التوكن للقائمة السوداء إذا كان لديك نظام لذلك
            // await blacklistToken(token);
            logger.info(`User logged out: ${req.user?.id}`);
        }

        next();
    } catch (error) {
        logger.error('Logout middleware error:', error);
        next();
    }
};

/**
 * وسيط تجديد التوكن
 */
const refreshTokenMiddleware = async (req, res, next) => {
    try {
        const refreshToken = req.body.refreshToken;

        if (!refreshToken) {
            return res.status(401).json({ error: 'رمز التحديث مطلوب' });
        }

        // التحقق من صحة رمز التحديث
        const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || 'your-refresh-secret');

        // التحقق من وجود المستخدم
        const user = await db.get(
            'SELECT id, email, role FROM users WHERE id = ?',
            [decoded.id]
        );

        if (!user) {
            return res.status(401).json({ error: 'مستخدم غير صالح' });
        }

        // إنشاء توكن جديد
        const newToken = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '7d' }
        );

        req.newToken = newToken;
        next();
    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({ error: 'رمز تحديث غير صالح' });
        }
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'انتهت صلاحية رمز التحديث' });
        }

        logger.error('Refresh token middleware error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
};

module.exports = {
    authMiddleware,
    adminMiddleware,
    selfMiddleware,
    rolesMiddleware,
    restaurantOwnerMiddleware,
    optionalAuthMiddleware,
    logoutMiddleware,
    refreshTokenMiddleware
};