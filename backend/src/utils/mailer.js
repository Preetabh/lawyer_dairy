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

function buildOtpEmailContent({ name, otp, expiresMinutes }) {
  const safeName = (name || 'Advocate').replace(/[<>]/g, '');
  const subject = `${otp} — CourtRegister by digenttech Password Reset OTP`;

  const text = [
    'CourtRegister by digenttech — Advocate Diary & Handbook',
    '--------------------------------------------------------',
    '',
    `Hello ${safeName},`,
    '',
    `Your 6-digit OTP to reset your CourtRegister password is: ${otp}`,
    `This OTP is valid for ${expiresMinutes} minutes. Do not share it with anyone.`,
    '',
    'If you did not request a password reset, please ignore this email.',
    '',
    `नमस्ते ${safeName},`,
    `CourtRegister पासवर्ड रीसेट करने के लिए आपका 6 अंकों का OTP है: ${otp}`,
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
                        width="64"
                        height="64"
                        style="display:block;width:64px;height:64px;border-radius:14px;border:2px solid #C9A24B;background-color:#F6F0E1;"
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
                <p style="margin:0 0 8px;font-size:16px;font-weight:600;line-height:1.5;color:#1B2A4A;">
                  Hello ${safeName},
                </p>
                <p style="margin:0 0 20px;font-size:15px;font-weight:400;line-height:1.5;color:#4B5563;">
                  We received a request to reset your CourtRegister password. Use the verification code below to continue:
                </p>

                <!-- Prominent OTP Box -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px;">
                  <tr>
                    <td align="center" style="background-color:#F3F5FA;border:1px solid #C9A24B;border-radius:10px;padding:18px 14px;">
                      <div style="font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#4B5563;margin-bottom:6px;">
                        One-Time Password (OTP)
                      </div>
                      <div style="font-size:32px;font-weight:600;letter-spacing:10px;color:#1B2A4A;font-variant-numeric:tabular-nums;padding-left:10px;">
                        ${otp}
                      </div>
                      <div style="font-size:13px;font-weight:400;color:#4B5563;margin-top:8px;">
                        Valid for <strong style="font-weight:600;color:#1B2A4A;">${expiresMinutes} minutes</strong>
                      </div>
                    </td>
                  </tr>
                </table>

                <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#B91C1C;background-color:#FEF2F2;border:1px solid #FECACA;border-radius:8px;padding:10px 12px;">
                  Security notice: Never share this OTP with anyone. If you did not request this reset, you can safely ignore this email.
                </p>

                <!-- Hindi Section -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top:1px solid #E5E7EB;margin-top:16px;padding-top:14px;">
                  <tr>
                    <td style="padding-top:14px;font-family:'Noto Sans Devanagari',Arial,sans-serif;font-size:13px;line-height:1.7;color:#4B5563;">
                      नमस्ते ${safeName},<br />
                      पासवर्ड रीसेट करने के लिए आपका 6 अंकों का OTP <strong style="font-weight:600;color:#1B2A4A;">${otp}</strong> है। यह <strong style="font-weight:600;color:#1B2A4A;">${expiresMinutes} मिनट</strong> तक मान्य है। इसे किसी के साथ साझा न करें।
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

async function sendPasswordResetOtpEmail({ to, name, otp, expiresMinutes = 10 }) {
  if (!isMailerConfigured()) {
    const err = new Error(
      'Email OTP service is not configured yet. Set BREVO_API_KEY and BREVO_SENDER_EMAIL (or SMTP_USER and SMTP_PASS) in backend/.env.'
    );
    err.status = 503;
    throw err;
  }

  const content = buildOtpEmailContent({ name, otp, expiresMinutes });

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

module.exports = { isMailerConfigured, isBrevoConfigured, sendPasswordResetOtpEmail };
