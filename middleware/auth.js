const jwt = require('jsonwebtoken');
const User = require('../models/user');

const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

        if (!token) {
            return res.status(401).json({ message: 'Access token required' });
        }

        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Find user and check if token matches
        const user = await User.findById(decoded.userId);
        if (!user || user.authToken !== token) {
            return res.status(401).json({ message: 'Invalid or expired token' });
        }

        // Normalize role to lowercase to avoid enum/authorization mismatches
        try {
            if (user.role) {
                user.role = String(user.role).toLowerCase();
            }
        } catch (_) {}

        req.user = user;
        next();
    } catch (error) {
        console.error('Authentication error:', error);
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ message: 'Token expired' });
        }
        return res.status(403).json({ message: 'Invalid token' });
    }
};

const authorizeRoles = (...roles) => {
    const allowed = roles.map(r => String(r).toLowerCase());
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ message: 'Authentication required' });
        }

        const currentRole = String(req.user.role || '').toLowerCase();
        if (!allowed.includes(currentRole)) {
            return res.status(403).json({ message: 'Insufficient permissions' });
        }

        next();
    };
};

module.exports = {
    authenticateToken,
    authorizeRoles
};