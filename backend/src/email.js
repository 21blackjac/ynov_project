const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (transporter) return transporter;

  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    MAIL_FROM
  } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !MAIL_FROM) {
    console.warn(
      '[email] SMTP is not fully configured (SMTP_HOST/SMTP_PORT/MAIL_FROM). ' +
        'Password reset emails will be logged to the console instead of being sent.'
    );
    return null;
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER && SMTP_PASS ? { user: SMTP_USER, pass: SMTP_PASS } : undefined
  });

  return transporter;
}

async function sendPasswordResetEmail(to, resetUrl) {
  const from = process.env.MAIL_FROM || 'no-reply@example.com';
  const t = getTransporter();

  const subject = 'Reset your password';
  const text = `You requested a password reset.\n\nOpen this link to choose a new password:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`;
  const html = `<p>You requested a password reset.</p>
<p><a href="${resetUrl}">Click here to reset your password</a></p>
<p>If you did not request this, you can ignore this email.</p>`;

  if (!t) {
    console.log('[email] Password reset link for %s: %s', to, resetUrl);
    return;
  }

  await t.sendMail({
    from,
    to,
    subject,
    text,
    html
  });
}

module.exports = {
  sendPasswordResetEmail
};

