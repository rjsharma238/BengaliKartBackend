const express = require('express');
const router = express.Router();
const User = require('../models/user');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET all users (Admin only)
router.get('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
   try {
       // Explicitly disable caching so admin list is never stale
       res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
       res.set('Pragma', 'no-cache');
       res.set('Expires', '0');
       res.set('Surrogate-Control', 'no-store');

       // Find all users, excluding their passwords from the result
       const users = await User.find().select('-password').sort({ createdAt: -1 });
       res.status(200).json({ data: users });
   } catch (err) {
       res.status(500).json({ message: 'Server error', error: err.message });
   }
});

// POST a new user (Admin only)
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { name, emailId, phone, password, role } = req.body;
        // Basic validation
        if (!name || !emailId || !password) {
            return res.status(400).json({ message: 'Name, email, and password are required.' });
        }
        const newUser = new User({ name, emailId, phone, password, role });
        await newUser.save();
        res.status(201).json({ message: 'User created successfully', data: newUser });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ message: 'A user with this email already exists.' });
        }
        res.status(400).json({ message: 'Error creating user', error: err.message });
    }
});

// PUT update an existing user (Admin only) - supports name, emailId, phone, role, userType, and password updates
router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
   try {
       const { name, emailId, phone, role, userType, password } = (req.body || {});
       const user = await User.findById(req.params.id);
       if (!user) {
           return res.status(404).json({ message: 'User not found' });
       }

       // Update primitives if provided
       if (name !== undefined) user.name = String(name).trim();
       if (emailId !== undefined) user.emailId = String(emailId).trim().toLowerCase();
       if (phone !== undefined) user.phone = String(phone).trim();

       // Validate and update role (follows model enum)
       if (role !== undefined) {
           const r = String(role).toLowerCase();
           if (!['admin', 'user', 'seller'].includes(r)) {
               return res.status(400).json({ message: 'Invalid role specified' });
           }
           user.role = r;
       }

       // Validate and update userType if provided
       if (userType !== undefined) {
           const ut = String(userType).toLowerCase();
           if (!['standard', 'premium', 'guest'].includes(ut)) {
               return res.status(400).json({ message: 'Invalid userType specified' });
           }
           user.userType = ut;
       }

       // Update password if provided and non-empty (hashed by pre-save hook)
       if (password !== undefined && String(password).length > 0) {
           user.password = String(password);
       }

       await user.save();
       const sanitized = user.toObject();
       delete sanitized.password;

       res.status(200).json({ message: 'User updated successfully', data: sanitized });
   } catch (err) {
       // Handle duplicate email errors gracefully
       if (err && err.code === 11000) {
           return res.status(400).json({ message: 'A user with this email already exists.' });
       }
       res.status(400).json({ message: 'Error updating user', error: err.message });
   }
});

// DELETE a user (Admin only)
router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const deletedUser = await User.findByIdAndDelete(req.params.id);
        if (!deletedUser) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.status(200).json({ message: 'User deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting user', error: err.message });
    }
});

// PATCH to toggle block status
router.patch('/:id/toggle-block', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        user.isBlocked = !user.isBlocked;
        await user.save();
        res.status(200).json({ message: `User ${user.isBlocked ? 'blocked' : 'unblocked'}`, data: user });
    } catch (err) {
        res.status(500).json({ message: 'Error updating user status', error: err.message });
    }
});

// PATCH to change user role (admin|user|seller)
router.patch('/:id/change-role', authenticateToken, authorizeRoles('admin'), async (req, res) => {
   try {
       const { role } = (req.body || {});
       const r = (role || '').toString().toLowerCase();
       if (!['admin', 'user', 'seller'].includes(r)) {
           return res.status(400).json({ message: 'Invalid role specified' });
       }

       const user = await User.findById(req.params.id);
       if (!user) {
           return res.status(404).json({ message: 'User not found' });
       }

       user.role = r;
       await user.save();

       const sanitized = user.toObject();
       delete sanitized.password;

       res.status(200).json({ message: 'User role updated', data: sanitized });
   } catch (err) {
       res.status(500).json({ message: 'Error updating user role', error: err.message });
   }
});

module.exports = router;