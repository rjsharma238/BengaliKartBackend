const express = require('express');
const router = express.Router();
const Offer = require('../models/offer');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET all offers
router.get('/', async (req, res) => {
    try {
        const filter = {};
        if (req.query.active_only === 'true') {
            filter.isActive = true;
        }
        const offers = await Offer.find(filter).sort({ createdAt: -1 });
        res.status(200).json({ data: offers });
    } catch (err) {
        res.status(500).json({ message: 'Server error', error: err.message });
    }
});

// POST a new offer (Admin only)
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { title, subtitle, code, bgImage, discount, type, minOrder, validUntil, isActive } = req.body;
        const payload = { title, subtitle, code, bgImage, discount, type, minOrder, validUntil, isActive };

        // Ensure 'isActive' is a boolean
        payload.isActive = payload.isActive === true || payload.isActive === 'true';

        const newOffer = new Offer(payload);
        await newOffer.save();
        res.status(201).json({ message: 'Offer created', data: newOffer });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(400).json({ message: 'An offer with this code already exists.' });
        }
        res.status(400).json({ message: 'Error creating offer', error: err.message });
    }
});

// PUT update an existing offer (Admin only)
router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { title, subtitle, code, bgImage, discount, type, minOrder, validUntil, isActive } = req.body;
        const payload = { title, subtitle, code, bgImage, discount, type, minOrder, validUntil, isActive };

        // Ensure 'isActive' is a boolean
        payload.isActive = payload.isActive === true || payload.isActive === 'true';

        const updatedOffer = await Offer.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
        if (!updatedOffer) {
            return res.status(404).json({ message: 'Offer not found' });
        }
        res.status(200).json({ message: 'Offer updated', data: updatedOffer });
    } catch (err) {
        res.status(400).json({ message: 'Error updating offer', error: err.message });
    }
});

// PATCH to toggle active status
router.patch('/:id/toggle-active', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const offer = await Offer.findById(req.params.id);
        if (!offer) {
            return res.status(404).json({ message: 'Offer not found' });
        }
        offer.isActive = !offer.isActive;
        await offer.save();
        res.status(200).json({ message: `Offer ${offer.isActive ? 'activated' : 'deactivated'}`, data: offer });
    } catch (err) {
        res.status(500).json({ message: 'Error updating offer status', error: err.message });
    }
});

// DELETE an offer (Admin only)
router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const deletedOffer = await Offer.findByIdAndDelete(req.params.id);
        if (!deletedOffer) {
            return res.status(404).json({ message: 'Offer not found' });
        }
        res.status(200).json({ message: 'Offer deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting offer', error: err.message });
    }
});

module.exports = router;