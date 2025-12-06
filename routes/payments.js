const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

function getRazorpay() {
  const key_id = (process.env.RAZORPAY_KEY_ID || '').trim();
  const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!key_id || !key_secret) {
    const msg = 'Razorpay keys missing. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env';
    console.error(msg);
    throw new Error(msg);
  }
  return new Razorpay({ key_id, key_secret });
}

/**
 * Create a Razorpay order
 * Body: { amount (in paise), currency = 'INR', receipt? }
 */
router.post('/razorpay/order', authenticateToken, async (req, res) => {
  try {
    const { amount, currency = 'INR', receipt } = req.body || {};

    // Sanitize and validate amount (must be integer paise)
    const amountPaise = Math.round(Number(amount));
    if (!Number.isFinite(amountPaise) || !Number.isInteger(amountPaise) || amountPaise <= 0) {
      return res.status(400).json({
        message: 'amount must be an integer in paise (e.g., ₹750.92 => 75092)',
        received: amount,
        parsed: amountPaise,
      });
    }
    // Razorpay requires payment amount >= 100 paise (₹1.00)
    if (amountPaise < 100) {
      return res.status(400).json({
        message: 'Minimum amount is ₹1.00 (100 paise)',
        parsed: amountPaise,
      });
    }

    const rp = getRazorpay();
    const order = await rp.orders.create({
      amount: amountPaise,
      currency: String(currency || 'INR').toUpperCase(),
      receipt: receipt || `rcpt_${Date.now()}`,
      payment_capture: 1,
    });

    return res.status(200).json({
      message: 'Razorpay order created',
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    // Improve error visibility
    const status = err.statusCode || 500;
    const code = err?.error?.code || err.code;
    const description = err?.error?.description || err.message;
    console.error('Razorpay order create failed:', {
      status,
      code,
      description,
      details: err?.error || undefined,
    });
    return res.status(status).json({
      message: 'Failed to create Razorpay order',
      code,
      description,
    });
  }
});

/**
 * Razorpay Webhook (optional hardening)
 * NOTE: Razorpay requires raw body for signature verification. If you want to verify signature:
 * - Mount this route with express.raw({ type: 'application/json' }) BEFORE global JSON parser OR
 * - Expose this endpoint directly in app.js with raw body parser.
 * For now, we accept JSON body to avoid body parser conflicts.
 */
router.post('/razorpay/webhook', async (req, res) => {
  try {
    // If you configure express.raw for this route, use rawBody = req.body (Buffer) for signature
    const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      console.warn('RAZORPAY_WEBHOOK_SECRET not configured; skipping signature verification.');
      return res.status(200).json({ status: 'ok' });
    }

    // If using JSON body (not raw), signature verification cannot be performed reliably.
    // Keep 200 OK to avoid retries; rely on client-side confirmation flow.
    return res.status(200).json({ status: 'ok' });
  } catch (err) {
    console.error('Razorpay webhook error:', err.message);
    return res.status(500).json({ status: 'error' });
  }
});

module.exports = router;