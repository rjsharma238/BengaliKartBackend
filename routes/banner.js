const express = require('express');
const router = express.Router();
const Banner = require('../models/banner');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET all banners with pagination
router.get('/', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 6;
        const skip = (page - 1) * limit;
        const activeOnly = req.query.active_only === 'true';

        const query = activeOnly ? { isActive: true } : {};

        const totalBanners = await Banner.countDocuments(query);
        const banners = await Banner.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        res.status(200).json({
            message: 'Banners fetched successfully',
            data: banners,
            pagination: {
                total: totalBanners,
                page: page,
                limit: limit,
                pages: Math.ceil(totalBanners / limit)
            }
        });
    } catch (err) {
        res.status(500).json({ message: 'Error fetching banners', error: err.message });
    }
});

// POST a new banner
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const newBanner = new Banner(req.body);
        await newBanner.save();
        res.status(201).json({ message: 'Banner created successfully', data: newBanner });
    } catch (err) {
        res.status(400).json({ message: 'Error creating banner', error: err.message });
    }
});

// PUT (update) a banner by ID
router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const updatedBanner = await Banner.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!updatedBanner) {
            return res.status(404).json({ message: 'Banner not found' });
        }
        res.status(200).json({ message: 'Banner updated successfully', data: updatedBanner });
    } catch (err) {
        res.status(400).json({ message: 'Error updating banner', error: err.message });
    }
});

// DELETE a banner by ID
router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const deletedBanner = await Banner.findByIdAndDelete(req.params.id);
        if (!deletedBanner) {
            return res.status(404).json({ message: 'Banner not found' });
        }
        // TODO: Delete image from Cloudinary
        res.status(200).json({ message: 'Banner deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting banner', error: err.message });
    }
});

// PATCH to toggle active status
router.patch('/:id/toggle-active', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const banner = await Banner.findById(req.params.id);
        if (!banner) {
            return res.status(404).json({ message: 'Banner not found' });
        }
        banner.isActive = !banner.isActive;
        await banner.save();
        res.status(200).json({ message: 'Banner status updated', data: banner });
    } catch (err) {
        res.status(500).json({ message: 'Error updating banner status', error: err.message });
    }
});

module.exports = router;