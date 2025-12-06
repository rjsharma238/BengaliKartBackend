const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, required: true, trim: true },
    image: { type: String, required: [true, 'Banner image is required.'] },
    link: { type: String, default: '/' },
    cta: { type: String, default: 'Shop Now' },
    isActive: { type: Boolean, default: true },
}, { 
    timestamps: true,
    collection: 'banners' // <-- explicitly point to your DB collection
});

const Banner = mongoose.model('Banner', bannerSchema);

module.exports = Banner;
