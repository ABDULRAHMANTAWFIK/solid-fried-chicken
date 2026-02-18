// إدارة تتبع الطلبات
const OrderTracker = {
    // رقم الطلب الحالي
    orderNumber: null,
    
    // مؤقت التحديث التلقائي
    refreshInterval: null,
    
    // عدد محاولات إعادة التحميل
    retryCount: 0,
    
    // الحد الأقصى لمحاولات إعادة التحميل
    maxRetries: 3,

    // تهيئة المتتبع
    init: function(orderNumber) {
        this.orderNumber = orderNumber;
        this.loadOrderData();
        this.startAutoRefresh();
        
        // تنظيف عند مغادرة الصفحة
        window.addEventListener('beforeunload', () => {
            this.stopAutoRefresh();
        });
    },

    // تحميل بيانات الطلب
    loadOrderData: async function() {
        try {
            const response = await fetch(`/api/orders/${this.orderNumber}/track`);
            
            if (!response.ok) {
                throw new Error('الطلب غير موجود');
            }
            
            const data = await response.json();
            this.updateUI(data);
            this.retryCount = 0; // إعادة تعيين عد المحاولات عند النجاح
            
        } catch (error) {
            console.error('خطأ في تحميل بيانات الطلب:', error);
            
            if (this.retryCount < this.maxRetries) {
                this.retryCount++;
                setTimeout(() => this.loadOrderData(), 2000);
            } else {
                this.showError('لم نتمكن من تحميل بيانات الطلب');
            }
        }
    },

    // تحديث الواجهة
    updateUI: function(data) {
        this.updateOrderInfo(data.order);
        this.updateProgressBar(data.order.status);
        this.updateTimeline(data.history);
        this.updateOrderItems(data.items);
        this.updateAddress(data.address);
    },

    // تحديث معلومات الطلب
    updateOrderInfo: function(order) {
        const orderNumberEl = document.getElementById('orderNumber');
        const orderDateEl = document.getElementById('orderDate');
        const orderTotalEl = document.getElementById('orderTotal');

        if (orderNumberEl) {
            orderNumberEl.textContent = `طلب #${order.order_number}`;
        }

        if (orderDateEl) {
            orderDateEl.textContent = new Date(order.created_at).toLocaleDateString('ar-EG', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }

        if (orderTotalEl) {
            orderTotalEl.textContent = order.total_amount + ' ج.م';
        }
    },

    // تحديث شريط التقدم
    updateProgressBar: function(currentStatus) {
        const progressEl = document.getElementById('trackingProgress');
        if (!progressEl) return;

        const statusOrder = ['CREATED', 'CONFIRMED', 'ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED'];
        const statusLabels = {
            'CREATED': 'تم إنشاء الطلب',
            'CONFIRMED': 'تم التأكيد',
            'ASSIGNED': 'مع عامل التوصيل',
            'OUT_FOR_DELIVERY': 'في الطريق',
            'DELIVERED': 'تم التسليم',
            'CANCELLED': 'ملغي'
        };

        if (currentStatus === 'CANCELLED') {
            progressEl.innerHTML = `
                <div class="progress-cancelled">
                    <div class="cancelled-marker">✗</div>
                    <span class="cancelled-text">تم إلغاء الطلب</span>
                </div>
            `;
            return;
        }

        const currentIndex = statusOrder.indexOf(currentStatus);
        
        const progressHTML = statusOrder.map((status, index) => {
            const isCompleted = index <= currentIndex;
            const isCurrent = index === currentIndex;
            
            return `
                <div class="progress-step ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}">
                    <div class="step-marker">${isCompleted ? '✓' : index + 1}</div>
                    <div class="step-label">${statusLabels[status]}</div>
                </div>
            `;
        }).join('');

        progressEl.innerHTML = `
            <div class="progress-track">
                ${progressHTML}
            </div>
        `;
    },

    // تحديث الجدول الزمني
    updateTimeline: function(history) {
        const timelineEl = document.getElementById('timeline');
        if (!timelineEl) return;

        const statusLabels = {
            'CREATED': 'تم إنشاء الطلب',
            'CONFIRMED': 'تم التأكيد',
            'ASSIGNED': 'مع عامل التوصيل',
            'OUT_FOR_DELIVERY': 'في الطريق',
            'DELIVERED': 'تم التسليم',
            'CANCELLED': 'ملغي'
        };

        if (!history || history.length === 0) {
            timelineEl.innerHTML = '<p class="no-data">لا يوجد سجل للطلب</p>';
            return;
        }

        timelineEl.innerHTML = history.map(entry => `
            <div class="timeline-item fade-in">
                <div class="timeline-marker status-${entry.status.toLowerCase()}"></div>
                <div class="timeline-content">
                    <div class="timeline-status">${statusLabels[entry.status]}</div>
                    <div class="timeline-date">${new Date(entry.created_at).toLocaleString('ar-EG')}</div>
                    ${entry.changed_by ? '<div class="timeline-actor">بواسطة: المسؤول</div>' : ''}
                </div>
            </div>
        `).join('');
    },

    // تحديث عناصر الطلب
    updateOrderItems: function(items) {
        const itemsEl = document.getElementById('orderItems');
        if (!itemsEl) return;

        if (!items || items.length === 0) {
            itemsEl.innerHTML = '<p class="no-data">لا توجد عناصر</p>';
            return;
        }

        itemsEl.innerHTML = items.map(item => `
            <div class="order-item">
                <div class="item-info">
                    <span class="item-name">${item.name_ar}</span>
                    <span class="item-quantity">x${item.quantity}</span>
                </div>
                <span class="item-price">${item.unit_price * item.quantity} ج.م</span>
            </div>
        `).join('');
    },

    // تحديث عنوان التوصيل
    updateAddress: function(address) {
        const addressEl = document.getElementById('deliveryAddress');
        if (!addressEl) return;

        if (!address) {
            addressEl.innerHTML = '<p class="no-data">لا يوجد عنوان للتوصيل</p>';
            return;
        }

        addressEl.innerHTML = `
            <p class="address-line">${address.address_line}</p>
            <p class="address-city">${address.city}</p>
            ${address.notes ? `<p class="address-notes">${address.notes}</p>` : ''}
        `;
    },

    // بدء التحديث التلقائي
    startAutoRefresh: function() {
        this.refreshInterval = setInterval(() => {
            this.loadOrderData();
        }, 15000); // كل 15 ثانية
    },

    // إيقاف التحديث التلقائي
    stopAutoRefresh: function() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }
    },

    // تحديث يدوي
    refresh: function() {
        this.loadOrderData();
        
        // تأثير حركي على زر التحديث
        const refreshBtn = document.querySelector('.refresh-icon');
        if (refreshBtn) {
            refreshBtn.style.transform = 'rotate(360deg)';
            setTimeout(() => {
                refreshBtn.style.transform = 'rotate(0deg)';
            }, 300);
        }
    },

    // إظهار خطأ
    showError: function(message) {
        const container = document.querySelector('.main-content .container');
        const errorContainer = document.getElementById('errorContainer');
        
        if (container) container.style.display = 'none';
        if (errorContainer) {
            errorContainer.style.display = 'flex';
            errorContainer.querySelector('p').textContent = message;
        }
    },

    // مشاركة الطلب عبر واتساب
    shareOnWhatsApp: function() {
        const message = `طلب رقم #${this.orderNumber} - سوليد فرايد تشيكن`;
        const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
        window.open(url, '_blank');
    },

    // نسخ رقم الطلب
    copyOrderNumber: function() {
        navigator.clipboard.writeText(this.orderNumber);
        
        // إظهار إشعار
        const notification = document.createElement('div');
        notification.className = 'toast success';
        notification.textContent = 'تم نسخ رقم الطلب';
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 2000);
    }
};

// تهيئة عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', function() {
    const urlParams = new URLSearchParams(window.location.search);
    const orderNumber = urlParams.get('order');
    
    if (orderNumber) {
        OrderTracker.init(orderNumber);
    } else {
        OrderTracker.showError('رقم الطلب غير موجود');
    }

    // زر التحديث اليدوي
    const refreshBtn = document.querySelector('.refresh-section button');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => OrderTracker.refresh());
    }

    // زر المشاركة
    const shareBtn = document.getElementById('shareOrder');
    if (shareBtn) {
        shareBtn.addEventListener('click', () => OrderTracker.shareOnWhatsApp());
    }

    // زر نسخ الرقم
    const copyBtn = document.getElementById('copyOrderNumber');
    if (copyBtn) {
        copyBtn.addEventListener('click', () => OrderTracker.copyOrderNumber());
    }
});