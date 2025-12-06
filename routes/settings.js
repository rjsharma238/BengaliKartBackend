const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET current settings
router.get('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const settings = {
      storeName: process.env.STORE_NAME || 'BengaliKart',
      currency: process.env.CURRENCY || 'INR',
      taxRate: parseFloat(process.env.TAX_RATE) || 18,
      shippingCost: parseFloat(process.env.SHIPPING_COST) || 50,
      freeShippingThreshold: parseFloat(process.env.FREE_SHIPPING_THRESHOLD) || 999,
      adminEmail: process.env.ADMIN_EMAIL || 'admin@bengalikart.com',
      supportEmail: process.env.SUPPORT_EMAIL || 'support@bengalikart.com',
      smtpHost: process.env.EMAIL_SMTP_HOST || '',
      smtpPort: parseInt(process.env.EMAIL_SMTP_PORT) || 587,
      smtpUser: process.env.EMAIL_SMTP_USER || '',
      smsSid: process.env.SMS_TWILIO_SID || '',
      smsToken: process.env.SMS_TWILIO_TOKEN || '',
      smsPhone: process.env.SMS_TWILIO_PHONE || '',
      razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
      cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
      mongoUri: process.env.MONGO_URI ? 'configured' : 'not configured'
    };

    res.status(200).json({
      message: 'Settings fetched successfully',
      data: settings
    });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching settings', error: err.message });
  }
});

// PUT update settings (would require saving to database in production)
router.put('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    // In a real application, you would save these to a database
    // For now, we'll just return success
    const updatedSettings = req.body;

    res.status(200).json({
      message: 'Settings updated successfully',
      data: updatedSettings
    });
  } catch (err) {
    res.status(500).json({ message: 'Error updating settings', error: err.message });
  }
});

module.exports = router;