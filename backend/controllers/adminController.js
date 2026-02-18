// controllers/adminController.js
const db = require('../config/database');
const { sendMessage } = require('../services/whatsappService');
const { getOrderNumber } = require('../utils/generateOrderNumber');

exports.updateOrderStatus = async (req, res) => {
  const { orderId } = req.params;
  const { newStatus } = req.body; // one of allowed statuses
  const adminId = req.user.id; // from auth middleware

  const allowedStatuses = [
    'CREATED', 'CONFIRMED', 'ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'
  ];
  if (!allowedStatuses.includes(newStatus)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  try {
    // Get current order and user details
    const order = await db.get(
      `SELECT o.*, u.phone, u.full_name FROM orders o
       JOIN users u ON o.user_id = u.id
       WHERE o.id = ?`,
      [orderId]
    );
    if (!order) return res.status(404).json({ error: 'Order not found' });

    // Update order status
    await db.run('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStatus, orderId]);

    // Insert history record
    await db.run(
      'INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, ?, ?)',
      [orderId, newStatus, adminId]
    );

    // Send WhatsApp notification to customer (Arabic label)
    const statusLabels = {
      CREATED: 'تم إنشاء الطلب',
      CONFIRMED: 'تم التأكيد',
      ASSIGNED: 'مع عامل التوصيل',
      OUT_FOR_DELIVERY: 'في الطريق',
      DELIVERED: 'تم التنفيذ/تم التسليم',
      CANCELLED: 'ملغي'
    };
    const message = `تم تحديث حالة طلبك رقم #${order.order_number} إلى: ${statusLabels[newStatus]}`;
    const whatsappResult = await sendMessage(order.phone, message, orderId);

    res.json({
      success: true,
      order: { ...order, status: newStatus },
      whatsapp: whatsappResult
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};