const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
    name: { type: String, required: true, unique: true, trim: true },
    image: { type: String, required: [true, 'Category image is required.'] },
    subcategories: [{ type: String, trim: true }],
    isActive: { type: Boolean, default: true },
}, { 
    timestamps: true,
    collection: 'categories' // <-- explicitly point to your DB collection
});

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
