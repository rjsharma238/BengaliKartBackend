const express = require('express');
const multer = require('multer');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// Cloudinary is configured globally in app.js via CLOUDINARY_URL or individual keys.

// Storage engine for Cloudinary
const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
        folder: 'bengalikart', // folder in Cloudinary
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        resource_type: 'image',
        public_id: (req, file) => `${file.fieldname}-${Date.now()}`,
    },
});

// File filter (images only)
const fileFilter = (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|webp/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());

    if (mimetype && extname) {
        return cb(null, true);
    }
    cb(new Error('Only jpeg, jpg, png, webp files are allowed!'));
};

const upload = multer({
    storage,
    limits: { fileSize: 1024 * 1024 * 10 }, // 10 MB
    fileFilter,
});

// Upload single image
router.post(
    '/image',
    authenticateToken,
    authorizeRoles('admin'),
    upload.single('image'),
    (req, res) => {
        if (!req.file) {
            return res.status(400).json({ message: 'No image file provided.' });
        }
        res.status(200).json({
            message: 'Image uploaded successfully',
            filePath: req.file.path, // Cloudinary URL
        });
    }
);

// Upload multiple images (expects multiple files in the 'images' field)
router.post(
    '/images',
    authenticateToken,
    authorizeRoles('admin'),
    upload.array('images', 10),
    (req, res) => {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ message: 'No image files provided.' });
        }

        const filePaths = req.files.map((file) => file.path);

        res.status(200).json({
            message: `${req.files.length} images uploaded successfully`,
            filePaths,
        });
    }
);

// Centralized error handler for upload routes to return JSON instead of HTML
router.use((err, req, res, next) => {
    if (err) {
        // Multer and validation errors
        const isMulter = err.name === 'MulterError' || err.code === 'LIMIT_FILE_SIZE' || err.code === 'LIMIT_UNEXPECTED_FILE';
        const status = isMulter ? 400 : 400;
        return res.status(status).json({
            message: err.message || 'Upload failed',
            code: err.code || undefined,
            field: err.field || undefined,
        });
    }
    next();
});

module.exports = router;