const nodemailer = require('nodemailer');

const BRAND_LOGO_URL =
  'https://res.cloudinary.com/kllqslqk/image/upload/v1798472780/courtregister/brand/courtregister-logo-email.png';

function formatSenderName(raw) {
  const base = (raw || 'CourtRegister').trim();
  return /digenttech/i.test(base) ? base : `${base} by digenttech`;
}

function getBrevoConfig() {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER || '').trim();
  const senderName = formatSenderName(process.env.BREVO_SENDER_NAME);
  return { apiKey, senderEmail, senderName };
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secure =
    typeof process.env.SMTP_SECURE === 'string'
      ? process.env.SMTP_SECURE.toLowerCase() === 'true'
      : port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const rawPass = (process.env.SMTP_PASS || '').trim();
  const pass = host.includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;
  const from = (
    process.env.SMTP_FROM || (user ? `CourtRegister by digenttech <${user}>` : '')
  ).trim();
  return { host, port, secure, user, pass, from };
}

function isBrevoConfigured() {
  const { apiKey, senderEmail } = getBrevoConfig();
  return Boolean(apiKey && senderEmail);
}

function isSmtpConfigured() {
  const { user, pass } = getSmtpConfig();
  return Boolean(user && pass);
}

function isMailerConfigured() {
  return isBrevoConfigured() || isSmtpConfigured();
}

function buildOtpEmailContent({ name, otp, expiresMinutes, purpose = 'reset' }) {
  const safeName = (name || 'Advocate').replace(/[<>]/g, '');
  const isSignup = purpose === 'signup';
  // Leading 6 digits + "verification code" helps Gmail/Android show a native "Copy OTP" button
  const subject = isSignup
    ? `${otp} is your CourtRegister verification code`
    : `${otp} is your CourtRegister password reset code`;

  const introEn = isSignup
    ? 'Welcome to CourtRegister! Use the 6-digit verification code below to verify your email address and create your account:'
    : 'We received a request to reset your CourtRegister password. Use the verification code below to continue:';

  const labelEn = isSignup ? 'Email Verification Code (OTP)' : 'One-Time Password (OTP)';

  const noteEn = isSignup
    ? 'Security notice: Never share this code with anyone. If you did not try to create a CourtRegister account, you can safely ignore this email.'
    : 'Security notice: Never share this OTP with anyone. If you did not request this reset, you can safely ignore this email.';

  const hindiLine = isSignup
    ? `CourtRegister पर अपना ईमेल सत्यापित करके नया खाता बनाने के लिए आपका 6 अंकों का OTP <strong style="font-weight:600;color:#1B2A4A;">${otp}</strong> है। यह <strong style="font-weight:600;color:#1B2A4A;">${expiresMinutes} मिनट</strong> तक मान्य है। इसे किसी के साथ साझा न करें।`
    : `पासवर्ड रीसेट करने के लिए आपका 6 अंकों का OTP <strong style="font-weight:600;color:#1B2A4A;">${otp}</strong> है। यह <strong style="font-weight:600;color:#1B2A4A;">${expiresMinutes} मिनट</strong> तक मान्य है। इसे किसी के साथ साझा न करें।`;

  const text = [
    'CourtRegister by digenttech — Advocate Diary & Handbook',
    '--------------------------------------------------------',
    '',
    `Hello ${safeName},`,
    '',
    isSignup
      ? 'Your verification code to create your CourtRegister account is:'
      : 'Your verification code to reset your CourtRegister password is:',
    '',
    otp,
    '',
    `Valid for ${expiresMinutes} minutes. Do not share it with anyone.`,
    '',
    isSignup
      ? 'If you did not try to sign up, please ignore this email.'
      : 'If you did not request a password reset, please ignore this email.',
    '',
    `नमस्ते ${safeName},`,
    isSignup
      ? `CourtRegister खाता बनाने के लिए आपका ईमेल सत्यापन OTP है: ${otp}`
      : `CourtRegister पासवर्ड रीसेट करने के लिए आपका 6 अंकों का OTP है: ${otp}`,
    `यह OTP ${expiresMinutes} मिनट तक मान्य है। इसे किसी के साथ साझा न करें।`,
    '',
    '— CourtRegister by digenttech'
  ].join('\n');

  const html = `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>CourtRegister by digenttech — OTP</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F8F7F4;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1F2937;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8F7F4;padding:28px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:480px;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(27,42,74,0.08);">
            <!-- Navy Brand Header with Crisp CourtRegister Crest -->
            <tr>
              <td align="center" style="background-color:#1B2A4A;padding:28px 24px 22px;border-bottom:4px solid #C9A24B;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td align="center" style="padding-bottom:12px;">
                      <img
                        src="${BRAND_LOGO_URL}"
                        alt="CourtRegister Logo"
                        width="72"
                        height="72"
                        style="display:block;width:72px;height:72px;border-radius:16px;border:2px solid #C9A24B;background-color:#F6F0E1;"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="font-size:22px;font-weight:600;line-height:1.25;color:#FFFFFF;letter-spacing:-0.02em;">
                      CourtRegister
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="font-size:13px;font-weight:400;line-height:1.4;color:#E5E7EB;padding-top:3px;">
                      Advocate Diary &amp; Handbook
                    </td>
                  </tr>
                  <tr>
                    <td align="center" style="padding-top:10px;">
                      <span style="display:inline-block;background-color:#24375E;border:1px solid rgba(201,162,75,0.55);color:#C9A24B;font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;padding:4px 12px;border-radius:999px;">
                        by digenttech
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Body -->
            <tr>
              <td style="padding:28px 26px 22px;">
                <!-- Sender Identity Strip with Logo (Profile Badge) -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px;border-bottom:1px solid #E5E7EB;padding-bottom:14px;">
                  <tr>
                    <td width="40" valign="middle">
                      <img
                        src="${BRAND_LOGO_URL}"
                        alt="CourtRegister"
                        width="34"
                        height="34"
                        style="display:block;width:34px;height:34px;border-radius:8px;border:1px solid #C9A24B;"
                      />
                    </td>
                    <td valign="middle" style="padding-left:10px;">
                      <div style="font-size:14px;font-weight:600;color:#1B2A4A;line-height:1.25;">
                        CourtRegister <span style="font-weight:400;color:#4B5563;">by DigentTech</span>
                      </div>
                      <div style="font-size:12px;color:#4B5563;line-height:1.3;">
                        Verified Security Mail
                      </div>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 8px;font-size:16px;font-weight:600;line-height:1.5;color:#1B2A4A;">
                  Hello ${safeName},
                </p>
                <p style="margin:0 0 20px;font-size:15px;font-weight:400;line-height:1.5;color:#4B5563;">
                  ${introEn}
                </p>

                <!-- Prominent Tap-to-Select & Copy OTP Box -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px;">
                  <tr>
                    <td align="center" style="background-color:#F3F5FA;border:1px solid #DCE1EA;border-radius:12px;padding:20px 14px;">
                      <div style="font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#4B5563;margin-bottom:10px;">
                        ${labelEn}
                      </div>
                      <div style="display:inline-block;background-color:#FFFFFF;border:1.5px dashed #C9A24B;border-radius:10px;padding:12px 22px 12px 30px;font-family:'SFMono-Regular',Consolas,'Courier New',monospace;font-size:32px;font-weight:600;letter-spacing:8px;color:#1B2A4A;font-variant-numeric:tabular-nums;user-select:all;-webkit-user-select:all;-moz-user-select:all;cursor:pointer;">${otp}</div>
                      <div style="margin-top:12px;">
                        <span style="display:inline-block;background-color:#1B2A4A;color:#C9A24B;font-size:12px;font-weight:600;padding:6px 14px;border-radius:999px;letter-spacing:0.02em;">
                          Copy Code · Tap OTP above to select all
                        </span>
                      </div>
                      <div style="font-size:13px;font-weight:400;color:#4B5563;margin-top:10px;">
                        Valid for <strong style="font-weight:600;color:#1B2A4A;">${expiresMinutes} minutes</strong>
                      </div>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#B91C1C;background-color:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:10px 12px;">
                  ${noteEn}
                </p>

                <!-- Hindi Section -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #E5E7EB;margin-top:16px;padding-top:14px;">
                  <tr>
                    <td style="padding-top:14px;font-family:'Noto Sans Devanagari',Arial,sans-serif;font-size:13px;line-height:1.7;color:#4B5563;">
                      नमस्ते ${safeName},<br />
                      ${hindiLine}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td align="center" style="background-color:#F8F7F4;border-top:1px solid #E5E7EB;padding:16px 24px;">
                <div style="font-size:13px;font-weight:600;color:#1B2A4A;">
                  CourtRegister <span style="font-weight:400;color:#4B5563;">· by</span> digenttech
                </div>
                <div style="font-size:12px;color:#4B5563;margin-top:3px;">
                  Advocate Diary &amp; Handbook · Secure Automated Email
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
  `.trim();

  return { subject, text, html };
}

async function sendViaBrevo({ to, name, subject, text, html }) {
  const { apiKey, senderEmail, senderName } = getBrevoConfig();
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to, name: name || 'Advocate' }],
      subject,
      textContent: text,
      htmlContent: html
    })
  });

  if (!res.ok) {
    let reason = `Brevo API error (${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) reason = data.message;
    } catch {
      // ignore parse failure
    }
    const err = new Error(reason);
    err.status = 502;
    throw err;
  }
}

async function sendOtpEmail({ to, name, otp, expiresMinutes = 10, purpose = 'reset' }) {
  if (!isMailerConfigured()) {
    const err = new Error(
      'Email OTP service is not configured yet. Set BREVO_API_KEY and BREVO_SENDER_EMAIL (or SMTP_USER and SMTP_PASS) in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  const content = buildOtpEmailContent({ name, otp, expiresMinutes, purpose });

  // Prefer Brevo REST API v3 when BREVO_API_KEY + BREVO_SENDER_EMAIL are set
  if (isBrevoConfigured()) {
    await sendViaBrevo({ to, name, ...content });
    return;
  }

  const cfg = getSmtpConfig();
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass
    }
  });

  await transporter.sendMail({
    from: cfg.from,
    to,
    subject: content.subject,
    text: content.text,
    html: content.html
  });
}

async function sendPasswordResetOtpEmail(args) {
  return sendOtpEmail({ ...args, purpose: 'reset' });
}

async function sendSignupVerificationOtpEmail(args) {
  return sendOtpEmail({ ...args, purpose: 'signup' });
}

module.exports = {
  isMailerConfigured,
  isBrevoConfigured,
  sendPasswordResetOtpEmail,
  sendSignupVerificationOtpEmail
};
