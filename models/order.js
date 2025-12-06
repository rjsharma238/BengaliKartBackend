const mongoose = require('mongoose');
const { nanoid } = require('nanoid');

const trackingHistorySchema = new mongoose.Schema({
    status: { type: String, required: true },
    location: { type: String },
    notes: { type: String },
    timestamp: { type: Date, default: Date.now },
}, { _id: false });

const orderSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    items: [{
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        name: { type: String, required: true },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
        image: { type: String },
    }],
    totalAmount: {
        type: Number,
        required: true,
    },
    shippingAddress: {
        type: Object,
        required: true,
    },
    paymentDetails: {
        paymentId: { type: String },
        orderId: { type: String },
        signature: { type: String },
        status: { type: String, default: 'Paid' },
        method: { type: String, default: 'Online' },
        currency: { type: String, default: 'INR' },
        amount: { type: Number, default: 0 },
    },
    orderStatus: {
        type: String,
        enum: ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
        default: 'Pending',
    },
    trackingId: {
        type: String,
        default: () => `BKART-${nanoid(10).toUpperCase()}`,
        unique: true,
    },
    trackingHistory: { type: [trackingHistorySchema], default: [] },
    personalization: {
        location: { type: String },
        occasion: { type: String },
        message: { type: String },
        template: { type: String },
        deliveryDate: { type: String },
        imageUrl: { type: String }, // URL of uploaded image
        dear: { type: String },
        from: { type: String },
    },
}, { 
    timestamps: true,
    collection: 'orders' // explicitly use the existing orders collection
});

// Add initial tracking history when a new order is created
orderSchema.pre('save', function (next) {
    if (this.isNew && this.trackingHistory.length === 0) {
        this.trackingHistory.push({
            status: 'Order Placed',
            notes: 'Your order has been successfully placed.'
        });
    }
    next();
});

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
