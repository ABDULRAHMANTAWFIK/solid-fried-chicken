const db = require('../config/database');

/**
 * توليد رقم طلب فريد
 * @returns {Promise<string>} - رقم الطلب
 */
async function generateOrderNumber() {
    const prefix = 'SFC'; // Solid Fried Chicken
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    
    let isUnique = false;
    let orderNumber = '';
    let attempts = 0;
    
    while (!isUnique && attempts < 10) {
        // توليد رقم عشوائي 4 أرقام
        const random = Math.floor(Math.random() * 9000 + 1000).toString();
        
        orderNumber = `${prefix}${year}${month}${day}${random}`;
        
        // التحقق من عدم تكرار الرقم
        const existing = await db.get(
            'SELECT id FROM orders WHERE order_number = ?',
            [orderNumber]
        );
        
        if (!existing) {
            isUnique = true;
        }
        
        attempts++;
    }
    
    if (!isUnique) {
        // إذا فشلت المحاولات، استخدم timestamp
        orderNumber = `${prefix}${Date.now()}`;
    }
    
    return orderNumber;
}

module.exports = generateOrderNumber;