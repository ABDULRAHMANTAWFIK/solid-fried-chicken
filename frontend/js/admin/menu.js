// ==================== سجل الواتساب - لوحة التحكم ====================

let currentPage = 1;
let totalPages = 1;
let currentLog = null;

// تهيئة الصفحة
document.addEventListener('DOMContentLoaded', function() {
    checkAdminAuth();
    loadStats();
    loadLogs();
    initEventListeners();
});

// التحقق من صلاحية المسؤول
function checkAdminAuth() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user || user.role !== 'admin') {
        window.location.href = '../login.html';
        return;
    }
    document.getElementById('adminName').textContent = user.full_name || 'المسؤول';
}

// تهيئة مستمعي الأحداث
function initEventListeners() {
    // أزرار التصفية
    const applyFiltersBtn = document.getElementById('applyFilters');
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', applyFilters);
    }

    const resetFiltersBtn = document.getElementById('resetFilters');
    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', resetFilters);
    }

    // حقل البحث (عند الضغط على Enter)
    const searchInputs = document.querySelectorAll('.filter-input');
    searchInputs.forEach(input => {
        input.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                applyFilters();
            }
        });
    });

    // زر تصدير
    const exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportLogs);
    }

    // زر تنظيف السجلات القديمة
    const cleanupBtn = document.getElementById('cleanupBtn');
    if (cleanupBtn) {
        cleanupBtn.addEventListener('click', showCleanupModal);
    }

    // تأكيد تنظيف السجلات
    const confirmCleanupBtn = document.getElementById('confirmCleanup');
    if (confirmCleanupBtn) {
        confirmCleanupBtn.addEventListener('click', cleanupOldLogs);
    }

    // إعادة إرسال رسالة
    const resendBtn = document.getElementById('resendMessage');
    if (resendBtn) {
        resendBtn.addEventListener('click', resendMessage);
    }

    // تسجيل الخروج
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '../login.html';
        });
    }
}

// ==================== تحميل البيانات ====================

// تحميل الإحصائيات
async function loadStats() {
    try {
        const response = await fetch('/api/admin/whatsapp/stats', {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        const stats = await response.json();

        document.getElementById('totalMessages').textContent = stats.total || 0;
        document.getElementById('sentMessages').textContent = stats.sent || 0;
        document.getElementById('failedMessages').textContent = stats.failed || 0;
        document.getElementById('skippedMessages').textContent = stats.skipped || 0;
        document.getElementById('todayMessages').textContent = stats.today || 0;
        document.getElementById('monthMessages').textContent = stats.thisMonth || 0;
        
        // تحديث شريط التقدم
        const successRate = stats.total > 0 ? (stats.sent / stats.total * 100).toFixed(1) : 0;
        document.getElementById('successRate').textContent = successRate + '%';
        document.getElementById('successBar').style.width = successRate + '%';
    } catch (error) {
        console.error('Error loading stats:', error);
        showError('حدث خطأ في تحميل الإحصائيات');
    }
}

// تحميل السجلات
async function loadLogs() {
    try {
        showLoading();

        const status = document.getElementById('filterStatus').value;
        const phone = document.getElementById('filterPhone').value;
        const orderId = document.getElementById('filterOrder').value;
        const startDate = document.getElementById('filterStartDate').value;
        const endDate = document.getElementById('filterEndDate').value;

        const params = new URLSearchParams({
            page: currentPage,
            limit: 20,
            status: status || '',
            phone: phone || '',
            orderId: orderId || '',
            startDate: startDate || '',
            endDate: endDate || ''
        });

        const response = await fetch(`/api/admin/whatsapp/logs?${params}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        const data = await response.json();

        if (response.ok) {
            displayLogs(data.logs);
            updatePagination(data.pagination);
        }

        hideLoading();
    } catch (error) {
        hideLoading();
        showError('حدث خطأ في تحميل السجلات');
    }
}

// عرض السجلات
function displayLogs(logs) {
    const tbody = document.getElementById('logsTableBody');
    if (!tbody) return;

    if (!logs || logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="no-data">لا توجد سجلات</td></tr>';
        return;
    }

    tbody.innerHTML = logs.map(log => {
        const statusClass = {
            'sent': 'success',
            'failed': 'error',
            'skipped': 'warning'
        }[log.status] || '';

        const statusText = {
            'sent': 'تم الإرسال',
            'failed': 'فشل',
            'skipped': 'تم التجاهل'
        }[log.status] || log.status;

        return `
            <tr onclick="showLogDetails(${JSON.stringify(log).replace(/"/g, '&quot;')})">
                <td>${new Date(log.created_at).toLocaleString('ar-EG')}</td>
                <td>${log.order_number ? `#${log.order_number}` : '-'}</td>
                <td>${log.recipient_phone}</td>
                <td>
                    <div class="message-preview">${log.message_body.substring(0, 50)}${log.message_body.length > 50 ? '...' : ''}</div>
                </td>
                <td>
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </td>
                <td>${log.customer_name || '-'}</td>
                <td>
                    <button class="btn-icon" onclick="event.stopPropagation(); showLogDetails(${JSON.stringify(log).replace(/"/g, '&quot;')})" title="عرض التفاصيل">
                        👁️
                    </button>
                    ${log.status !== 'sent' ? `
                        <button class="btn-icon" onclick="event.stopPropagation(); resendMessage(${log.id})" title="إعادة إرسال">
                            🔄
                        </button>
                    ` : ''}
                </td>
            </tr>
        `;
    }).join('');
}

// تحديث أرقام الصفحات
function updatePagination(pagination) {
    totalPages = pagination.totalPages;
    const paginationEl = document.getElementById('pagination');
    if (!paginationEl) return;

    let html = '';
    
    // زر الصفحة السابقة
    html += `<button class="page-btn" onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>‹</button>`;
    
    // أرقام الصفحات
    for (let i = 1; i <= totalPages; i++) {
        if (
            i === 1 ||
            i === totalPages ||
            (i >= currentPage - 2 && i <= currentPage + 2)
        ) {
            html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
        } else if (
            i === currentPage - 3 ||
            i === currentPage + 3
        ) {
            html += `<span class="page-dots">...</span>`;
        }
    }
    
    // زر الصفحة التالية
    html += `<button class="page-btn" onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>›</button>`;
    
    paginationEl.innerHTML = html;
}

// الذهاب لصفحة معينة
function goToPage(page) {
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    loadLogs();
}

// تطبيق التصفية
function applyFilters() {
    currentPage = 1;
    loadLogs();
}

// إعادة تعيين التصفية
function resetFilters() {
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterPhone').value = '';
    document.getElementById('filterOrder').value = '';
    document.getElementById('filterStartDate').value = '';
    document.getElementById('filterEndDate').value = '';
    applyFilters();
}

// ==================== تفاصيل الرسالة ====================

// إظهار تفاصيل الرسالة
function showLogDetails(log) {
    currentLog = log;
    
    document.getElementById('detailOrderNumber').textContent = log.order_number ? `#${log.order_number}` : '-';
    document.getElementById('detailPhone').textContent = log.recipient_phone;
    document.getElementById('detailDate').textContent = new Date(log.created_at).toLocaleString('ar-EG');
    
    const statusText = {
        'sent': 'تم الإرسال',
        'failed': 'فشل الإرسال',
        'skipped': 'تم التجاهل'
    }[log.status] || log.status;
    
    document.getElementById('detailStatus').textContent = statusText;
    document.getElementById('detailMessage').textContent = log.message_body;
    
    // عرض رسالة الخطأ إذا وجدت
    const errorDetail = document.getElementById('errorDetail');
    if (log.error_message) {
        errorDetail.style.display = 'block';
        document.getElementById('detailError').textContent = log.error_message;
    } else {
        errorDetail.style.display = 'none';
    }
    
    // عرض استجابة الخادم إذا وجدت
    const responseDetail = document.getElementById('responseDetail');
    if (log.provider_response) {
        responseDetail.style.display = 'block';
        try {
            const response = JSON.parse(log.provider_response);
            document.getElementById('detailResponse').textContent = JSON.stringify(response, null, 2);
        } catch {
            document.getElementById('detailResponse').textContent = log.provider_response;
        }
    } else {
        responseDetail.style.display = 'none';
    }
    
    // إظهار/إخفاء زر إعادة الإرسال
    const resendBtn = document.getElementById('resendMessage');
    if (resendBtn) {
        resendBtn.style.display = log.status !== 'sent' ? 'inline-block' : 'none';
    }
    
    openModal('logDetailModal');
}

// إعادة إرسال رسالة
async function resendMessage() {
    if (!currentLog) return;

    try {
        showLoading();

        const response = await fetch(`/api/admin/whatsapp/resend/${currentLog.id}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (response.ok) {
            showSuccess('تم إعادة إرسال الرسالة');
            closeModal('logDetailModal');
            loadLogs();
            loadStats();
        } else {
            const error = await response.json();
            showError(error.error || 'حدث خطأ في إعادة الإرسال');
        }

        hideLoading();
    } catch (error) {
        hideLoading();
        showError('حدث خطأ في إعادة الإرسال');
    }
}

// ==================== إدارة السجلات ====================

// إظهار نافذة تنظيف السجلات
function showCleanupModal() {
    document.getElementById('cleanupDays').value = '30';
    openModal('cleanupModal');
}

// تنظيف السجلات القديمة
async function cleanupOldLogs() {
    const days = document.getElementById('cleanupDays').value;

    if (!confirm(`هل أنت متأكد من حذف السجلات الأقدم من ${days} يوم؟`)) {
        return;
    }

    try {
        showLoading();

        const response = await fetch(`/api/admin/whatsapp/cleanup?days=${days}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        const result = await response.json();

        if (response.ok) {
            showSuccess(result.message);
            closeModal('cleanupModal');
            loadLogs();
            loadStats();
        } else {
            showError(result.error || 'حدث خطأ في تنظيف السجلات');
        }

        hideLoading();
    } catch (error) {
        hideLoading();
        showError('حدث خطأ في تنظيف السجلات');
    }
}

// تصدير السجلات
function exportLogs() {
    const status = document.getElementById('filterStatus').value;
    const phone = document.getElementById('filterPhone').value;
    const orderId = document.getElementById('filterOrder').value;
    const startDate = document.getElementById('filterStartDate').value;
    const endDate = document.getElementById('filterEndDate').value;

    const params = new URLSearchParams({
        status: status || '',
        phone: phone || '',
        orderId: orderId || '',
        startDate: startDate || '',
        endDate: endDate || ''
    });

    window.location.href = `/api/admin/whatsapp/export?${params}&token=${localStorage.getItem('token')}`;
}

// ==================== التحقق من صحة الرقم ====================

// التحقق من صحة رقم الهاتف
async function verifyPhone() {
    const phone = prompt('أدخل رقم الهاتف للتحقق (بالصيغة الدولية):');
    if (!phone) return;

    try {
        showLoading();

        const response = await fetch('/api/admin/whatsapp/verify-phone', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ phone })
        });

        const result = await response.json();

        if (result.valid) {
            showSuccess(`✅ الرقم صالح للواتساب: ${result.phone}`);
        } else {
            showError(`❌ الرقم غير صالح للواتساب: ${result.phone}`);
        }

        hideLoading();
    } catch (error) {
        hideLoading();
        showError('حدث خطأ في التحقق من الرقم');
    }
}

// ==================== أدوات مساعدة ====================

// فتح نافذة منبثقة
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

// إغلاق نافذة منبثقة
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

// إظهار مؤشر تحميل
function showLoading() {
    const loader = document.getElementById('globalLoader');
    if (loader) {
        loader.style.display = 'flex';
    }
}

// إخفاء مؤشر تحميل
function hideLoading() {
    const loader = document.getElementById('globalLoader');
    if (loader) {
        loader.style.display = 'none';
    }
}

// إظهار رسالة نجاح
function showSuccess(message) {
    const toast = document.createElement('div');
    toast.className = 'toast success';
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// إظهار رسالة خطأ
function showError(message) {
    const toast = document.createElement('div');
    toast.className = 'toast error';
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// إظهار رسالة تحذير
function showWarning(message) {
    const toast = document.createElement('div');
    toast.className = 'toast warning';
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// تحديث تلقائي كل 30 ثانية
let autoRefreshInterval = setInterval(() => {
    if (document.visibilityState === 'visible') {
        loadStats();
        loadLogs();
    }
}, 30000);

// إيقاف التحديث التلقائي عند مغادرة الصفحة
window.addEventListener('beforeunload', function() {
    clearInterval(autoRefreshInterval);
});