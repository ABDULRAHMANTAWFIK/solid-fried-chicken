// إدارة تسجيل الدخول والمستخدم
const Auth = {
    // التحقق من حالة تسجيل الدخول
    checkAuth: function() {
        const token = localStorage.getItem('token');
        const user = localStorage.getItem('user');
        
        if (token && user) {
            return {
                isAuthenticated: true,
                user: JSON.parse(user),
                token: token
            };
        }
        
        return {
            isAuthenticated: false,
            user: null,
            token: null
        };
    },

    // تسجيل الدخول
    login: async function(credentials) {
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(credentials)
            });

            const data = await response.json();

            if (response.ok) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                return {
                    success: true,
                    user: data.user
                };
            } else {
                return {
                    success: false,
                    error: data.error || 'خطأ في تسجيل الدخول'
                };
            }
        } catch (error) {
            return {
                success: false,
                error: 'حدث خطأ في الاتصال بالخادم'
            };
        }
    },

    // تسجيل الخروج
    logout: function() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/index.html';
    },

    // الحصول على التوكن
    getToken: function() {
        return localStorage.getItem('token');
    },

    // الحصول على المستخدم الحالي
    getCurrentUser: function() {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    },

    // تحديث معلومات المستخدم
    updateUser: function(userData) {
        localStorage.setItem('user', JSON.stringify(userData));
    },

    // التحقق من صلاحية التوكن
    validateToken: async function() {
        const token = this.getToken();
        if (!token) return false;

        try {
            const response = await fetch('/api/auth/validate', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            return response.ok;
        } catch (error) {
            return false;
        }
    },

    // إعادة توجيه المستخدمين غير المسجلين
    requireAuth: function(redirectTo = '/login.html') {
        if (!this.checkAuth().isAuthenticated) {
            window.location.href = redirectTo;
            return false;
        }
        return true;
    },

    // إعادة توجيه المسؤولين
    requireAdmin: function(redirectTo = '/index.html') {
        const auth = this.checkAuth();
        if (!auth.isAuthenticated || auth.user.role !== 'admin') {
            window.location.href = redirectTo;
            return false;
        }
        return true;
    }
};

// تحديث واجهة المستخدم بناءً على حالة تسجيل الدخول
function updateUIForAuth() {
    const auth = Auth.checkAuth();
    const loginLink = document.getElementById('loginLink');
    const profileLink = document.getElementById('profileLink');
    const logoutLink = document.getElementById('logoutLink');
    const adminLinks = document.querySelectorAll('.admin-only');

    if (auth.isAuthenticated) {
        // مستخدم مسجل
        if (loginLink) loginLink.style.display = 'none';
        if (profileLink) profileLink.style.display = 'inline';
        if (logoutLink) logoutLink.style.display = 'inline';

        // روابط المسؤول
        if (auth.user.role === 'admin') {
            adminLinks.forEach(link => link.style.display = 'inline');
        } else {
            adminLinks.forEach(link => link.style.display = 'none');
        }

        // تحديث اسم المستخدم في القائمة
        const userName = document.getElementById('userName');
        if (userName) {
            userName.textContent = auth.user.full_name;
        }
    } else {
        // زائر
        if (loginLink) loginLink.style.display = 'inline';
        if (profileLink) profileLink.style.display = 'none';
        if (logoutLink) logoutLink.style.display = 'none';
        adminLinks.forEach(link => link.style.display = 'none');
    }
}

// تسجيل الخروج
document.addEventListener('DOMContentLoaded', function() {
    const logoutBtn = document.getElementById('logoutLink');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            Auth.logout();
        });
    }

    // تحديث الواجهة
    updateUIForAuth();

    // التحقق من صلاحية التوكن كل ساعة
    setInterval(async () => {
        if (Auth.checkAuth().isAuthenticated) {
            const isValid = await Auth.validateToken();
            if (!isValid) {
                Auth.logout();
            }
        }
    }, 3600000);
});