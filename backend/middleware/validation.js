const { body, validationResult } = require('express-validator');

// قواعد التحقق من صحة البيانات
const validators = {
    // التحقق من تسجيل مستخدم جديد
    register: [
        body('fullName')
            .notEmpty().withMessage('الاسم مطلوب')
            .isLength({ min: 3, max: 100 }).withMessage('الاسم يجب أن يكون بين 3 و 100 حرف')
            .matches(/^[\u0600-\u065F\u066A-\u06EF\u06FA-\u06FFa-zA-Z\s]+$/).withMessage('الاسم يجب أن يحتوي على أحرف فقط'),
        
        body('email')
            .notEmpty().withMessage('البريد الإلكتروني مطلوب')
            .isEmail().withMessage('البريد الإلكتروني غير صالح')
            .normalizeEmail(),
        
        body('phone')
            .notEmpty().withMessage('رقم الهاتف مطلوب')
            .matches(/^[0-9+\s-]{10,15}$/).withMessage('رقم الهاتف غير صالح'),
        
        body('password')
            .notEmpty().withMessage('كلمة المرور مطلوبة')
            .isLength({ min: 8 }).withMessage('كلمة المرور يجب أن تكون 8 أحرف على الأقل')
            .matches(/^(?=.*[A-Za-z])(?=.*\d)/).withMessage('كلمة المرور يجب أن تحتوي على أحرف وأرقام')
    ],

    // التحقق من تسجيل الدخول
    login: [
        body('password')
            .notEmpty().withMessage('كلمة المرور مطلوبة')
    ],

    // التحقق من إنشاء طلب
    createOrder: [
        body('items')
            .isArray({ min: 1 }).withMessage('يجب إرسال عنصر واحد على الأقل'),
        
        body('items.*.id')
            .isInt().withMessage('معرف العنصر غير صالح'),
        
        body('items.*.quantity')
            .isInt({ min: 1, max: 20 }).withMessage('الكمية يجب أن تكون بين 1 و 20'),
        
        body('addressId')
            .notEmpty().withMessage('عنوان التوصيل مطلوب')
            .isInt().withMessage('معرف العنوان غير صالح'),
        
        body('paymentMethod')
            .isIn(['cash', 'card']).withMessage('طريقة دفع غير صالحة'),
        
        body('notes')
            .optional()
            .isLength({ max: 500 }).withMessage('الملاحظات طويلة جداً')
    ],

    // التحقق من إضافة عنوان
    addAddress: [
        body('addressLine')
            .notEmpty().withMessage('العنوان مطلوب')
            .isLength({ max: 200 }).withMessage('العنوان طويل جداً'),
        
        body('city')
            .notEmpty().withMessage('المدينة مطلوبة')
            .isLength({ max: 50 }).withMessage('اسم المدينة طويل جداً'),
        
        body('notes')
            .optional()
            .isLength({ max: 200 }).withMessage('الملاحظات طويلة جداً')
    ],

    // التحقق من تحديث حالة الطلب (للمسؤول)
    updateOrderStatus: [
        body('newStatus')
            .isIn(['CREATED', 'CONFIRMED', 'ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'])
            .withMessage('حالة غير صالحة')
    ],

    // التحقق من إضافة عنصر قائمة (للمسؤول)
    addMenuItem: [
        body('categoryId')
            .notEmpty().withMessage('القسم مطلوب')
            .isInt().withMessage('معرف القسم غير صالح'),
        
        body('nameAr')
            .notEmpty().withMessage('الاسم العربي مطلوب')
            .isLength({ max: 100 }).withMessage('الاسم طويل جداً'),
        
        body('price')
            .notEmpty().withMessage('السعر مطلوب')
            .isFloat({ min: 0.01, max: 9999.99 }).withMessage('السعر غير صالح'),
        
        body('descriptionAr')
            .optional()
            .isLength({ max: 500 }).withMessage('الوصف طويل جداً')
    ]
};

// وسيط التحقق من صحة البيانات
const validate = (validatorName) => {
    return [
        ...(validators[validatorName] || []),
        (req, res, next) => {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array().map(err => ({
                        field: err.param,
                        message: err.msg
                    }))
                });
            }
            next();
        }
    ];
};

module.exports = validate;