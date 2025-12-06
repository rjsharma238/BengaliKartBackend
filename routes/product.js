const express = require('express');
const router = express.Router();
const Product = require('../models/product');
const Category = require('../models/category');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

// GET products with filters, sorting, and pagination
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 1000,
      categoryId,
      category,          // category name (fallback)
      subcategory,
      size,
      colour,
      color,
      minPrice,
      maxPrice,
      inStock,
      search,
      sortBy = 'newest', // newest | price-asc | price-desc
    } = req.query;

    const numericPage = Math.max(parseInt(page) || 1, 1);
    const numericLimit = Math.max(parseInt(limit) || 24, 1);
    const skip = (numericPage - 1) * numericLimit;

    const query = {};

    // Category handling: prefer categoryId, fallback to category name
    if (categoryId) {
      query.category = categoryId;
    } else if (category) {
      if (/^[0-9a-f]{24}$/i.test(category)) {
        // it's an ObjectId
        query.category = category;
      } else {
        // it's a name
        const cat = await Category.findOne({ name: new RegExp(`^${String(category).trim()}$`, 'i') }).select('_id');
        if (cat) {
          query.category = cat._id;
        }
      }
    }

    // Subcategory (case-insensitive exact match)
    if (subcategory) {
      query.subcategory = new RegExp(`^${String(subcategory).trim()}$`, 'i');
    }

    // Size filter(s) - supports single or comma-separated values
    if (size) {
      const sizes = String(size).split(',').map(s => s.trim()).filter(Boolean);
      if (sizes.length > 0) {
        query.sizes = { $in: sizes.map(s => new RegExp(`^${s}$`, 'i')) };
      }
    }

    // Colour/Color filter(s) - supports single or comma-separated values
    const colourValue = colour || color;
    if (colourValue) {
      const colours = String(colourValue).split(',').map(c => c.trim()).filter(Boolean);
      if (colours.length > 0) {
        query.colours = { $in: colours.map(c => new RegExp(`^${c}$`, 'i')) };
      }
    }

    // Price range
    if (minPrice || maxPrice) {
      query.price = {};
      if (minPrice) query.price.$gte = Number(minPrice);
      if (maxPrice) query.price.$lte = Number(maxPrice);
    }

    // In-stock filter
    if (inStock === 'true') query.inStock = true;
    if (inStock === 'false') query.inStock = false;

    // Text search on name/description (uses text index defined in model)
    if (search) {
      query.$text = { $search: String(search) };
    }

    // Sorting
    const sort = {};
    switch (String(sortBy)) {
      case 'price-asc':
        sort.price = 1;
        break;
      case 'price-desc':
        sort.price = -1;
        break;
      case 'newest':
      default:
        sort.createdAt = -1;
        break;
    }

    const [items, total] = await Promise.all([
      Product.find(query)
        .populate('category', 'name')
        .sort(sort)
        .skip(skip)
        .limit(numericLimit),
      Product.countDocuments(query),
    ]);

    res.status(200).json({
      message: 'Products fetched successfully',
      data: items,
    });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching products', error: err.message });
  }
});

// GET a single product by ID
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category', 'name');
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.status(200).json({ data: product });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching product', error: err.message });
  }
});

// POST a new product
router.post('/', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const productData = { ...req.body };

    // Handle comma-separated sizes
    if (productData.sizes && typeof productData.sizes === 'string') {
      productData.sizes = productData.sizes.split(',').map(s => s.trim()).filter(Boolean);
    }

    // Handle comma-separated colours
    if (productData.colours && typeof productData.colours === 'string') {
      productData.colours = productData.colours.split(',').map(c => c.trim()).filter(Boolean);
    }

    // Handle comma-separated subcategories
    if (productData.subcategory && typeof productData.subcategory === 'string') {
      productData.subcategory = productData.subcategory.split(',').map(s => s.trim()).filter(Boolean);
    }

    const newProduct = new Product(productData);
    await newProduct.save();
    res.status(201).json({ message: 'Product created successfully', data: newProduct });
  } catch (err) {
    res.status(400).json({ message: 'Error creating product', error: err.message });
  }
});

// PUT (update) a product by ID
router.put('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const updatedProduct = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!updatedProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.status(200).json({ message: 'Product updated successfully', data: updatedProduct });
  } catch (err) {
    res.status(400).json({ message: 'Error updating product', error: err.message });
  }
});

// DELETE a product by ID
router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    if (!deletedProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.status(200).json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error deleting product', error: err.message });
  }
});

// DELETE multiple products
router.delete('/bulk', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'Product IDs must be provided as an array.' });
    }

    // TODO: Add logic here to delete associated images from Cloudinary

    const result = await Product.deleteMany({ _id: { $in: ids } });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: 'No matching products found to delete.' });
    }

    res.status(200).json({ message: `${result.deletedCount} products deleted successfully.` });
  } catch (err) {
    res.status(500).json({ message: 'Error performing bulk delete', error: err.message });
  }
});

/**
 * Add a product review (rating + comment)
 * Requires authentication
 * Body: { rating: 1..5, comment: string }
 */
router.post('/:id/reviews', authenticateToken, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const ratingRaw = Number(req.body?.rating);
    const rating = Math.min(5, Math.max(1, isNaN(ratingRaw) ? 5 : ratingRaw));
    const comment = String(req.body?.comment || '').trim();

    // Basic validation
    if (!comment) {
      return res.status(400).json({ message: 'Review comment is required' });
    }

    const reviewerName = (req.user?.name || req.user?.emailId || 'User').toString();

    // Append review
    product.reviews.push({
      user: req.user?._id,
      name: reviewerName,
      rating,
      comment,
      createdAt: new Date(),
    });

    // Update aggregates
    const totalReviews = product.reviews.length;
    const avg =
      product.reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
      Math.max(1, totalReviews);

    product.reviewCount = totalReviews;
    product.ratingAverage = Math.round(avg * 10) / 10;

    await product.save();

    res.status(201).json({
      message: 'Review added successfully',
      data: {
        reviewCount: product.reviewCount,
        ratingAverage: product.ratingAverage,
        reviews: product.reviews.slice(-5), // return last few for UI efficiency
      },
    });
  } catch (err) {
    res.status(500).json({ message: 'Error adding review', error: err.message });
  }
});

module.exports = router;