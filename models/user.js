const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const addressSchema = new mongoose.Schema({
    label: { type: String, trim: true }, // e.g. Home, Office
    fullName: { type: String, trim: true },
    addressLine1: { type: String, trim: true },
    addressLine2: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    phone: { type: String, trim: true },
    isDefault: { type: Boolean, default: false }
}, { _id: false });

const userSchema = new mongoose.Schema({
    authToken: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    emailId: { 
        type: String, required: true, unique: true, lowercase: true, trim: true,
        match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address']
    },
    emailVerified: { type: Boolean, default: false },
    phone: { type: String, required: true, trim: true, match: [/^[0-9]{10,15}$/, 'Please provide a valid phone number'] },
    phoneVerified: { type: Boolean, default: false },
    avatar: { type: String, default: null, trim: true },
    addresses: { type: [addressSchema], default: [] },
    password: { type: String, required: true, minlength: 6 },
    role: { type: String, enum: ['admin', 'user', 'seller'], default: 'user', lowercase: true },
    userType: { type: String, enum: ['standard', 'premium', 'guest'], default: 'standard', lowercase: true },
    passwordResetToken: { type: String, default: null },
    passwordResetExpires: { type: Date, default: null },
    createDate: { type: Date, default: Date.now },
    updatedDate: { type: Date, default: Date.now }
}, { 
    timestamps: { createdAt: 'createDate', updatedAt: 'updatedDate' },
    collection: 'users' // explicitly use existing collection
});

// Normalize enums before validation
userSchema.pre('validate', function (next) {
    if (this.role && !['admin','user','seller'].includes(this.role)) this.role = 'user';
    if (this.userType && !['standard','premium','guest'].includes(this.userType)) this.userType = 'standard';
    next();
});

// Hash password before saving
userSchema.pre('save', async function (next) {
    if (this.isModified('password')) {
        try {
            const salt = await bcrypt.genSalt(10);
            this.password = await bcrypt.hash(this.password, salt);
        } catch (err) {
            return next(err);
        }
    }
    next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
