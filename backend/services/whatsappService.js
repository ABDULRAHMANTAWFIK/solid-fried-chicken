const axios = require('axios');
const db = require('../config/database');

class WhatsAppService {
    constructor() {
        this.token = process.env.WHATSAPP_TOKEN;
        this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
        this.apiVersion = process.env.WHATSAPP_API_VERSION || 'v18.0';
        this.baseUrl = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;
        this.isConfigured = !!(this.token && this.phoneNumberId);
    }

    /**
     * إرسال رسالة واتساب
     * @param {string} to - رقم المستلم (بالصيغة الدولية)
     * @param {string} message - نص الرسالة
     * @param {number} orderId - رقم الطلب (اختياري)
     * @returns {Promise<Object>} - نتيجة الإرسال
     */
    async sendMessage(to, message, orderId = null) {
        // تنظيف رقم الهاتف
        const cleanedPhone = this.cleanPhoneNumber(to);

        // إذا لم يتم تكوين الواتساب، سجل كـ "skipped"
        if (!this.isConfigured) {
            console.warn('⚠️ WhatsApp not configured - logging as skipped');
            
            await this.logMessage({
                orderId,
                recipientPhone: cleanedPhone,
                messageBody: message,
                status: 'skipped',
                errorMessage: 'WhatsApp not configured'
            });

            return {
                success: false,
                skipped: true,
                clickToWhatsAppLink: this.generateClickToWhatsAppLink(cleanedPhone, message)
            };
        }

        try {
            console.log(`📱 Sending WhatsApp message to ${cleanedPhone}...`);

            const response = await axios.post(
                this.baseUrl,
                {
                    messaging_product: 'whatsapp',
                    recipient_type: 'individual',
                    to: cleanedPhone,
                    type: 'text',
                    text: {
                        preview_url: true,
                        body: message
                    }
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000 // 10 ثواني مهلة
                }
            );

            console.log('✅ WhatsApp message sent successfully');

            // تسجيل النجاح
            await this.logMessage({
                orderId,
                recipientPhone: cleanedPhone,
                messageBody: message,
                status: 'sent',
                providerResponse: JSON.stringify(response.data)
            });

            return {
                success: true,
                messageId: response.data.messages?.[0]?.id,
                response: response.data
            };

        } catch (error) {
            console.error('❌ WhatsApp send error:', error.response?.data || error.message);

            const errorMessage = error.response?.data?.error?.message || error.message;

            // تسجيل الفشل
            await this.logMessage({
                orderId,
                recipientPhone: cleanedPhone,
                messageBody: message,
                status: 'failed',
                errorMessage: errorMessage,
                providerResponse: error.response?.data ? JSON.stringify(error.response.data) : null
            });

            return {
                success: false,
                error: errorMessage,
                clickToWhatsAppLink: this.generateClickToWhatsAppLink(cleanedPhone, message)
            };
        }
    }

    /**
     * إرسال رسالة قالب (للإشعارات الرسمية)
     * @param {string} to - رقم المستلم
     * @param {string} templateName - اسم القالب
     * @param {Array} components - مكونات القالب
     * @param {number} orderId - رقم الطلب
     */
    async sendTemplate(to, templateName, components = [], orderId = null) {
        const cleanedPhone = this.cleanPhoneNumber(to);

        if (!this.isConfigured) {
            return this.sendMessage(to, 'تم إنشاء طلبك بنجاح', orderId);
        }

        try {
            const response = await axios.post(
                this.baseUrl,
                {
                    messaging_product: 'whatsapp',
                    to: cleanedPhone,
                    type: 'template',
                    template: {
                        name: templateName,
                        language: {
                            code: 'ar'
                        },
                        components: components
                    }
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            await this.logMessage({
                orderId,
                recipientPhone: cleanedPhone,
                messageBody: `Template: ${templateName}`,
                status: 'sent',
                providerResponse: JSON.stringify(response.data)
            });

            return { success: true };

        } catch (error) {
            console.error('Template send error:', error.response?.data || error.message);
            
            // Fallback to text message
            return this.sendMessage(to, 'تم تحديث حالة طلبك', orderId);
        }
    }

    /**
     * تنظيف رقم الهاتف (إزالة الرموز غير المرقمة)
     * @param {string} phone - رقم الهاتف
     * @returns {string} - الرقم المنظف
     */
    cleanPhoneNumber(phone) {
        if (!phone) return '';
        
        // إزالة كل ما ليس رقم
        let cleaned = phone.replace(/\D/g, '');
        
        // التأكد من وجود رمز البلد
        if (cleaned.startsWith('0')) {
            cleaned = '20' + cleaned.substring(1); // مصر
        } else if (!cleaned.startsWith('20') && !cleaned.startsWith('+')) {
            cleaned = '20' + cleaned;
        }
        
        return cleaned;
    }

    /**
     * إنشاء رابط واتساب مباشر
     * @param {string} phone - رقم الهاتف
     * @param {string} message - نص الرسالة
     * @returns {string} - رابط الواتساب
     */
    generateClickToWhatsAppLink(phone, message) {
        const cleanedPhone = this.cleanPhoneNumber(phone);
        const encodedMessage = encodeURIComponent(message);
        return `https://wa.me/${cleanedPhone}?text=${encodedMessage}`;
    }

    /**
     * تسجيل الرسالة في قاعدة البيانات
     * @param {Object} logData - بيانات السجل
     */
    async logMessage(logData) {
        try {
            await db.run(
                `INSERT INTO whatsapp_logs 
                 (order_id, recipient_phone, message_body, status, provider_response, error_message)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    logData.orderId,
                    logData.recipientPhone,
                    logData.messageBody,
                    logData.status,
                    logData.providerResponse || null,
                    logData.errorMessage || null
                ]
            );
        } catch (error) {
            console.error('Error logging WhatsApp message:', error);
        }
    }

    /**
     * إرسال إشعار إنشاء الطلب
     * @param {Object} order - بيانات الطلب
     * @param {string} customerPhone - رقم العميل
     */
    async sendOrderCreatedNotification(order, customerPhone) {
        const trackingLink = `${process.env.BASE_URL || 'http://localhost:3000'}/tracking.html?order=${order.order_number}`;
        
        const message = `🥤 سوليد فرايد تشيكن\n\n` +
            `مرحباً! 👋\n` +
            `تم استلام طلبك رقم #${order.order_number} بنجاح ✅\n\n` +
            `🍗 قيمة الطلب: ${order.total_amount} ج.م\n` +
            `📍 يمكنك تتبع طلبك عبر الرابط:\n` +
            `${trackingLink}\n\n` +
            `شكراً لاختيارك لنا ❤️\n` +
            `سوليد فرايد تشيكن - الطعم الأصلي`;

        return this.sendMessage(customerPhone, message, order.id);
    }

    /**
     * إرسال إشعار تحديث حالة الطلب
     * @param {Object} order - بيانات الطلب
     * @param {string} customerPhone - رقم العميل
     * @param {string} newStatus - الحالة الجديدة
     */
    async sendStatusUpdateNotification(order, customerPhone, newStatus) {
        const statusLabels = {
            'CREATED': '📝 تم إنشاء الطلب',
            'CONFIRMED': '✅ تم تأكيد الطلب',
            'ASSIGNED': '🛵 تم تعيين عامل توصيل',
            'OUT_FOR_DELIVERY': '🚚 في الطريق إليك',
            'DELIVERED': '🎉 تم تسليم الطلب',
            'CANCELLED': '❌ تم إلغاء الطلب'
        };

        const statusMessages = {
            'CONFIRMED': 'سيتم تجهيز طلبك فوراً',
            'ASSIGNED': 'عامل التوصيل في طريقه للمطعم',
            'OUT_FOR_DELIVERY': 'استعد لاستلام طلبك اللذيذ',
            'DELIVERED': 'نتمنى أن يكون طلبك قد نال إعجابك',
            'CANCELLED': 'نأسف لإلغاء الطلب، يمكنك التواصل معنا لمعرفة السبب'
        };

        const message = `🥤 سوليد فرايد تشيكن\n\n` +
            `عميلنا العزيز،\n` +
            `${statusLabels[newStatus]}\n\n` +
            `📦 رقم الطلب: #${order.order_number}\n` +
            `${statusMessages[newStatus] || ''}\n\n` +
            `لتتبع طلبك: ${process.env.BASE_URL || 'http://localhost:3000'}/tracking.html?order=${order.order_number}\n\n` +
            `شكراً لثقتك ❤️`;

        return this.sendMessage(customerPhone, message, order.id);
    }

    /**
     * التحقق من صحة رقم الهاتف للواتساب
     * @param {string} phone - رقم الهاتف
     * @returns {Promise<boolean>} - هل الرقم صالح للواتساب
     */
    async verifyPhoneNumber(phone) {
        if (!this.isConfigured) {
            return false;
        }

        try {
            const cleanedPhone = this.cleanPhoneNumber(phone);
            
            const response = await axios.get(
                `https://graph.facebook.com/${this.apiVersion}/${cleanedPhone}`,
                {
                    headers: {
                        'Authorization': `Bearer ${this.token}`
                    }
                }
            );

            return response.data?.valid_number === true;
        } catch (error) {
            console.error('Phone verification error:', error.message);
            return false;
        }
    }
}

module.exports = new WhatsAppService();