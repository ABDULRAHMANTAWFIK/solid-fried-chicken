const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const logger = require('../utils/logger');

class AuthController {
    // تسجيل مستخدم جديد
    async register(req, res) {
        const { fullName, email, phone, password } = req.body;

        try {
            logger.info(`Registration attempt for email: ${email}, phone: ${phone}`);

            // التحقق من عدم وجود المستخدم مسبقاً
            const existingUser = await db.get(
                'SELECT * FROM users WHERE email = ? OR phone = ?',
                [email, phone]
            );

            if (existingUser) {
                logger.warn(`Registration failed - user already exists: ${email}`);
                return res.status(400).json({ 
                    error: 'البريد الإلكتروني أو رقم الهاتف موجود مسبقاً' 
                });
            }

            // تشفير كلمة المرور
            const hashedPassword = await bcrypt.hash(password, 10);

            // إضافة المستخدم
            const result = await db.run(
                `INSERT INTO users (email, phone, password_hash, full_name, role, created_at, updated_at) 
                 VALUES (?, ?, ?, ?, 'customer', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [email, phone, hashedPassword, fullName]
            );

            logger.success(`User registered successfully: ${email}`);

            res.status(201).json({ 
                success: true, 
                message: 'تم إنشاء الحساب بنجاح',
                userId: result.lastID 
            });

        } catch (error) {
            logger.error('Registration error:', error);
            res.status(500).json({ error: 'حدث خطأ في الخادم' });
        }
    }

    // تسجيل الدخول
    async login(req, res) {
        const { email, phone, password } = req.body;

        try {
            logger.info(`Login attempt for: ${email || phone}`);

            // البحث عن المستخدم
            let user;
            if (email) {
                user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
            } else {
                user = await db.get('SELECT * FROM users WHERE phone = ?', [phone]);
            }

            if (!user) {
                logger.warn(`Login failed - user not found: ${email || phone}`);
                return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
            }

            // التحقق من كلمة المرور
            const validPassword = await bcrypt.compare(password, user.password_hash);
            if (!validPassword) {
                logger.warn(`Login failed - invalid password for: ${email || phone}`);
                return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
            }

            // تحديث آخر دخول
            await db.run(
                'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
                [user.id]
            );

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

            logger.success(`User logged in successfully: ${user.email}`);

            // إرجاع بيانات المستخدم (بدون كلمة المرور)
            const userData = {
                id: user.id,
                email: user.email,
                phone: user.phone,
                full_name: user.full_name,
                role: user.role,
                created_at: user.created_at,
                last_login: user.last_login
            };

            res.json({ 
                success: true, 
                token, 
                user: userData 
            });

        } catch (error) {
            logger.error('Login error:', error);
            res.status(500).json({ error: 'حدث خطأ في الخادم' });
        }
    }

    // التحقق من صحة التوكن
    async validateToken(req, res) {
        const token = req.headers.authorization?.split(' ')[1];

        if (!token) {
            return res.status(401).json({ valid: false });
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
            
            // التحقق من وجود المستخدم
            const user = await db.get(
                'SELECT id, email, full_name, role FROM users WHERE id = ?', 
                [decoded.id]
            );
            
            if (!user) {
                return res.status(401).json({ valid: false });
            }

            res.json({ valid: true, user });
        } catch (error) {
            logger.error('Token validation error:', error);
            res.status(401).json({ valid: false });
        }
    }

    // تحديث التوكن
    async refreshToken(req, res) {
        const token = req.headers.authorization?.split(' ')[1];

        if (!token) {
            return res.status(401).json({ error: 'توكن مطلوب' });
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', {
                ignoreExpiration: true
            });

            // التحقق من وجود المستخدم
            const user = await db.get(
                'SELECT id, email, role FROM users WHERE id = ?', 
                [decoded.id]
            );

            if (!user) {
                return res.status(401).json({ error: 'المستخدم غير موجود' });
            }

            // إنشاء توكن جديد
            const newToken = jwt.sign(
                { id: user.id, email: user.email, role: user.role },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '7d' }
            );

            res.json({ 
                success: true, 
                token: newToken 
            });

        } catch (error) {
            logger.error('Token refresh error:', error);
            res.status(401).json({ error: 'توكن غير صالح' });
        }
    }

    // تغيير كلمة المرور
    async changePassword(req, res) {
        const { currentPassword, newPassword } = req.body;
        const userId = req.user.id;

        try {
            // جلب المستخدم مع كلمة المرور
            const user = await db.get(
                'SELECT password_hash FROM users WHERE id = ?',
                [userId]
            );

            // التحقق من كلمة المرور الحالية
            const validPassword = await bcrypt.compare(currentPassword, user.password_hash);
            if (!validPassword) {
                logger.warn(`Password change failed - invalid current password for user: ${userId}`);
                return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة' });
            }

            // تشفير كلمة المرور الجديدة
            const hashedPassword = await bcrypt.hash(newPassword, 10);

            // تحديث كلمة المرور
            await db.run(
                'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [hashedPassword, userId]
            );

            logger.success(`Password changed successfully for user: ${userId}`);

            res.json({ 
                success: true, 
                message: 'تم تغيير كلمة المرور بنجاح' 
            });

        } catch (error) {
            logger.error('Password change error:', error);
            res.status(500).json({ error: 'حدث خطأ في تغيير كلمة المرور' });
        }
    }

    // طلب إعادة تعيين كلمة المرور
    async forgotPassword(req, res) {
        const { email } = req.body;

        try {
            // التحقق من وجود المستخدم
            const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);

            if (!user) {
                // لأسباب أمنية، لا نخبر بأن البريد غير موجود
                return res.json({ 
                    success: true, 
                    message: 'إذا كان البريد الإلكتروني مسجلاً، ستتلقى تعليمات إعادة التعيين' 
                });
            }

            // إنشاء رمز إعادة تعيين (صلاحية ساعة واحدة)
            const resetToken = jwt.sign(
                { id: user.id, email: user.email, purpose: 'password-reset' },
                process.env.JWT_SECRET || 'your-secret-key',
                { expiresIn: '1h' }
            );

            // هنا يمكن إرسال البريد الإلكتروني مع رابط إعادة التعيين
            // await emailService.sendPasswordResetEmail(user.email, resetToken);

            logger.info(`Password reset requested for: ${email}`);

            res.json({ 
                success: true, 
                message: 'إذا كان البريد الإلكتروني مسجلاً، ستتلقى تعليمات إعادة التعيين' 
            });

        } catch (error) {
            logger.error('Forgot password error:', error);
            res.status(500).json({ error: 'حدث خطأ في الخادم' });
        }
    }

    // إعادة تعيين كلمة المرور
    async resetPassword(req, res) {
        const { token, newPassword } = req.body;

        try {
            // التحقق من صحة الرمز
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

            if (decoded.purpose !== 'password-reset') {
                return res.status(400).json({ error: 'رمز غير صالح' });
            }

            // تشفير كلمة المرور الجديدة
            const hashedPassword = await bcrypt.hash(newPassword, 10);

            // تحديث كلمة المرور
            await db.run(
                'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [hashedPassword, decoded.id]
            );

            logger.success(`Password reset successfully for user: ${decoded.id}`);

            res.json({ 
                success: true, 
                message: 'تم إعادة تعيين كلمة المرور بنجاح' 
            });

        } catch (error) {
            if (error.name === 'TokenExpiredError') {
                return res.status(400).json({ error: 'انتهت صلاحية الرمز' });
            }
            logger.error('Reset password error:', error);
            res.status(500).json({ error: 'حدث خطأ في إعادة تعيين كلمة المرور' });
        }
    }

    // تسجيل الخروج (للسيرفر - العميل يتولى حذف التوكن)
    async logout(req, res) {
        // يمكن تسجيل وقت الخروج إذا أردت
        logger.info(`User logged out: ${req.user.id}`);
        res.json({ success: true, message: 'تم تسجيل الخروج بنجاح' });
    }
}

module.exports = new AuthController();