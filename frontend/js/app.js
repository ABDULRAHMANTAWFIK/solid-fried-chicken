// ==================== التطبيق الرئيسي ====================

// تهيئة التطبيق
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Solid Fried Chicken App initialized');
    
    // تحديث واجهة المستخدم حسب حالة تسجيل الدخول
    updateUIBasedOnAuth();
    
    // تحديث عداد السلة
    updateCartCount();
    
    // إضافة مستمعي الأحداث العامة
    initGlobalEventListeners();
    
    // تحميل الإعدادات
    loadAppSettings();
});

// ==================== إدارة المستخدم ====================

// تحديث الواجهة حسب حالة تسجيل الدخول
function updateUIBasedOnAuth() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    
    // عناصر القائمة
    const loginLink = document.getElementById('loginLink');
    const registerLink = document.getElementById('registerLink');
    const profileLink = document.getElementById('profileLink');
    const logoutLink = document.getElementById('logoutLink');
    const adminLinks = document.querySelectorAll('.admin-only');
    const userNameSpan = document.getElementById('userName');
    
    if (token && user) {
        // مستخدم مسجل
        if (loginLink) loginLink.style.display = 'none';
        if (registerLink) registerLink.style.display = 'none';
        if (profileLink) profileLink.style.display = 'inline-block';
        if (logoutLink) logoutLink.style.display = 'inline-block';
        if (userNameSpan) userNameSpan.textContent = user.full_name || 'مستخدم';
        
        // روابط المسؤول
        if (user.role === 'admin') {
            adminLinks.forEach(link => link.style.display = 'inline-block');
        } else {
            adminLinks.forEach(link => link.style.display = 'none');
        }
    } else {
        // زائر
        if (loginLink) loginLink.style.display = 'inline-block';
        if (registerLink) registerLink.style.display = 'inline-block';
        if (profileLink) profileLink.style.display = 'none';
        if (logoutLink) logoutLink.style.display = 'none';
        adminLinks.forEach(link => link.style.display = 'none');
        if (userNameSpan) userNameSpan.textContent = '';
    }
}

// ==================== إدارة السلة ====================

// مفتاح التخزين للسلة
const CART_STORAGE_KEY = 'shopping_cart';

// الحصول على محتويات السلة
function getCart() {
    const cart = localStorage.getItem(CART_STORAGE_KEY);
    return cart ? JSON.parse(cart) : [];
}

// حفظ السلة
function saveCart(cart) {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    updateCartCount();
    triggerCartUpdateEvent();
}

// إضافة عنصر للسلة
function addToCart(itemId, name, price, quantity = 1) {
    const cart = getCart();
    const existingItem = cart.find(item => item.id === itemId);
    
    if (existingItem) {
        existingItem.quantity += quantity;
    } else {
        cart.push({
            id: itemId,
            name: name,
            price: price,
            quantity: quantity
        });
    }
    
    saveCart(cart);
    showNotification('تمت إضافة المنتج إلى السلة', 'success');
    animateCartBadge();
}

// إزالة عنصر من السلة
function removeFromCart(itemId) {
    const cart = getCart();
    const newCart = cart.filter(item => item.id !== itemId);
    saveCart(newCart);
    showNotification('تمت إزالة المنتج من السلة', 'info');
}

// تحديث كمية عنصر
function updateCartItemQuantity(itemId, newQuantity) {
    if (newQuantity < 1) {
        removeFromCart(itemId);
        return;
    }
    
    const cart = getCart();
    const item = cart.find(item => item.id === itemId);
    
    if (item) {
        item.quantity = newQuantity;
        saveCart(cart);
    }
}

// تفريغ السلة
function clearCart() {
    localStorage.removeItem(CART_STORAGE_KEY);
    updateCartCount();
    triggerCartUpdateEvent();
    showNotification('تم تفريغ السلة', 'info');
}

// حساب إجمالي السلة
function getCartTotal() {
    const cart = getCart();
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
}

// حساب عدد العناصر في السلة
function getCartItemCount() {
    const cart = getCart();
    return cart.reduce((count, item) => count + item.quantity, 0);
}

// تحديث عداد السلة
function updateCartCount() {
    const count = getCartItemCount();
    const cartCounts = document.querySelectorAll('.cart-count');
    
    cartCounts.forEach(el => {
        el.textContent = count;
        if (count > 0) {
            el.style.display = 'inline';
        } else {
            el.style.display = 'none';
        }
    });
}

// تحريك عداد السلة
function animateCartBadge() {
    const badges = document.querySelectorAll('.cart-count');
    badges.forEach(badge => {
        badge.classList.add('cart-badge-pulse');
        setTimeout(() => {
            badge.classList.remove('cart-badge-pulse');
        }, 500);
    });
}

// إطلاق حدث تحديث السلة
function triggerCartUpdateEvent() {
    const event = new CustomEvent('cartUpdated', {
        detail: {
            cart: getCart(),
            total: getCartTotal(),
            count: getCartItemCount()
        }
    });
    document.dispatchEvent(event);
}

// ==================== الإشعارات ====================

// إظهار إشعار
function showNotification(message, type = 'success', duration = 3000) {
    const container = document.getElementById('notificationContainer') || createNotificationContainer();
    
    const notification = document.createElement('div');
    notification.className = `notification ${type} fade-in`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-message">${message}</span>
            <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
        </div>
    `;
    
    container.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('fade-out');
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 300);
    }, duration);
}

// إنشاء حاوية الإشعارات
function createNotificationContainer() {
    const container = document.createElement('div');
    container.id = 'notificationContainer';
    container.className = 'notification-container';
    document.body.appendChild(container);
    return container;
}

// إظهار رسالة خطأ
function showError(message) {
    showNotification(message, 'error');
}

// إظهار رسالة نجاح
function showSuccess(message) {
    showNotification(message, 'success');
}

// إظهار رسالة تحذير
function showWarning(message) {
    showNotification(message, 'warning');
}

// إظهار رسالة معلومات
function showInfo(message) {
    showNotification(message, 'info');
}

// ==================== الإعدادات العامة ====================

// تحميل إعدادات التطبيق
async function loadAppSettings() {
    try {
        const response = await fetch('/api/settings/public');
        const settings = await response.json();
        
        // تطبيق الإعدادات
        if (settings.theme) {
            document.documentElement.style.setProperty('--primary-color', settings.theme.primary);
            document.documentElement.style.setProperty('--secondary-color', settings.theme.secondary);
        }
        
        if (settings.restaurant) {
            document.title = settings.restaurant.name + ' - طلب طعام';
            updateRestaurantInfo(settings.restaurant);
        }
    } catch (error) {
        console.error('Error loading settings:', error);
    }
}

// تحديث معلومات المطعم
function updateRestaurantInfo(restaurant) {
    const restaurantName = document.getElementById('restaurantName');
    const restaurantPhone = document.getElementById('restaurantPhone');
    
    if (restaurantName) restaurantName.textContent = restaurant.name;
    if (restaurantPhone) restaurantPhone.textContent = restaurant.phone;
}

// ==================== معالجة الأخطاء ====================

// معالج الأخطاء العام
window.addEventListener('error', function(event) {
    console.error('Global error:', event.error);
    showError('حدث خطأ غير متوقع');
});

// معالج رفض الوعود
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
    showError('حدث خطأ في معالجة الطلب');
});

// ==================== مستمعي الأحداث العامة ====================

// تهيئة مستمعي الأحداث العامة
function initGlobalEventListeners() {
    // زر تسجيل الخروج
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function(e) {
            e.preventDefault();
            logout();
        });
    }
    
    // أزرار العودة للأعلى
    const backToTopBtn = document.getElementById('backToTop');
    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', function() {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
    
    // مراقبة التمرير لإظهار/إخفاء زر العودة للأعلى
    window.addEventListener('scroll', function() {
        if (backToTopBtn) {
            if (window.scrollY > 300) {
                backToTopBtn.classList.add('visible');
            } else {
                backToTopBtn.classList.remove('visible');
            }
        }
    });
    
    // قائمة الموبايل
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const navLinks = document.getElementById('navLinks');
    
    if (mobileMenuBtn && navLinks) {
        mobileMenuBtn.addEventListener('click', function() {
            navLinks.classList.toggle('active');
            mobileMenuBtn.classList.toggle('active');
        });
    }
}

// ==================== تسجيل الخروج ====================

// تسجيل الخروج
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('rememberMe');
    
    showSuccess('تم تسجيل الخروج بنجاح');
    
    setTimeout(() => {
        window.location.href = '/index.html';
    }, 1000);
}

// ==================== طلبات AJAX ====================

// دالة مساعدة لطلبات AJAX
async function apiRequest(url, options = {}) {
    const token = localStorage.getItem('token');
    
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(token && { 'Authorization': `Bearer ${token}` })
        }
    };
    
    try {
        const response = await fetch(url, { ...defaultOptions, ...options });
        
        if (!response.ok) {
            if (response.status === 401) {
                // توكن غير صالح - تسجيل خروج تلقائي
                logout();
                throw new Error('انتهت صلاحية الجلسة');
            }
            
            const error = await response.json();
            throw new Error(error.error || 'حدث خطأ في الطلب');
        }
        
        return await response.json();
    } catch (error) {
        console.error('API request error:', error);
        throw error;
    }
}

// ==================== أدوات مساعدة ====================

// تنسيق التاريخ
function formatDate(date, format = 'short') {
    const d = new Date(date);
    
    if (format === 'short') {
        return d.toLocaleDateString('ar-EG');
    } else if (format === 'long') {
        return d.toLocaleDateString('ar-EG', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    } else if (format === 'full') {
        return d.toLocaleDateString('ar-EG', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    return d.toLocaleDateString('ar-EG');
}

// تنسيق العملة
function formatCurrency(amount) {
    return new Intl.NumberFormat('ar-EG', {
        style: 'currency',
        currency: 'EGP',
        minimumFractionDigits: 2
    }).format(amount);
}

// إنشاء رقم عشوائي
function randomNumber(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

// نسخ نص إلى الحافظة
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showSuccess('تم النسخ إلى الحافظة');
    }).catch(() => {
        showError('فشل النسخ إلى الحافظة');
    });
}

// تصدير الدوال للاستخدام العام
window.app = {
    getCart,
    saveCart,
    addToCart,
    removeFromCart,
    updateCartItemQuantity,
    clearCart,
    getCartTotal,
    getCartItemCount,
    showNotification,
    showError,
    showSuccess,
    showWarning,
    showInfo,
    formatDate,
    formatCurrency,
    copyToClipboard,
    apiRequest
};