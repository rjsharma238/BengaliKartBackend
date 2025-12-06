const mongoose = require('mongoose');

const subcategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
  },
  { _id: false }
);

const navbarCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    image: { type: String, trim: true, default: null },
    color: { type: String, trim: true, default: null },
    subcategories: { type: [subcategorySchema], default: [] },
  },
  { _id: false }
);

const bannerSchema = new mongoose.Schema(
  {
    image: { type: String, required: true, trim: true },
    title: { type: String, trim: true },
    subtitle: { type: String, trim: true },
    cta: { type: String, trim: true },
    link: { type: String, trim: true },
  },
  { _id: false }
);

const metaSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'global' }, // singleton doc id
    navbarCategories: { type: [navbarCategorySchema], default: [] },
    banners: { type: [bannerSchema], default: [] },
  },
  { timestamps: true, collection: 'metas' } // explicitly point to the correct collection
);

// Helper to get or create the singleton document
metaSchema.statics.getOrCreate = async function (defaults = {}) {
  const Meta = this;
  let doc = await Meta.findById('global');
  if (!doc) {
    doc = new Meta({ _id: 'global', ...defaults });
    await doc.save();
  }
  return doc;
};

module.exports = mongoose.model('Meta', metaSchema);
