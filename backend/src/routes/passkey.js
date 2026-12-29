const express = require('express');
const jwt = require('jsonwebtoken');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} = require('@simplewebauthn/server');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const RP_NAME = 'CourtRegister';

function getSecret() {
  return process.env.JWT_SECRET || 'nyayaledger_local_dev_secret_change_in_prod_2026';
}

function signToken(id) {
  return jwt.sign({ id }, getSecret(), { expiresIn: '7d' });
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

function getRpConfig(req) {
  const originHeader = req.headers.origin;
  let origin = originHeader || 'https://courtregister.digenttech.in';
  let rpID = 'courtregister.digenttech.in';
  try {
    const parsed = new URL(origin);
    origin = parsed.origin;
    rpID = parsed.hostname;
  } catch {
    // keep default
  }
  return { origin, rpID };
}

function signChallenge(payload) {
  return jwt.sign(payload, getSecret(), { expiresIn: '5m' });
}

function verifyChallenge(token) {
  return jwt.verify(token, getSecret());
}

// GET /api/auth/passkey/list — list user's registered passkeys
router.get('/list', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('passkeys');
    const passkeys = (user?.passkeys || []).map((p) => ({
      id: p._id,
      name: p.name || 'My Device',
      deviceType: p.deviceType || '',
      backedUp: Boolean(p.backedUp),
      createdAt: p.createdAt
    }));
    res.json({ passkeys });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/passkey/register-options — start fingerprint/passkey registration
router.post('/register-options', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { rpID } = getRpConfig(req);
    const excludeCredentials = (user.passkeys || []).map((pk) => ({
      id: pk.credentialID,
      transports: pk.transports && pk.transports.length ? pk.transports : undefined
    }));

    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID,
      userName: user.email,
      userDisplayName: user.name,
      userID: Buffer.from(String(user._id)),
      attestationType: 'none',
      excludeCredentials,
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred'
      }
    });

    const challengeToken = signChallenge({
      type: 'passkey-reg',
      userId: String(user._id),
      challenge: options.challenge,
      rpID
    });

    res.json({ options, challengeToken });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/passkey/register-verify — finish fingerprint/passkey registration
router.post('/register-verify', protect, async (req, res, next) => {
  try {
    const { response, challengeToken, name } = req.body;
    if (!response || !challengeToken) {
      return res.status(400).json({ message: 'Missing passkey verification data' });
    }

    let decoded;
    try {
      decoded = verifyChallenge(challengeToken);
    } catch {
      return res.status(400).json({ message: 'Passkey session expired. Please try again.' });
    }

    if (decoded.type !== 'passkey-reg' || decoded.userId !== String(req.user._id)) {
      return res.status(403).json({ message: 'Invalid passkey registration session' });
    }

    const { origin, rpID } = getRpConfig(req);
    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: decoded.challenge,
      expectedOrigin: origin,
      expectedRPID: decoded.rpID || rpID,
      requireUserVerification: false
    });

    if (!verification.verified || !verification.registrationInfo) {
      return res.status(400).json({ message: 'Passkey verification failed' });
    }

    const { credential, credentialDeviceType, credentialBackedUp } =
      verification.registrationInfo;

    const user = await User.findById(req.user._id);
    const existing = (user.passkeys || []).some((pk) => pk.credentialID === credential.id);
    if (!existing) {
      user.passkeys.push({
        credentialID: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter || 0,
        deviceType: credentialDeviceType || '',
        backedUp: Boolean(credentialBackedUp),
        transports: response.response?.transports || [],
        name: (name || '').trim() || 'Fingerprint / Passkey Device'
      });
      await user.save();
    }

    res.json({
      verified: true,
      message: 'Passkey / fingerprint login enabled!',
      passkeys: (user.passkeys || []).map((p) => ({
        id: p._id,
        name: p.name,
        deviceType: p.deviceType,
        backedUp: p.backedUp,
        createdAt: p.createdAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/passkey/login-options — start fingerprint/passkey login
router.post('/login-options', async (req, res, next) => {
  try {
    const email = (req.body?.email || '').toLowerCase().trim();
    const { rpID } = getRpConfig(req);

    let allowCredentials = undefined;
    if (email) {
      const user = await User.findOne({ email }).select('passkeys');
      if (user && user.passkeys && user.passkeys.length > 0) {
        allowCredentials = user.passkeys.map((pk) => ({
          id: pk.credentialID,
          transports: pk.transports && pk.transports.length ? pk.transports : undefined
        }));
      }
    }

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'preferred',
      allowCredentials
    });

    const challengeToken = signChallenge({
      type: 'passkey-auth',
      challenge: options.challenge,
      rpID
    });

    res.json({ options, challengeToken });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/passkey/login-verify — verify fingerprint/passkey and sign JWT
router.post('/login-verify', async (req, res, next) => {
  try {
    const { response, challengeToken } = req.body;
    if (!response || !response.id || !challengeToken) {
      return res.status(400).json({ message: 'Missing passkey login data' });
    }

    let decoded;
    try {
      decoded = verifyChallenge(challengeToken);
    } catch {
      return res.status(400).json({ message: 'Passkey session expired. Please try again.' });
    }

    if (decoded.type !== 'passkey-auth') {
      return res.status(400).json({ message: 'Invalid passkey challenge' });
    }

    const user = await User.findOne({ 'passkeys.credentialID': response.id });
    if (!user) {
      return res.status(401).json({
        message: 'No account found for this passkey. Login with password and enable Passkey in Settings.'
      });
    }

    const passkey = user.passkeys.find((pk) => pk.credentialID === response.id);
    if (!passkey) {
      return res.status(401).json({ message: 'Passkey not found' });
    }

    const { origin, rpID } = getRpConfig(req);
    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: decoded.challenge,
      expectedOrigin: origin,
      expectedRPID: decoded.rpID || rpID,
      credential: {
        id: passkey.credentialID,
        publicKey: new Uint8Array(Buffer.from(passkey.publicKey, 'base64url')),
        counter: passkey.counter || 0,
        transports: passkey.transports && passkey.transports.length ? passkey.transports : undefined
      },
      requireUserVerification: false
    });

    if (!verification.verified) {
      return res.status(401).json({ message: 'Passkey verification failed' });
    }

    passkey.counter = verification.authenticationInfo.newCounter;
    await user.save();

    res.json({
      token: signToken(user._id),
      user: publicUser(user),
      message: 'Signed in with Passkey'
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/passkey/:id — remove a saved passkey
router.delete('/:id', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    user.passkeys = (user.passkeys || []).filter(
      (pk) => String(pk._id) !== String(req.params.id)
    );
    await user.save();
    res.json({
      message: 'Passkey removed',
      passkeys: user.passkeys.map((p) => ({
        id: p._id,
        name: p.name,
        deviceType: p.deviceType,
        backedUp: p.backedUp,
        createdAt: p.createdAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

