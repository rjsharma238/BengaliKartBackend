const express = require('express');
const router = express.Router();
const User = require('../models/user');
const OTP = require('../models/otp');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { authenticateToken } = require('../middleware/auth');
const { sendEmail } = require('../services/email');
const { sendSMS } = require('../services/sms');


 // Centralize role and userType definitions
const ALLOWED_ROLES = ['admin', 'user', 'seller'];
const ALLOWED_USER_TYPES = ['standard', 'premium', 'guest'];

/**
 * Generate a secure 6-digit OTP
 */
const genCode = () => String(Math.floor(100000 + Math.random() * 900000));

// Send OTP to email and phone
// Body: { emailId, phone }
/** OTP endpoints removed (deferring to next phase) */

// Verify OTP
// Body: { sessionId, emailCode?, phoneCode? }
/** OTP endpoints removed (deferring to next phase) */

// Register new user
router.post('/register', async (req, res) => {
    console.log("Incoming registration request:", req.body); // Debug log

    try {
        const { name, emailId, password, phone, role, userType } = (req.body || {});
        // Normalize inputs
        const emailNorm = (emailId ?? '').toString().trim().toLowerCase();
        const phoneNorm = (phone ?? '').toString().trim();

        // Basic validation
        if (!name || !emailNorm || !password || !phoneNorm) {
            return res.status(400).json({ message: 'Name, email, phone, and password are required' });
        }

        // Normalize and coerce role/userType
        const roleNorm = (role ?? 'user').toString().trim().toLowerCase();
        const userTypeNorm = (userType ?? 'standard').toString().trim().toLowerCase();

        const finalRole = ALLOWED_ROLES.includes(roleNorm) ? roleNorm : 'user';
        const finalUserType = ALLOWED_USER_TYPES.includes(userTypeNorm) ? userTypeNorm : 'standard';

        if (!ALLOWED_ROLES.includes(roleNorm)) {
            console.warn(`role "${role}" is invalid. Coerced to "user". Allowed: ${ALLOWED_ROLES.join(', ')}`);
        }
        if (!ALLOWED_USER_TYPES.includes(userTypeNorm)) {
            console.warn(`userType "${userType}" is invalid. Coerced to "standard". Allowed: ${ALLOWED_USER_TYPES.join(', ')}`);
        }

        // Check if user exists
        const existingUser = await User.findOne({ emailId: emailNorm });
        if (existingUser) {
            return res.status(400).json({ message: 'Email already exists', emailId: emailNorm });
        }

        // Create new user (password hashing handled by model pre-save hook)
        const user = new User({
            name: name.trim(),
            emailId: emailNorm,
            phone: phoneNorm,
            password,
            role: finalRole,
            userType: finalUserType
        });

        await user.save();

        // Remove password from response
        const userResponse = user.toObject();
        delete userResponse.password;

        res.status(201).json({ message: 'User registered successfully', user: userResponse });
    } catch (err) {
        console.error('Error registering user:', err);
        if (err.code === 11000) {
            // Duplicate key error from Mongo, include which key if available
            const dupField = err?.keyValue ? Object.keys(err.keyValue)[0] : 'emailId';
            const dupValue = err?.keyValue ? err.keyValue[dupField] : emailNorm;
            return res.status(400).json({ message: 'Email already exists', field: dupField, value: dupValue });
        }
        if (err.name === 'ValidationError') {
            const messages = Object.values(err.errors || {}).map(e => e.message);
            return res.status(400).json({ message: messages[0] || 'Validation failed', details: messages });
        }
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Login user
router.post('/login', async (req, res) => {
    console.log("Incoming login request:", req.body); // Debug log

    try {
        const { emailId, password } = (req.body || {});

        if (!emailId || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        // Find user by email
        const user = await User.findOne({ emailId: emailId.toLowerCase() });
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Check password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Generate JWT token
        const token = jwt.sign(
            { userId: user._id, emailId: user.emailId, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        // Normalize legacy role/userType values to lowercase to satisfy enum
        try {
            const roleLower = String(user.role || '').toLowerCase();
            const typeLower = String(user.userType || '').toLowerCase();
            if (roleLower && user.role !== roleLower) user.role = roleLower;
            if (typeLower && user.userType !== typeLower) user.userType = typeLower;
        } catch (_) { }

        // Update authToken in the database. Using findByIdAndUpdate is more direct
        // for a single field update and avoids running other save hooks.
        if (user.authToken !== token) {
            await User.findByIdAndUpdate(user._id, { $set: { authToken: token } });
        }

        // Remove password from response
        const userResponse = user.toObject();
        delete userResponse.password;

        res.status(200).json({
            message: 'Login successful',
            token,
            user: userResponse
        });
    } catch (err) {
        console.error('Error logging in user:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const user = req.user.toObject();
        delete user.password;
        res.status(200).json({ user });
    } catch (err) {
        console.error('Error fetching current user:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Logout user (invalidate current token)
router.post('/logout', authenticateToken, async (req, res) => {
    try {
        await User.findByIdAndUpdate(req.user._id, { $set: { authToken: null } });
        res.status(200).json({ message: 'Logged out successfully' });
    } catch (err) {
        console.error('Error logging out user:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// GET /api/users/profile - current user profile (alias of /me)
router.get('/profile', authenticateToken, async (req, res) => {
    try {
        const user = req.user.toObject();
        delete user.password;
        res.status(200).json({ user });
    } catch (err) {
        console.error('Error fetching profile:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// PUT /api/users/profile - update profile fields
router.put('/profile', authenticateToken, async (req, res) => {
    try {
        const { name, phone, avatar, addresses } = (req.body || {});

        if (name !== undefined) req.user.name = String(name).trim();
        if (phone !== undefined) req.user.phone = String(phone).trim();
        if (avatar !== undefined) req.user.avatar = avatar || null;

        // Replace full addresses array if provided
        if (Array.isArray(addresses)) {
            // Basic normalization to avoid injection of unexpected fields
            req.user.addresses = addresses.map((a = {}) => ({
                label: a.label ?? '',
                fullName: a.fullName ?? '',
                addressLine1: a.addressLine1 ?? '',
                addressLine2: a.addressLine2 ?? '',
                city: a.city ?? '',
                state: a.state ?? '',
                pincode: a.pincode ?? '',
                phone: a.phone ?? '',
                isDefault: !!a.isDefault
            }));
            // Ensure only one default
            const hasDefault = req.user.addresses.some(a => a.isDefault);
            if (!hasDefault && req.user.addresses.length > 0) {
                req.user.addresses[0].isDefault = true;
            }
        }

        await req.user.save({ validateBeforeSave: false });
        const user = req.user.toObject();
        delete user.password;
        res.status(200).json({ message: 'Profile updated successfully', user });
    } catch (err) {
        console.error('Error updating profile:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Forgot password - generate reset token (In production, send via email)
router.post('/forgot-password', async (req, res) => {
    try {
        const { emailId } = (req.body || {});
        if (!emailId) {
            return res.status(400).json({ message: 'Email is required' });
        }

        const user = await User.findOne({ emailId: emailId.toLowerCase() });
        if (!user) {
            // Do not reveal whether the email exists
            return res.status(200).json({ message: 'If an account with that email exists, a reset link has been sent' });
        }

        const resetToken = crypto.randomBytes(32).toString('hex');
        user.passwordResetToken = resetToken;
        user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        await user.save();

        // In production: send email with link `${CLIENT_URL}/auth/reset/${resetToken}`
        res.status(200).json({
            message: 'If an account with that email exists, a reset link has been sent',
            // For development only:
            resetToken
        });
    } catch (err) {
        console.error('Error generating password reset token:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// Reset password (simple flow)
router.post('/reset-password', async (req, res) => {
    try {
        const { token, password } = (req.body || {});
        if (!token || !password) {
            return res.status(400).json({ message: 'Token and new password are required' });
        }

        const user = await User.findOne({
            passwordResetToken: token,
            passwordResetExpires: { $gt: new Date() }
        });

        if (!user) {
            return res.status(400).json({ message: 'Invalid or expired reset token' });
        }

        user.password = password; // will be hashed by pre-save hook
        user.passwordResetToken = null;
        user.passwordResetExpires = null;
        user.authToken = null; // force re-login on all devices
        await user.save();

        res.status(200).json({ message: 'Password has been reset successfully. Please log in.' });
    } catch (err) {
        console.error('Error resetting password:', err);
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

module.exports = router;
