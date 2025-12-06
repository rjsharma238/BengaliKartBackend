require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const multer = require('multer');

const USE_CLOUDINARY = process.env.USE_CLOUDINARY === 'true';

// ==========================
// Import routes
// ==========================
const authRoutes = require('./routes/user');
const userRoutes = require('./routes/users');
const productRoutes = require('./routes/product');
const metaRoutes = require('./routes/meta');
const uploadRoutes = USE_CLOUDINARY
    ? require('./routes/upload')
    : require('./local-upload-route');
const categoryRoutes = require('./routes/category');
const offerRoutes = require('./routes/offer');
const bannerRoutes = require('./routes/banner');
const orderRoutes = require('./routes/order');
const paymentRoutes = require('./routes/payments');
const statsRoutes = require('./routes/stats');
const settingsRoutes = require('./routes/settings');
const User = require('./models/user');

// ==========================
// Express app setup
// ==========================
const app = express();

console.log(`🖼️ Upload service: ${USE_CLOUDINARY ? 'Cloudinary' : 'Local storage'} (USE_CLOUDINARY=${USE_CLOUDINARY})`);

// ==========================
// CORS Configuration
// ==========================
const allowedOrigins = Array.from(
    new Set(
        [
            'http://localhost:3000',
            'https://bengalikart.in',
            'https://www.bengalikart.in',
            'https://api.bengalikart.in',
            process.env.CORS_ORIGIN,
            process.env.FRONTEND_URL,
            process.env.BACKEND_URL,
        ].filter(Boolean)
    )
);

const corsOptions = {
    origin: (origin, callback) => {
        if (!origin) return callback(null, true); // allow server-to-server
        if (allowedOrigins.includes(origin)) return callback(null, true);
        console.error('❌ Not allowed by CORS:', origin);
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
};
app.use(cors(corsOptions));

// ==========================
// Body Parsers
// ==========================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ==========================
// Static Serving (uploads)
// ==========================
const uploadDir = process.env.UPLOAD_DIR || 'uploads';
app.use('/uploads', express.static(uploadDir));

// ==========================
// MongoDB Connection (with retry)
// ==========================
const connectWithRetry = (attempt = 1) => {
    mongoose
        .connect(process.env.MONGO_URI, {
      dbName: 'Bengalikart', // force exact DB name
      useNewUrlParser: true,
      useUnifiedTopology: true
  }).then(async () => {
            console.log('✅ Connected to MongoDB - bengalikart database');
            try {
                await User.init();
                await User.syncIndexes();
            } catch (e) {
                console.warn('⚠️ Index sync warning:', e.message);
            }
        })
        .catch((err) => {
            const delay = Math.min(30000, 1000 * Math.pow(2, attempt - 1));
            console.error('❌ MongoDB connection error:', err.message);
            console.log(`⏳ Retry attempt ${attempt} in ${delay / 1000}s...`);
            setTimeout(() => connectWithRetry(attempt + 1), delay);
        });
};

connectWithRetry();

// ==========================
// API Routes
// ==========================
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/meta', metaRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/banners', bannerRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/settings', settingsRoutes);

// ==========================
// Health Check Endpoint
// ==========================
app.get('/api/health', (req, res) => {
    const state = mongoose.connection.readyState;
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    res.status(200).json({
        status: 'ok',
        db: states[state] || String(state),
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
    });
});

// ==========================
// Root Route
// ==========================
app.get('/', (req, res) => {
    res.send('🚀 Welcome to BengaliKart API — Backend is running smoothly!');
});

// ==========================
// Global Error Handler
// ==========================
app.use((err, req, res, next) => {
    console.error('🔥 Internal Server Error:', err.message);
    res.status(500).json({ error: 'Internal Server Error', details: err.message });
});

// ==========================
// Start Server
// ==========================
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});

