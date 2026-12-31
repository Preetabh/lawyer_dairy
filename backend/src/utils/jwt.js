const DEV_FALLBACK_SECRET = 'nyayaledger_local_dev_secret_change_in_prod_2026';

function getJwtSecret() {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return DEV_FALLBACK_SECRET;
}

module.exports = { getJwtSecret };

