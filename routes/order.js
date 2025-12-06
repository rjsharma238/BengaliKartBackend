const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const PDFDocument = require('pdfkit');
const Order = require('../models/order');
const User = require('../models/user');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { sendEmail } = require('../services/email');
const { sendSMS } = require('../services/sms');

// --- Customer Routes ---

// POST: Create a new order (only after successful payment)
router.post('/', authenticateToken, async (req, res) => {
    try {
        const { items, totalAmount, shippingAddress, paymentDetails } = req.body || {};

        // Basic validations
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ message: 'No items provided for order' });
        }
        if (!(shippingAddress && typeof shippingAddress === 'object')) {
            return res.status(400).json({ message: 'Shipping address is required' });
        }
        if (typeof totalAmount !== 'number' || totalAmount <= 0) {
            return res.status(400).json({ message: 'Invalid total amount' });
        }

        // Enforce: if method is Razorpay, verify it's actually paid and signature is valid
        const method = String(paymentDetails?.method || '').toLowerCase();
        if (method === 'razorpay') {
            const status = String(paymentDetails?.status || '').toLowerCase();
            const paymentId = paymentDetails?.paymentId;
            const orderId = paymentDetails?.orderId;
            const signature = paymentDetails?.signature;

            if (status !== 'paid') {
                return res.status(400).json({ message: 'Payment not successful. Order not created.' });
            }
            if (!paymentId || !orderId || !signature) {
                return res.status(400).json({ message: 'Missing Razorpay payment verification fields' });
            }
            const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
            if (!keySecret) {
                return res.status(500).json({ message: 'Payment gateway not configured' });
            }

            // Verify signature: HMAC_SHA256(orderId|paymentId, key_secret)
            const expected = crypto
                .createHmac('sha256', keySecret)
                .update(`${orderId}|${paymentId}`)
                .digest('hex');

            if (expected !== signature) {
                return res.status(400).json({ message: 'Payment verification failed (signature mismatch)' });
            }
        } else if (method === 'cod') {
            // Allow COD with pending status
            if (String(paymentDetails?.status || '').toLowerCase() !== 'pending') {
                return res.status(400).json({ message: 'COD orders must have Pending payment status' });
            }
        } else if (method) {
            // Other methods could be added here; for now ensure non-empty methods are validated
            if (String(paymentDetails?.status || '').toLowerCase() !== 'paid') {
                return res.status(400).json({ message: 'Payment not successful. Order not created.' });
            }
        }

        const newOrder = new Order({
            user: req.user._id,
            items,
            totalAmount,
            shippingAddress,
            paymentDetails,
        });
        await newOrder.save();

        // Send order confirmation to user (email + SMS) with trackingId
        try {
            const user = await User.findById(req.user._id).select('name emailId phone');
            const subject = `Order Confirmed - ${newOrder.trackingId}`;
            const text = `Hi ${user?.name || ''}, your order ${newOrder.trackingId} has been placed. Total: ₹${newOrder.totalAmount}. Track in My Orders.`;
            const html = `<p>Hi ${user?.name || ''},</p><p>Your order <b>${newOrder.trackingId}</b> has been placed successfully.</p><p>Total: <b>₹${newOrder.totalAmount}</b></p><p>You can track your order in My Orders.</p>`;
            if (user?.emailId) {
                await sendEmail(user.emailId, subject, text, html);
            }
            if (user?.phone) {
                await sendSMS(user.phone, `Order ${newOrder.trackingId} confirmed. Total ₹${newOrder.totalAmount}. Thanks for shopping with us!`);
            }
        } catch (e) {
            console.warn('Order notification failed:', e.message);
        }

        res.status(201).json({ message: 'Order created successfully', data: newOrder });
    } catch (err) {
        res.status(400).json({ message: 'Error creating order', error: err.message });
    }
});

// GET: User's own order history
router.get('/my-orders', authenticateToken, async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
        res.status(200).json({ data: orders });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// GET: A single order by ID
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).populate('items.product');
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }
        res.status(200).json({ data: order });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// --- Admin Routes ---

// GET: All orders for admin
router.get('/admin/all', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const orders = await Order.find().populate('user', 'name emailId').sort({ createdAt: -1 });
        res.status(200).json({ data: orders });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// PUT: Update order status (e.g., to 'Shipped')
router.put('/admin/:id/status', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { status } = req.body;
        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ message: 'Order not found' });

        order.orderStatus = status;
        // Optionally add a tracking history entry when status changes
        if (status === 'Shipped' && !order.trackingHistory.some(h => h.status === 'Shipped')) {
            order.trackingHistory.push({ status: 'Shipped', notes: 'Your order has been shipped.' });
        }

        await order.save();
        res.status(200).json({ message: 'Order status updated', data: order });
    } catch (err) {
        res.status(400).json({ message: 'Error updating order status', error: err.message });
    }
});

// POST: Add a tracking history update
router.post('/admin/:id/tracking', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { status, location, notes } = req.body;
        if (!status) return res.status(400).json({ message: 'Tracking status is required.' });

        const order = await Order.findById(req.params.id);
        if (!order) return res.status(404).json({ message: 'Order not found' });

        order.trackingHistory.push({ status, location, notes });
        await order.save();
        res.status(200).json({ message: 'Tracking history updated', data: order });
    } catch (err) {
        res.status(400).json({ message: 'Error updating tracking history', error: err.message });
    }
});

/**
 * GET: Download invoice PDF for an order (owned by the user)
 */
router.get('/:id/invoice', authenticateToken, async (req, res) => {
    try {
        const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        const doc = new PDFDocument({ margin: 50 });

        const filename = `invoice-${order.trackingId || order._id}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

        doc.pipe(res);

        // Header
        doc
            .fontSize(22)
            .text('BengaliKart', { align: 'left' })
            .moveDown(0.3);
        doc
            .fontSize(10)
            .fillColor('#666666')
            .text('www.bengalikart.com')
            .text('Email: support@bengalikart.com')
            .moveDown(1);
        doc
            .fillColor('#000000')
            .fontSize(16)
            .text('Tax Invoice', { align: 'right' })
            .moveDown(0.5);

        // Invoice meta
        doc
            .fontSize(12)
            .text(`Invoice #: ${order.trackingId || order._id}`)
            .text(`Invoice Date: ${new Date(order.createdAt).toLocaleDateString('en-IN')}`)
            .moveDown(0.5);

        // Billing / Shipping
        const addr = order.shippingAddress || {};
        doc
            .fontSize(12)
            .text('Bill To:', { continued: true })
            .font('Helvetica-Bold')
            .text(`  ${addr.fullName || ''}`)
            .font('Helvetica')
            .moveDown(0.2)
            .text(`${addr.addressLine1 || ''}`)
            .text(`${addr.addressLine2 || ''}`)
            .text(`${addr.city || ''}, ${addr.state || ''} ${addr.pincode || ''}`)
            .text(`Phone: ${addr.phone || ''}`)
            .moveDown(1);

        // Table header
        doc
            .font('Helvetica-Bold')
            .text('Item', 50, doc.y, { continued: true })
            .text('Qty', 320, doc.y, { width: 50, align: 'right', continued: true })
            .text('Price', 380, doc.y, { width: 80, align: 'right', continued: true })
            .text('Total', 470, doc.y, { width: 80, align: 'right' })
            .moveDown(0.2);
        doc
            .moveTo(50, doc.y)
            .lineTo(560, doc.y)
            .strokeColor('#cccccc')
            .stroke()
            .moveDown(0.5);

        // Items
        doc.font('Helvetica');
        (order.items || []).forEach((it) => {
            const lineTotal = Number(it.price || 0) * Number(it.quantity || 0);
            doc
                .text(String(it.name || ''), 50, doc.y, { continued: true })
                .text(String(it.quantity || 0), 320, doc.y, { width: 50, align: 'right', continued: true })
                .text(`₹${Number(it.price || 0).toFixed(2)}`, 380, doc.y, { width: 80, align: 'right', continued: true })
                .text(`₹${lineTotal.toFixed(2)}`, 470, doc.y, { width: 80, align: 'right' })
                .moveDown(0.2);
        });

        // Divider
        doc
            .moveDown(0.5)
            .moveTo(50, doc.y)
            .lineTo(560, doc.y)
            .strokeColor('#cccccc')
            .stroke()
            .moveDown(0.5);

        // Totals (simple - using totalAmount as grand total)
        const grandTotal = Number(order.totalAmount || 0);
        doc
            .font('Helvetica-Bold')
            .text('Grand Total:', 380, doc.y, { width: 80, align: 'right', continued: true })
            .text(`₹${grandTotal.toFixed(2)}`, 470, doc.y, { width: 80, align: 'right' })
            .moveDown(1);

        // Payment summary
        const pd = order.paymentDetails || {};
        doc
            .font('Helvetica')
            .text(`Payment Method: ${pd.method || 'N/A'}`)
            .text(`Payment Status: ${pd.status || 'N/A'}`)
            .moveDown(1);

        doc
            .fontSize(10)
            .fillColor('#666666')
            .text('This is a computer-generated invoice and does not require a signature.', { align: 'center' });

        doc.end();
    } catch (err) {
        console.error('Invoice generation failed:', err.message);
        return res.status(500).json({ message: 'Failed to generate invoice' });
    }
});

module.exports = router;