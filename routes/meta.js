const express = require('express');
const router = express.Router();
const Meta = require('../models/meta');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET /api/meta/navbar - public
router.get('/navbar', async (_req, res) => {
  try {
    const meta = await Meta.getOrCreate(defaults());
    res.status(200).json({ data: meta.navbarCategories || [] });
  } catch (err) {
    console.error('Error fetching navbar:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET /api/meta/banners - public
router.get('/banners', async (_req, res) => {
  try {
    const meta = await Meta.getOrCreate(defaults());
    res.status(200).json({ data: meta.banners || [] });
  } catch (err) {
    console.error('Error fetching banners:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// POST /api/meta/bootstrap - admin only - seed/update defaults once
router.post('/bootstrap', authenticateToken, authorizeRoles('admin'), async (_req, res) => {
  try {
    const meta = await Meta.getOrCreate(defaults());
    // idempotent upsert of defaults if arrays are empty
    let changed = false;
    if (!meta.navbarCategories || meta.navbarCategories.length === 0) {
      meta.navbarCategories = defaults().navbarCategories;
      changed = true;
    }
    if (!meta.banners || meta.banners.length === 0) {
      meta.banners = defaults().banners;
      changed = true;
    }
    if (changed) await meta.save();
    res.status(200).json({ message: 'Meta bootstrapped', changed });
  } catch (err) {
    console.error('Error bootstrapping meta:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Admin routes for managing navbar categories
// POST /api/meta/categories - Add a new category
router.post('/categories', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { name, slug, image, color, subcategories } = req.body;
    const meta = await Meta.getOrCreate();
    meta.navbarCategories.push({ name, slug, image, color, subcategories: subcategories || [] });
    await meta.save();
    res.status(201).json({ message: 'Category added successfully', category: meta.navbarCategories[meta.navbarCategories.length - 1] });
  } catch (err) {
    console.error('Error adding category:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/meta/categories/:slug - Update an existing category
router.put('/categories/:slug', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { slug } = req.params;
    const { name, image, color, subcategories } = req.body;
    const meta = await Meta.getOrCreate();
    const categoryIndex = meta.navbarCategories.findIndex(cat => cat.slug === slug);

    if (categoryIndex === -1) {
      return res.status(404).json({ message: 'Category not found' });
    }

    if (name) meta.navbarCategories[categoryIndex].name = name;
    if (image) meta.navbarCategories[categoryIndex].image = image;
    if (color) meta.navbarCategories[categoryIndex].color = color;
    if (subcategories) meta.navbarCategories[categoryIndex].subcategories = subcategories;

    await meta.save();
    res.status(200).json({ message: 'Category updated successfully', category: meta.navbarCategories[categoryIndex] });
  } catch (err) {
    console.error('Error updating category:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// DELETE /api/meta/categories/:slug - Delete a category
router.delete('/categories/:slug', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { slug } = req.params;
    const meta = await Meta.getOrCreate();
    const initialLength = meta.navbarCategories.length;
    meta.navbarCategories = meta.navbarCategories.filter(cat => cat.slug !== slug);

    if (meta.navbarCategories.length === initialLength) {
      return res.status(404).json({ message: 'Category not found' });
    }

    await meta.save();
    res.status(200).json({ message: 'Category deleted successfully' });
  } catch (err) {
    console.error('Error deleting category:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// POST /api/meta/categories/:categorySlug/subcategories - Add a new subcategory
router.post('/categories/:categorySlug/subcategories', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { categorySlug } = req.params;
    const { name, slug } = req.body;
    const meta = await Meta.getOrCreate();
    const category = meta.navbarCategories.find(cat => cat.slug === categorySlug);

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    category.subcategories.push({ name, slug });
    await meta.save();
    res.status(201).json({ message: 'Subcategory added successfully', subcategory: category.subcategories[category.subcategories.length - 1] });
  } catch (err) {
    console.error('Error adding subcategory:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT /api/meta/categories/:categorySlug/subcategories/:subcategorySlug - Update a subcategory
router.put('/categories/:categorySlug/subcategories/:subcategorySlug', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { categorySlug, subcategorySlug } = req.params;
    const { name, slug } = req.body;
    const meta = await Meta.getOrCreate();
    const category = meta.navbarCategories.find(cat => cat.slug === categorySlug);

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const subcategoryIndex = category.subcategories.findIndex(sub => sub.slug === subcategorySlug);

    if (subcategoryIndex === -1) {
      return res.status(404).json({ message: 'Subcategory not found' });
    }

    if (name) category.subcategories[subcategoryIndex].name = name;
    if (slug) category.subcategories[subcategoryIndex].slug = slug;

    await meta.save();
    res.status(200).json({ message: 'Subcategory updated successfully', subcategory: category.subcategories[subcategoryIndex] });
  } catch (err) {
    console.error('Error updating subcategory:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// DELETE /api/meta/categories/:categorySlug/subcategories/:subcategorySlug - Delete a subcategory
router.delete('/categories/:categorySlug/subcategories/:subcategorySlug', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { categorySlug, subcategorySlug } = req.params;
    const meta = await Meta.getOrCreate();
    const category = meta.navbarCategories.find(cat => cat.slug === categorySlug);

    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const initialLength = category.subcategories.length;
    category.subcategories = category.subcategories.filter(sub => sub.slug !== subcategorySlug);

    if (category.subcategories.length === initialLength) {
      return res.status(404).json({ message: 'Subcategory not found' });
    }

    await meta.save();
    res.status(200).json({ message: 'Subcategory deleted successfully' });
  } catch (err) {
    console.error('Error deleting subcategory:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

function defaults() {
  return {
    navbarCategories: [
      {
        name: 'For You',
        slug: 'for-you',
        image:'https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=400&q=80',
        color: 'from-yellow-400 to-orange-500',
        subcategories: [
          { name: 'Recommended', slug: 'recommended' },
          { name: 'Trending', slug: 'trending' },
          { name: 'New Arrivals', slug: 'new-arrivals' },
          { name: 'Best Sellers', slug: 'best-sellers' },
        ],
      },
      {
        name: 'T-shirts',
        slug: 't-shirts',
        image:'https://images.unsplash.com/photo-1714070700737-24acfe6b957c?q=80&w=2080&auto=format&fit=crop&w=400&q=80',
        color: 'from-pink-400 to-red-500',
        subcategories: [
          { name: 'Bengali', slug: 'bengali' },
          { name: 'English', slug: 'english' },
          { name: 'Couple', slug: 'couple' },
          { name: 'Oversized', slug: 'oversized' },
        ],
      },
      {
        name: 'Gift Items',
        slug: 'gift-items',
        image:'https://images.unsplash.com/photo-1607344645866-009c320b63e0?q=80&w=880&auto=format&fit=crop&w=400&q=80',
        color: 'from-purple-400 to-blue-500',
        subcategories: [
          { name: 'Personalised Gift', slug: 'personalised-gift' },
          { name: 'Combo Gift', slug: 'combo-gift' },
        ],
      },
      {
        name: 'Interior',
        slug: 'interior',
        image:'https://images.unsplash.com/photo-1596462502278-27bfdc403348?q=80&w=880&auto=format&fit=crop&w=400&q=80',
        color: 'from-indigo-400 to-purple-500',
        subcategories: [
          { name: 'Rugs', slug: 'rugs' },
          { name: 'Wall Art', slug: 'wall-art' },
          { name: 'Lighting', slug: 'lighting' },
        ],
      },
      {
        name: 'Electronics',
        slug: 'electronics',
        image:'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?q=80&w=698&auto=format&fit=crop&w=400&q=80',
        color: 'from-cyan-400 to-blue-500',
        subcategories: [
          { name: 'Audio', slug: 'audio' },
          { name: 'Wearables', slug: 'wearables' },
        ],
      },
      {
        name: 'Shoes',
        slug: 'shoes',
        image:'https://images.unsplash.com/photo-1618220179428-22790b461013?q=80&w=627&auto=format&fit=crop&w=400&q=80',
        color: 'from-blue-400 to-indigo-500',
        subcategories: [
          { name: 'Casual', slug: 'casual' },
          { name: 'Sports', slug: 'sports' },
        ],
      },
      {
        name: 'Toys',
        slug: 'toys',
        image:'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?q=80&w=1170&auto=format&fit=crop&w=400&q=80',
        color: 'from-yellow-400 to-red-500',
        subcategories: [
          { name: 'Educational', slug: 'educational' },
          { name: 'Vehicles', slug: 'vehicles' },
        ],
      },
      {
        name: 'Sports',
        slug: 'sports',
        image:'https://images.unsplash.com/photo-1545558014-8692077e9b5c?q=80&w=1170&auto=format&fit=crop&w=400&q=80',
        color: 'from-red-400 to-pink-500',
        subcategories: [
          { name: 'Fitness', slug: 'fitness' },
          { name: 'Yoga', slug: 'yoga' },
        ],
      },
      {
        name: 'Beauty',
        slug: 'beauty',
        image:'https://images.unsplash.com/photo-1570222094114-d054a817e56b?q=80&w=1205&auto=format&fit=crop&w=400&q=80',
        color: 'from-green-400 to-teal-500',
        subcategories: [
          { name: 'Skincare', slug: 'skincare' },
          { name: 'Makeup', slug: 'makeup' },
        ],
      },
    ],
    banners: [
      {
        image: 'https://source.unsplash.com/1600x500/?shopping,sale',
        title: 'Summer Sale',
        subtitle: 'Upto 50% Off',
        cta: 'Shop Now',
        link: '/',
      },
      {
        image: 'https://source.unsplash.com/1600x500/?fashion,trend',
        title: 'New Arrivals',
        subtitle: 'Check out the latest trends',
        cta: 'Explore',
        link: '/',
      },
    ],
  };
}

module.exports = router;
