const express = require('express');
const router = express.Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');
router.use(auth);

// Helper function to create tracking entry
async function addTracking(orderId, stage, status, location, description, estimatedDelivery) {
  try {
    await db.query(
      'INSERT INTO order_tracking (order_id, stage, status, location, description, estimated_delivery) VALUES (?, ?, ?, ?, ?, ?)',
      [orderId, stage, status, location, description, estimatedDelivery]
    );
  } catch (err) {
    console.error('Tracking error:', err);
  }
}

// PLACE ORDER (Checkout)
router.post('/', async (req, res) => {
  const { shipping_address, notes } = req.body;
  if (!shipping_address) return res.status(400).json({ success: false, error: 'Shipping address is required.' });
  try {
    const [cartItems] = await db.query(
      `SELECT c.quantity, p.id as product_id, p.price, p.stock, p.name FROM cart c JOIN products p ON c.product_id = p.id WHERE c.user_id = ?`,
      [req.user.id]
    );
    if (!cartItems.length) return res.status(400).json({ success: false, error: 'Cart is empty.' });
    for (const item of cartItems) {
      if (item.stock < item.quantity) return res.status(400).json({ success: false, error: `Insufficient stock for ${item.name}.` });
    }
    const total = cartItems.reduce((sum, i) => sum + (i.price * i.quantity), 0);
    const [order] = await db.query(
      'INSERT INTO orders (user_id, total_amount, status, payment_status, payment_method, shipping_address, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, total.toFixed(2), 'confirmed', 'paid', 'dummy_payment', shipping_address, notes || null]
    );
    
    // Add initial tracking entries
    const estDelivery = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000); // 5 days from now
    const estDeliveryStr = estDelivery.toISOString().split('T')[0];
    
    await addTracking(order.insertId, 'order_placed', 'confirmed', 'Warehouse', 'Your order has been placed successfully. Payment confirmed.', estDeliveryStr);
    
    for (const item of cartItems) {
      await db.query('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)', [order.insertId, item.product_id, item.quantity, item.price]);
      await db.query('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.product_id]);
    }
    await db.query('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    res.status(201).json({ success: true, message: 'Order placed successfully!', order_id: order.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to place order.' });
  }
});

// GET MY ORDERS
router.get('/my', async (req, res) => {
  try {
    const [orders] = await db.query('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    for (const order of orders) {
      const [items] = await db.query(
        'SELECT oi.*, p.name, p.image_emoji FROM order_items oi JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?',
        [order.id]
      );
      order.items = items;
    }
    res.json({ success: true, data: orders });
  } catch { res.status(500).json({ success: false, error: 'Failed to fetch orders.' }); }
});

// GET ORDER TRACKING HISTORY
router.get('/:id/tracking', async (req, res) => {
  try {
    const [tracking] = await db.query(
      'SELECT * FROM order_tracking WHERE order_id = ? ORDER BY created_at ASC',
      [req.params.id]
    );
    res.json({ success: true, data: tracking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to fetch tracking.' });
  }
});

// ADMIN: GET ALL ORDERS
router.get('/admin/all', admin, async (req, res) => {
  try {
    const [orders] = await db.query(
      'SELECT o.*, u.name as user_name, u.email FROM orders o JOIN users u ON o.user_id = u.id ORDER BY o.created_at DESC'
    );
    res.json({ success: true, data: orders });
  } catch { res.status(500).json({ success: false, error: 'Failed.' }); }
});

// ADMIN: UPDATE ORDER STATUS AND ADD TRACKING
router.patch('/:id/status', admin, async (req, res) => {
  const { stage, status, location, description, estimated_delivery } = req.body;
  try {
    const newStage = stage || 'in_transit';
    const newStatus = status || 'shipped';
    
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [newStatus, req.params.id]);
    
    // Add tracking entry
    const desc = description || getStageDescription(newStage);
    await addTracking(req.params.id, newStage, newStatus, location, desc, estimated_delivery);
    
    res.json({ success: true, message: 'Order status updated.' });
  } catch { res.status(500).json({ success: false, error: 'Failed.' }); }
});

// ADMIN: ADD TRACKING UPDATE (with location and delivery info)
router.post('/:id/tracking', admin, async (req, res) => {
  const { stage, location, description, estimated_delivery } = req.body;
  if (!stage || !location) {
    return res.status(400).json({ success: false, error: 'Stage and location are required.' });
  }
  
  try {
    const statusMap = {
      'order_placed': 'pending',
      'packed': 'confirmed',
      'in_transit': 'shipped',
      'out_for_delivery': 'shipped',
      'delivered': 'delivered'
    };
    
    const newStatus = statusMap[stage] || 'shipped';
    
    // Update order status
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [newStatus, req.params.id]);
    
    // Add tracking entry
    const desc = description || getStageDescription(stage);
    await addTracking(req.params.id, stage, newStatus, location, desc, estimated_delivery);
    
    res.json({ success: true, message: 'Tracking updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, error: 'Failed to update tracking.' });
  }
});

// Stage description helper
function getStageDescription(stage) {
  const descriptions = {
    'order_placed': 'Your order has been placed successfully and is being prepared.',
    'packed': 'Your order has been packed and is ready for shipment.',
    'in_transit': 'Your order is on its way to you.',
    'out_for_delivery': 'Your order is out for delivery today. Expected delivery by end of day.',
    'delivered': 'Your order has been delivered. Thank you for shopping with us!'
  };
  return descriptions[stage] || 'Order status updated.';
}

// ADMIN: GET DASHBOARD STATS
router.get('/admin/stats', admin, async (req, res) => {
  try {
    const [[stats]] = await db.query(`
      SELECT COUNT(*) as total_orders, SUM(total_amount) as total_revenue,
      SUM(status='pending') as pending, SUM(status='confirmed') as confirmed,
      SUM(status='shipped') as shipped, SUM(status='delivered') as delivered
      FROM orders`);
    const [[products]] = await db.query('SELECT COUNT(*) as total_products, SUM(stock) as total_stock FROM products');
    const [[users]] = await db.query('SELECT COUNT(*) as total_users FROM users WHERE role = "user"');
    res.json({ success: true, data: { ...stats, ...products, ...users } });
  } catch { res.status(500).json({ success: false, error: 'Failed.' }); }
});

module.exports = router;
