const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const dir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const compressImage = async (req, res, next) => {
  if (!req.file) return next();
  const name = `${Date.now()}-${Math.round(Math.random() * 1e6)}.webp`;
  await sharp(req.file.buffer).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir, name));
  req.savedImageUrl = `/uploads/${name}`;
  next();
};

module.exports = { upload, compressImage };