const { v2: cloudinary } = require('cloudinary');

function getConfig() {
  const cloud_name = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const api_key = (process.env.CLOUDINARY_API_KEY || '').trim();
  const api_secret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  return { cloud_name, api_key, api_secret };
}

function isCloudinaryConfigured() {
  const { cloud_name, api_key, api_secret } = getConfig();
  return Boolean(cloud_name && api_key && api_secret);
}

function ensureConfigured() {
  const cfg = getConfig();
  if (!cfg.cloud_name || !cfg.api_key || !cfg.api_secret) {
    const err = new Error(
      'Cloudinary is not configured yet. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.'
    );
    err.status = 503;
    throw err;
  }
  cloudinary.config(cfg);
  return cloudinary;
}

function uploadBufferToCloudinary({
  buffer,
  folder,
  resourceType = 'auto',
  publicId,
  transformation
}) {
  const client = ensureConfigured();
  return new Promise((resolve, reject) => {
    const options = {
      folder,
      resource_type: resourceType,
      overwrite: true
    };
    if (publicId) options.public_id = publicId;
    if (transformation) options.transformation = transformation;

    const stream = client.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      resolve(result);
    });
    stream.end(buffer);
  });
}

async function deleteFromCloudinary(publicId, resourceType = 'image') {
  if (!publicId || !isCloudinaryConfigured()) return;
  const client = ensureConfigured();
  try {
    await client.uploader.destroy(publicId, { resource_type: resourceType });
  } catch {
    // Ignore cleanup errors for missing/already-deleted assets
  }
}

module.exports = {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteFromCloudinary
};
