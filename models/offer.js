const mongoose = require('mongoose');

const offerSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
    },
    subtitle: {
        type: String,
        required: true,
    },
    code: {
        type: String,
        required: true,
        unique: true,
    },
    bgImage: {
        type: String,
        required: true,
    },
    discount: {
        type: Number,
        default: 0,
    },
    type: {
        type: String,
        enum: ['percentage', 'flat', 'shipping'],
        default: 'percentage',
    },
    minOrder: {
        type: Number,
        default: 0,
    },
    validUntil: {
        type: Date,
    },
    isActive: {
        type: Boolean,
        default: true,
    }
}, { 
    timestamps: true,
    collection: 'offers' // explicitly link to your existing MongoDB collection
});

const Offer = mongoose.model('Offer', offerSchema);

module.exports = Offer;
