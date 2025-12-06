const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, trim: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true },
    createdAt: { type: Date, default: Date.now }
}, { _id: false });

const productSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    subcategory: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    colours: { type: [String], default: [] },
    stock: { type: Number, required: true, min: 0, default: 0 },
    inStock: { type: Boolean, default: true },
    images: {
        type: [{ type: String }],
        validate: [v => Array.isArray(v) && v.length > 0, 'At least one product image is required.']
    },
    reviews: { type: [reviewSchema], default: [] },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
}, { 
    timestamps: true,
    collection: 'products' // explicitly use existing collection
});

// Indexes for search and filtering
productSchema.index({ name: 'text', description: 'text' });
productSchema.index({ subcategory: 1 });
productSchema.index({ price: 1 });
productSchema.index({ inStock: 1 });

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
