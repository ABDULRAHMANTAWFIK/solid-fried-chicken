// إدارة سلة التسوق
const Cart = {
    // مفتاح التخزين في localStorage
    STORAGE_KEY: 'shopping_cart',

    // الحصول على محتويات السلة
    getCart: function() {
        const cart = localStorage.getItem(this.STORAGE_KEY);
        return cart ? JSON.parse(cart) : [];
    },

    // حفظ السلة
    saveCart: function(cart) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(cart));
        this.updateCartCount();
        this.updateCartDisplay();
    },

    // إضافة عنصر للسلة
    addItem: function(item) {
        const cart = this.getCart();
        const existingItem = cart.find(i => i.id === item.id);

        if (existingItem) {
            existingItem.quantity += item.quantity || 1;
        } else {
            cart.push({
                ...item,
                quantity: item.quantity || 1
            });
        }

        this.saveCart(cart);
        this.showNotification('تمت إضافة المنتج إلى السلة');
        
        // تأثير حركي على عداد السلة
        this.animateCartBadge();
    },

    // إزالة عنصر من السلة
    removeItem: function(itemId) {
        const cart = this.getCart();
        const newCart = cart.filter(item => item.id !== itemId);
        this.saveCart(newCart);
        this.showNotification('تمت إزالة المنتج من السلة');
    },

    // تحديث كمية عنصر
    updateQuantity: function(itemId, quantity) {
        if (quantity < 1) {
            this.removeItem(itemId);
            return;
        }

        const cart = this.getCart();
        const item = cart.find(i => i.id === itemId);
        
        if (item) {
            item.quantity = quantity;
            this.saveCart(cart);
        }
    },

    // تفريغ السلة
    clearCart: function() {
        localStorage.removeItem(this.STORAGE_KEY);
        this.updateCartCount();
        this.updateCartDisplay();
    },

    // حساب المجموع
    getTotal: function() {
        const cart = this.getCart();
        return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    },

    // حساب عدد العناصر
    getItemCount: function() {
        const cart = this.getCart();
        return cart.reduce((count, item) => count + item.quantity, 0);
    },

    // تحديث عداد السلة في الواجهة
    updateCartCount: function() {
        const count = this.getItemCount();
        const cartCounts = document.querySelectorAll('.cart-count');
        
        cartCounts.forEach(el => {
            el.textContent = count;
            if (count > 0) {
                el.style.display = 'inline';
            } else {
                el.style.display = 'none';
            }
        });
    },

    // تحديث عرض السلة
    updateCartDisplay: function() {
        const cartContainer = document.getElementById('cartItems');
        const cartTotal = document.getElementById('cartTotal');
        
        if (!cartContainer) return;

        const cart = this.getCart();
        
        if (cart.length === 0) {
            cartContainer.innerHTML = '<p class="empty-cart">السلة فارغة</p>';
            if (cartTotal) cartTotal.textContent = '0 ج.م';
            return;
        }

        let html = '';
        cart.forEach(item => {
            html += `
                <div class="cart-item">
                    <div class="cart-item-info">
                        <h4>${item.name}</h4>
                        <span class="cart-item-price">${item.price} ج.م</span>
                    </div>
                    <div class="cart-item-quantity">
                        <button onclick="Cart.decreaseQuantity(${item.id})">-</button>
                        <span>${item.quantity}</span>
                        <button onclick="Cart.increaseQuantity(${item.id})">+</button>
                    </div>
                    <button class="cart-item-remove" onclick="Cart.removeItem(${item.id})">
                        <i class="remove-icon">×</i>
                    </button>
                </div>
            `;
        });

        cartContainer.innerHTML = html;
        if (cartTotal) {
            cartTotal.textContent = this.getTotal() + ' ج.م';
        }
    },

    // زيادة الكمية
    increaseQuantity: function(itemId) {
        const cart = this.getCart();
        const item = cart.find(i => i.id === itemId);
        if (item) {
            this.updateQuantity(itemId, item.quantity + 1);
        }
    },

    // تقليل الكمية
    decreaseQuantity: function(itemId) {
        const cart = this.getCart();
        const item = cart.find(i => i.id === itemId);
        if (item) {
            this.updateQuantity(itemId, item.quantity - 1);
        }
    },

    // إظهار إشعار
    showNotification: function(message) {
        const notification = document.createElement('div');
        notification.className = 'cart-notification';
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 2000);
    },

    // تأثير حركي على عداد السلة
    animateCartBadge: function() {
        const badges = document.querySelectorAll('.cart-count');
        badges.forEach(badge => {
            badge.classList.add('cart-badge-pulse');
            setTimeout(() => {
                badge.classList.remove('cart-badge-pulse');
            }, 500);
        });
    },

    // التحقق من صلاحية العناصر قبل الدفع
    validateCart: async function() {
        const cart = this.getCart();
        if (cart.length === 0) {
            return {
                valid: false,
                error: 'السلة فارغة'
            };
        }

        try {
            // التحقق من توفر العناصر والأسعار
            const response = await fetch('/api/cart/validate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ items: cart })
            });

            const data = await response.json();
            
            if (!response.ok) {
                return {
                    valid: false,
                    error: data.error || 'بعض العناصر غير متوفرة'
                };
            }

            // تحديث الأسعار إذا تغيرت
            if (data.updatedPrices) {
                this.updatePrices(data.updatedPrices);
            }

            return {
                valid: true,
                data: data
            };
        } catch (error) {
            return {
                valid: false,
                error: 'حدث خطأ في التحقق من السلة'
            };
        }
    },

    // تحديث الأسعار
    updatePrices: function(updatedPrices) {
        const cart = this.getCart();
        let updated = false;

        cart.forEach(item => {
            if (updatedPrices[item.id]) {
                item.price = updatedPrices[item.id];
                updated = true;
            }
        });

        if (updated) {
            this.saveCart(cart);
            this.showNotification('تم تحديث أسعار بعض المنتجات');
        }
    }
};

// تهيئة السلة عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', function() {
    Cart.updateCartCount();
    Cart.updateCartDisplay();

    // فتح/إغلاق السلة الجانبية
    const cartLink = document.getElementById('cartLink');
    const cartSidebar = document.getElementById('cartSidebar');
    const closeCart = document.getElementById('closeCart');

    if (cartLink && cartSidebar) {
        cartLink.addEventListener('click', function(e) {
            e.preventDefault();
            cartSidebar.classList.toggle('open');
        });
    }

    if (closeCart && cartSidebar) {
        closeCart.addEventListener('click', function() {
            cartSidebar.classList.remove('open');
        });
    }
});