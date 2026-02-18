const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');

// تسجيل مستخدم جديد
router.post('/register', [
    body('fullName').notEmpty().withMessage('الاسم مطلوب'),
    body('email').isEmail().withMessage('البريد الإلكتروني غير صالح'),
    body('phone').notEmpty().withMessage('رقم الهاتف مطلوب'),
    body('password').isLength({ min: 8 }).withMessage('كلمة المرور يجب أن تكون 8 أحرف على الأقل')
], async (req, res) => {
    // التحقق من صحة البيانات
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { fullName, email, phone, password } = req.body;

    try {
        // التحقق من عدم وجود المستخدم مسبقاً
        const existingUser = await db.get(
            'SELECT * FROM users WHERE email = ? OR phone = ?',
            [email, phone]
        );

        if (existingUser) {
            return res.status(400).json({ 
                error: 'البريد الإلكتروني أو رقم الهاتف موجود مسبقاً' 
            });
        }

        // تشفير كلمة المرور
        const hashedPassword = await bcrypt.hash(password, 10);

        // إضافة المستخدم
        const result = await db.run(
            `INSERT INTO users (email, phone, password_hash, full_name, role) 
             VALUES (?, ?, ?, ?, ?)`,
            [email, phone, hashedPassword, fullName, 'customer']
        );

        res.status(201).json({ 
            success: true, 
            message: 'تم إنشاء الحساب بنجاح',
            userId: result.lastID 
        });

    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// تسجيل الدخول
router.post('/login', [
    body('password').notEmpty().withMessage('كلمة المرور مطلوبة')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { email, phone, password } = req.body;

    // التحقق من وجود بريد إلكتروني أو رقم هاتف
    if (!email && !phone) {
        return res.status(400).json({ 
            error: 'البريد الإلكتروني أو رقم الهاتف مطلوب' 
        });
    }

    try {
        // البحث عن المستخدم
        let user;
        if (email) {
            user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
        } else {
            user = await db.get('SELECT * FROM users WHERE phone = ?', [phone]);
        }

        if (!user) {
            return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
        }

        // التحقق من كلمة المرور
        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
        }

        // إنشاء توكن JWT
        const token = jwt.sign(
            { 
                id: user.id, 
                email: user.email, 
                role: user.role 
            },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '7d' }
        );

        // إرجاع بيانات المستخدم (بدون كلمة المرور)
        const userData = {
            id: user.id,
            email: user.email,
            phone: user.phone,
            full_name: user.full_name,
            role: user.role,
            created_at: user.created_at
        };

        res.json({ 
            success: true, 
            token, 
            user: userData 
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'حدث خطأ في الخادم' });
    }
});

// التحقق من صحة التوكن
router.get('/validate', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ valid: false });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
        
        // التحقق من وجود المستخدم
        const user = await db.get('SELECT id, email, role FROM users WHERE id = ?', [decoded.id]);
        
        if (!user) {
            return res.status(401).json({ valid: false });
        }

        res.json({ valid: true, user });
    } catch (error) {
        res.status(401).json({ valid: false });
    }
});

module.exports = router;