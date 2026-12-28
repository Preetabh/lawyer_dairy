const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const User = require('../models/User');
const PasswordResetOtp = require('../models/PasswordResetOtp');
const { protect } = require('../middleware/auth');
const { isMailerConfigured, sendPasswordResetOtpEmail } = require('../utils/mailer');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteFromCloudinary
} = require('../utils/cloudinary');

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /^image\/(jpeg|jpg|png|webp)$/i.test(file.mimetype || '');
    if (!ok) {
      return cb(new Error('Only JPG, PNG, or WEBP images are allowed for profile photos.'));
    }
    cb(null, true);
  }
});

const router = express.Router();

const OTP_EXPIRY_MINUTES = 10;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function signToken(id) {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET || 'nyayaledger_local_dev_secret_change_in_prod_2026',
    { expiresIn: '7d' }
  );
}

function publicUser(u) {
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    barCouncilNo: u.barCouncilNo,
    phone: u.phone,
    chamberAddress: u.chamberAddress,
    avatarUrl: u.avatarUrl || '',
    courts: u.courts,
    caseTypes: u.caseTypes,
    stages: u.stages
  };
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, barCouncilNo, phone, chamberAddress } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Full name is required' });
    }
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'A valid email address is required' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const exists = await User.findOne({ email: email.toLowerCase().trim() });
    if (exists) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      barCouncilNo: (barCouncilNo || '').trim(),
      phone: (phone || '').trim(),
      chamberAddress: (chamberAddress || '').trim()
    });

    res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({ token: signToken(user._id), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password — sends a 6-digit OTP to the registered Gmail/email
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    if (!isMailerConfigured()) {
      return res.status(503).json({
        message:
          'Email OTP service is not configured yet. Set BREVO_API_KEY and BREVO_SENDER_EMAIL (or SMTP_USER and SMTP_PASS) in backend/.env.'
      });
    }

    const user = await User.findOne({ email });
    // Avoid disclosing whether an email is registered
    const genericOk = {
      message: 'If an account exists with this email, a 6-digit OTP has been sent.'
    };
    if (!user) {
      return res.json(genericOk);
    }

    const existing = await PasswordResetOtp.findOne({ email }).sort({ createdAt: -1 });
    if (existing && Date.now() - new Date(existing.lastSentAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - new Date(existing.lastSentAt).getTime())) / 1000
      );
      return res.status(429).json({
        message: `Please wait ${waitSec}s before requesting another OTP.`
      });
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await PasswordResetOtp.deleteMany({ email });
    await PasswordResetOtp.create({
      email,
      otpHash,
      attempts: 0,
      lastSentAt: new Date(),
      expiresAt
    });

    try {
      await sendPasswordResetOtpEmail({
        to: user.email,
        name: user.name,
        otp,
        expiresMinutes: OTP_EXPIRY_MINUTES
      });
    } catch (mailErr) {
      await PasswordResetOtp.deleteMany({ email });
      return res.status(502).json({
        message:
          mailErr?.message && !String(mailErr.message).includes('key')
            ? `Failed to send OTP email: ${mailErr.message}`
            : 'Failed to send OTP email. Verify your Brevo sender email and API key (or SMTP settings) in backend/.env.'
      });
    }

    return res.json(genericOk);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/verify-otp — verifies OTP and issues a single-use reset token
router.post('/verify-otp', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const otp = String(req.body?.otp || '').trim();

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Please enter the 6-digit OTP.' });
    }

    const record = await PasswordResetOtp.findOne({ email }).sort({ createdAt: -1 });
    if (!record || !record.otpHash || record.expiresAt < new Date()) {
      return res.status(400).json({ message: 'OTP expired or not found. Please request a new OTP.' });
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await PasswordResetOtp.deleteMany({ email });
      return res.status(429).json({
        message: 'Too many invalid attempts. Please request a new OTP.'
      });
    }

    const matched = await bcrypt.compare(otp, record.otpHash);
    if (!matched) {
      record.attempts += 1;
      await record.save();
      const left = Math.max(0, OTP_MAX_ATTEMPTS - record.attempts);
      return res.status(400).json({
        message:
          left > 0
            ? `Invalid OTP. ${left} attempt${left === 1 ? '' : 's'} remaining.`
            : 'Invalid OTP. Please request a new OTP.'
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    record.otpHash = null;
    record.resetTokenHash = sha256(resetToken);
    record.verifiedAt = new Date();
    record.expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
    await record.save();

    return res.json({
      resetToken,
      message: 'OTP verified. You can now set a new password.'
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password — sets new password using the verified resetToken
router.post('/reset-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const resetToken = String(req.body?.resetToken || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (!resetToken) {
      return res.status(400).json({ message: 'Reset token is missing. Verify OTP again.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const record = await PasswordResetOtp.findOne({ email }).sort({ createdAt: -1 });
    if (
      !record ||
      !record.verifiedAt ||
      !record.resetTokenHash ||
      record.expiresAt < new Date()
    ) {
      return res.status(400).json({
        message: 'Reset session expired. Please verify a new OTP.'
      });
    }

    const tokenMatches = crypto.timingSafeEqual(
      Buffer.from(record.resetTokenHash, 'hex'),
      Buffer.from(sha256(resetToken), 'hex')
    );
    if (!tokenMatches) {
      return res.status(400).json({ message: 'Invalid reset token. Please verify a new OTP.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      await PasswordResetOtp.deleteMany({ email });
      return res.status(404).json({ message: 'Account not found.' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    await PasswordResetOtp.deleteMany({ email });

    return res.json({ message: 'Password updated successfully. You can sign in now.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// PUT /api/auth/profile
router.put('/profile', protect, async (req, res, next) => {
  try {
    const { name, barCouncilNo, phone, chamberAddress, courts, caseTypes, stages } = req.body;
    const updates = {};
    if (typeof name === 'string' && name.trim()) updates.name = name.trim();
    if (typeof barCouncilNo === 'string') updates.barCouncilNo = barCouncilNo.trim();
    if (typeof phone === 'string') updates.phone = phone.trim();
    if (typeof chamberAddress === 'string') updates.chamberAddress = chamberAddress.trim();
    if (Array.isArray(courts)) updates.courts = courts.map((s) => String(s).trim()).filter(Boolean);
    if (Array.isArray(caseTypes)) updates.caseTypes = caseTypes.map((s) => String(s).trim()).filter(Boolean);
    if (Array.isArray(stages)) updates.stages = stages.map((s) => String(s).trim()).filter(Boolean);

    const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
    res.json({ user: publicUser(updated) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/avatar — upload/replace profile photo via Cloudinary
router.post('/avatar', protect, (req, res, next) => {
  avatarUpload.single('avatar')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({
        message:
          uploadErr.code === 'LIMIT_FILE_SIZE'
            ? 'Profile photo must be smaller than 5 MB.'
            : uploadErr.message
      });
    }
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Please choose a photo to upload.' });
      }
      if (!isCloudinaryConfigured()) {
        return res.status(503).json({
          message:
            'Cloudinary is not configured yet. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.'
        });
      }

      const oldPublicId = req.user.avatarPublicId;
      const result = await uploadBufferToCloudinary({
        buffer: req.file.buffer,
        folder: `courtregister/avatars/${req.user._id}`,
        publicId: `profile-${Date.now()}`,
        resourceType: 'image',
        transformation: [
          { width: 320, height: 320, crop: 'fill', gravity: 'face', quality: 'auto' }
        ]
      });

      const updated = await User.findByIdAndUpdate(
        req.user._id,
        {
          avatarUrl: result.secure_url,
          avatarPublicId: result.public_id
        },
        { new: true }
      );

      if (oldPublicId && oldPublicId !== result.public_id) {
        await deleteFromCloudinary(oldPublicId, 'image');
      }

      return res.json({ user: publicUser(updated) });
    } catch (err) {
      next(err);
    }
  });
});

// DELETE /api/auth/avatar — remove profile photo
router.delete('/avatar', protect, async (req, res, next) => {
  try {
    const oldPublicId = req.user.avatarPublicId;
    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { avatarUrl: '', avatarPublicId: '' },
      { new: true }
    );
    if (oldPublicId) {
      await deleteFromCloudinary(oldPublicId, 'image');
    }
    res.json({ user: publicUser(updated) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
