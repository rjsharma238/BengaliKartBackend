const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

// Force uploads directory
const UPLOAD_DIR = '/var/www/bengalikart/uploads';

// Ensure upload directory exists
const createUploadDir = async () => {
  try {
    await fs.access(UPLOAD_DIR);
  } catch {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
  }
};

// Multer storage configuration
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    await createUploadDir();
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    const basename = path.basename(file.originalname, ext);
    cb(null, `${basename}-${uniqueSuffix}${ext}`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) return cb(null, true);
  return cb(new Error(`File type ${file.mimetype} not allowed`));
};

// Multer instance
const upload = multer({
  storage,
  fileFilter
});

// Accept both 'images' and 'image' fields
const uploadMulti = upload.fields([
  { name: 'images' },
  { name: 'image' },
]);

// ----------------- ROUTES -----------------

// Single image upload
router.post('/image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    res.status(200).json({
      message: 'Image uploaded successfully',
      filePath: `/uploads/${req.file.filename}`,
      fullPath: req.file.path,
      filename: req.file.filename,
      size: req.file.size,
      mimetype: req.file.mimetype
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: 'Upload failed', error: error.message });
  }
});

// Multiple images upload
router.post('/images', uploadMulti, async (req, res) => {
  try {
    const files = [
      ...(Array.isArray(req.files?.images) ? req.files.images : []),
      ...(Array.isArray(req.files?.image) ? req.files.image : []),
    ];

    if (!files.length) return res.status(400).json({ message: 'No files uploaded' });

    const uploadedFiles = files.map(file => ({
      filePath: `/uploads/${file.filename}`,
      fullPath: file.path,
      filename: file.filename,
      size: file.size,
      mimetype: file.mimetype
    }));

    res.status(200).json({
      message: `${files.length} images uploaded successfully`,
      files: uploadedFiles
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: 'Upload failed', error: error.message });
  }
});

// Delete image
router.delete('/image/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(UPLOAD_DIR, filename);

    try { await fs.access(filePath); } catch {
      return res.status(404).json({ message: 'File not found' });
    }

    await fs.unlink(filePath);
    res.status(200).json({ message: 'Image deleted successfully' });
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ message: 'Delete failed', error: error.message });
  }
});

// Health endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    uploadDir: UPLOAD_DIR,
    maxFileSize: 20 * 1024 * 1024,
    allowedFileTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  });
});

// Serve uploaded files
router.use('/uploads', express.static(UPLOAD_DIR));

module.exports = router;
