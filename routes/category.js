const express = require('express');
const router = express.Router();
const Category = require('../models/category');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET all categories with pagination
router.get('/', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 1000;
        const skip = (page - 1) * limit;
        const includeInactive = req.query.include_inactive === 'true';

        const query = includeInactive ? {} : { isActive: true };

        const totalCategories = await Category.countDocuments(query);
        const categories = await Category.find(query)
            .sort({ name: 1 })
            .skip(skip)
            .limit(limit);

        res.status(200).json({
            message: 'Categories fetched successfully',
            data: categories,
        });
    } catch (err) {
        res.status(500).json({ message: 'Error fetching categories', error: err.message });
    }
});

// GET a single category by ID
router.get('/:id', async (req, res) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ message: 'Category not found' });
        }
        res.status(200).json({ data: category });
    } catch (err) {
        res.status(500).json({ message: 'Error fetching category', error: err.message });
    }
});

// POST a new category
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { name, subcategories, image } = req.body;
        const subcategoriesArray = typeof subcategories === 'string'
            ? subcategories.split(',').map(s => s.trim()).filter(Boolean)
            : [];

        const newCategory = new Category({ name, subcategories: subcategoriesArray, image });
        await newCategory.save();
        res.status(201).json({ message: 'Category created successfully', data: newCategory });
    } catch (err) {
        res.status(400).json({ message: 'Error creating category', error: err.message });
    }
});

// PUT (update) a category by ID
router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const { name, subcategories, image } = req.body;
        const subcategoriesArray = typeof subcategories === 'string'
            ? subcategories.split(',').map(s => s.trim()).filter(Boolean)
            : subcategories;

        const updatedCategory = await Category.findByIdAndUpdate(
            req.params.id,
            { name, subcategories: subcategoriesArray, image },
            { new: true, runValidators: true }
        );

        if (!updatedCategory) {
            return res.status(404).json({ message: 'Category not found' });
        }
        res.status(200).json({ message: 'Category updated successfully', data: updatedCategory });
    } catch (err) {
        res.status(400).json({ message: 'Error updating category', error: err.message });
    }
});

// DELETE a category by ID
router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const deletedCategory = await Category.findByIdAndDelete(req.params.id);
        if (!deletedCategory) {
            return res.status(404).json({ message: 'Category not found' });
        }
        // TODO: Delete image from Cloudinary
        res.status(200).json({ message: 'Category deleted successfully' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting category', error: err.message });
    }
});

// PATCH to toggle active status
router.patch('/:id/toggle-active', authenticateToken, authorizeRoles('admin'), async (req, res) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ message: 'Category not found' });
        }
        category.isActive = !category.isActive;
        await category.save();
        res.status(200).json({ message: 'Category status updated', data: category });
    } catch (err) {
        res.status(500).json({ message: 'Error updating category status', error: err.message });
    }
});

module.exports = router;