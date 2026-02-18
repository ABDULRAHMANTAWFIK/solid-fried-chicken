const rateLimit = require('express-rate-limit');

// محدد عام لجميع الطلبات
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 دقيقة
    max: 100, // الحد الأقصى 100 طلب لكل IP
    message: {
        error: 'لقد تخطيت الحد المسموح من الطلبات، الرجاء المحاولة بعد 15 دقيقة'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

// محدد خاص بمحاولات تسجيل الدخول
const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // ساعة واحدة
    max: 5, // 5 محاولات فاشلة كحد أقصى
    skipSuccessfulRequests: true, // تجاهل المحاولات الناجحة
    message: {
        error: 'لقد تخطيت الحد المسموح من محاولات تسجيل الدخول، الرجاء المحاولة بعد ساعة'
    },
    keyGenerator: (req) => {
        // استخدام البريد الإلكتروني أو رقم الهاتف كمفتاح
        return req.body.email || req.body.phone || req.ip;
    }
});

// محدد خاص بإنشاء الطلبات
const orderLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // ساعة واحدة
    max: 10, // 10 طلبات كحد أقصى في الساعة
    message: {
        error: 'لقد تخطيت الحد المسموح من الطلبات، الرجاء المحاولة بعد ساعة'
    }
});

// محدد خاص بإرسال رسائل الواتساب
const whatsappLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // ساعة واحدة
    max: 50, // 50 رسالة كحد أقصى في الساعة
    message: {
        error: 'لقد تخطيت الحد المسموح من رسائل الواتساب'
    }
});

module.exports = {
    globalLimiter,
    authLimiter,
    orderLimiter,
    whatsappLimiter
};