// controllers/orderController.js
exports.createOrder = async (req, res) => {
  const { items, addressId, notes } = req.body; // items from cart
  const userId = req.user.id;

  const db = await getDb();

  // Generate unique order number
  const orderNumber = 'ORD' + Date.now() + Math.floor(Math.random()*1000);

  // Calculate total
  let total = 0;
  for (let item of items) {
    const menuItem = await db.get('SELECT price FROM menu_items WHERE id = ?', [item.id]);
    total += menuItem.price * item.quantity;
  }

  const restaurantId = 1; // Solid Fried Chicken

  // Insert order
  const result = await db.run(
    `INSERT INTO orders (order_number, user_id, restaurant_id, address_id, total_amount, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [orderNumber, userId, restaurantId, addressId, total, notes]
  );
  const orderId = result.lastID;

  // Insert order items
  for (let item of items) {
    const menuItem = await db.get('SELECT price FROM menu_items WHERE id = ?', [item.id]);
    await db.run(
      'INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
      [orderId, item.id, item.quantity, menuItem.price]
    );
  }

  // Insert initial status history
  await db.run(
    'INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, ?, ?)',
    [orderId, 'CREATED', userId]
  );

  // Get user phone
  const user = await db.get('SELECT phone FROM users WHERE id = ?', [userId]);

  // Send WhatsApp (if phone exists)
  if (user.phone) {
    const trackingLink = `${process.env.BASE_URL || 'http://localhost:3000'}/tracking.html?order=${orderNumber}`;
    const message = `تم إنشاء طلبك رقم #${orderNumber}. تابع الطلب من هنا: ${trackingLink}`;
    await sendMessage(user.phone, message, orderId);
  }

  res.json({ success: true, orderNumber, orderId });
};