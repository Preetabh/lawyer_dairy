const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const mongoose = require('mongoose');
const CaseDocument = require('../models/CaseDocument');
const Case = require('../models/Case');
const { protect } = require('../middleware/auth');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteFromCloudinary
} = require('../utils/cloudinary');

const router = express.Router();
router.use(protect);

const UPLOADS_ROOT =
  process.env.VERCEL || typeof __dirname === 'undefined'
    ? path.join('/tmp', 'uploads')
    : path.join(__dirname, '..', '..', 'uploads');
try {
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
} catch {
  // Read-only serverless filesystem fallback — Cloudinary is used in production
}

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.xls',
  '.xlsx'
]);

const maxMb = Number(process.env.MAX_UPLOAD_MB) || 10;

// Use memory storage so files can stream directly to Cloudinary (or be persisted locally as fallback)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(
        new Error(
          `File type ${ext || 'unknown'} is not allowed. Allowed: PDF, DOC, DOCX, TXT, JPG, PNG, WEBP, XLS, XLSX.`
        )
      );
    }
    cb(null, true);
  }
});

// GET /api/documents?caseId=...
router.get('/', async (req, res, next) => {
  try {
    const filter = { owner: req.user._id };
    if (req.query.caseId && mongoose.isValidObjectId(req.query.caseId)) {
      filter.case = req.query.caseId;
    }
    const documents = await CaseDocument.find(filter)
      .populate('case', 'caseNumber title')
      .sort({ createdAt: -1 });

    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

// POST /api/documents/upload — uploads to Cloudinary when configured, else private local disk
router.post('/upload', (req, res, next) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({
        message:
          uploadErr.code === 'LIMIT_FILE_SIZE'
            ? `File is too large. Maximum allowed size is ${maxMb} MB.`
            : uploadErr.message
      });
    }
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Please select a file to upload' });
      }
      const { caseId, title, category, notes } = req.body;
      if (!caseId || !mongoose.isValidObjectId(caseId)) {
        return res.status(400).json({ message: 'A valid case is required for document upload' });
      }

      const targetCase = await Case.findOne({ _id: caseId, owner: req.user._id });
      if (!targetCase) {
        return res.status(404).json({ message: 'Case not found' });
      }

      const ext = path.extname(req.file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
      const isImage = /\.(jpg|jpeg|png|webp)$/i.test(safeExt);

      let storageFields = {};
      if (isCloudinaryConfigured()) {
        const result = await uploadBufferToCloudinary({
          buffer: req.file.buffer,
          folder: `courtregister/documents/${req.user._id}/${targetCase._id}`,
          publicId: `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`,
          resourceType: isImage ? 'image' : 'raw'
        });
        storageFields = {
          storageProvider: 'cloudinary',
          cloudinaryPublicId: result.public_id,
          cloudinaryResourceType: result.resource_type || (isImage ? 'image' : 'raw'),
          fileUrl: result.secure_url,
          storedName: ''
        };
      } else {
        const userDir = path.join(UPLOADS_ROOT, String(req.user._id));
        fs.mkdirSync(userDir, { recursive: true });
        const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${safeExt}`;
        fs.writeFileSync(path.join(userDir, filename), req.file.buffer);
        storageFields = {
          storageProvider: 'local',
          storedName: filename
        };
      }

      const doc = await CaseDocument.create({
        owner: req.user._id,
        case: targetCase._id,
        title: (title && title.trim()) || req.file.originalname,
        category: category || 'Other',
        originalName: req.file.originalname,
        mimeType: req.file.mimetype || 'application/octet-stream',
        size: req.file.size,
        notes: notes || '',
        ...storageFields
      });

      const populated = await doc.populate('case', 'caseNumber title');
      res.status(201).json({ document: populated });
    } catch (err) {
      next(err);
    }
  });
});

// GET /api/documents/:id/download — JWT-gated proxy download (Cloudinary or local)
router.get('/:id/download', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid document ID' });
    }
    const doc = await CaseDocument.findOne({ _id: req.params.id, owner: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Document not found' });

    const safeName = path.basename(String(doc.originalName || 'document')).replace(/["\r\n]/g, '_');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (doc.storageProvider === 'cloudinary' && doc.fileUrl) {
      // Prevent SSRF: only allow HTTPS downloads from Cloudinary CDN
      let parsedUrl;
      try {
        parsedUrl = new URL(doc.fileUrl);
      } catch {
        return res.status(400).json({ message: 'Invalid stored file URL' });
      }
      if (
        parsedUrl.protocol !== 'https:' ||
        !parsedUrl.hostname.toLowerCase().endsWith('.cloudinary.com')
      ) {
        return res.status(400).json({ message: 'Blocked unsafe file origin' });
      }

      const upstream = await fetch(parsedUrl.toString());
      if (!upstream.ok) {
        return res.status(404).json({ message: 'Stored file missing on Cloudinary' });
      }
      const arrayBuf = await upstream.arrayBuffer();
      res.setHeader(
        'Content-Type',
        doc.mimeType || upstream.headers.get('content-type') || 'application/octet-stream'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      return res.send(Buffer.from(arrayBuf));
    }

    // Prevent path traversal on local disk downloads
    const userDir = path.resolve(UPLOADS_ROOT, String(req.user._id));
    const safeStored = path.basename(String(doc.storedName || ''));
    const filePath = path.resolve(userDir, safeStored);
    if (!safeStored || !filePath.startsWith(userDir + path.sep) || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Stored file missing on server' });
    }

    res.download(filePath, safeName);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/documents/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid document ID' });
    }
    const doc = await CaseDocument.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Document not found' });

    if (doc.storageProvider === 'cloudinary' && doc.cloudinaryPublicId) {
      await deleteFromCloudinary(doc.cloudinaryPublicId, doc.cloudinaryResourceType || 'raw');
    } else if (doc.storedName) {
      const userDir = path.resolve(UPLOADS_ROOT, String(req.user._id));
      const safeStored = path.basename(String(doc.storedName));
      const filePath = path.resolve(userDir, safeStored);
      if (safeStored && filePath.startsWith(userDir + path.sep) && fs.existsSync(filePath)) {
        fs.unlink(filePath, () => {});
      }
    }

    res.json({ message: 'Document deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
