const fs = require('fs').promises;
const path = require('path');

// Old uploaded file
const oldName = '/var/www/bengalikart/uploads/generated-image_50-1759689776556-796398104.png';

// New filename you want
const newName = '/var/www/bengalikart/uploads/EXPECTED_FILENAME.png';

fs.rename(oldName, newName)
  .then(() => console.log('File renamed successfully!'))
  .catch(err => console.error('Rename error:', err));
