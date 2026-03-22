const nodemailer = require('nodemailer');

let transporter;

/** Gmail app passwords are 16 chars without spaces — strip spaces from pasted values. */
function normalizeSmtpPassword(pass) {
  if (typeof pass !== 'string') return '';
  return pass.replace(/\s/g, '');
}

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

  const port = Number(SMTP_PORT);
  const secure = port === 465;
  const pass = normalizeSmtpPassword(SMTP_PASS);

  if (/gmail\.com/i.test(SMTP_HOST) && (!SMTP_USER || !pass)) {
    console.warn(
      '[email] Gmail SMTP needs SMTP_USER + SMTP_PASS (Google App Password with 2FA).'
    );
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure,
    // Port 587: STARTTLS — helps Gmail / many providers
    ...(!secure ? { requireTLS: true } : {}),
    auth: SMTP_USER && pass ? { user: SMTP_USER, pass } : undefined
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

  const info = await t.sendMail({
    from,
    to,
    subject,
    text,
    html
  });
  // eslint-disable-next-line no-console
  console.log('[email] Password reset sent to %s messageId=%s', to, info.messageId);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * @param {string} to
 * @param {{
 *   orderId: number;
 *   customerName: string;
 *   customerAddress: string;
 *   totalAmount: number;
 *   items: Array<{ name: string; quantity: number; unit_price: number; line_total: number }>;
 * }} orderDetails
 */
async function sendOrderConfirmationEmail(to, orderDetails) {
  const from = process.env.MAIL_FROM || 'no-reply@example.com';
  const t = getTransporter();

  const {
    orderId,
    customerName,
    customerAddress,
    totalAmount,
    items
  } = orderDetails;

  const fmt = (n) =>
    Number(n) % 1 === 0 ? String(Number(n)) : Number(n).toFixed(2);

  const lines = items
    .map(
      (row) =>
        `${row.name} × ${row.quantity} @ ${fmt(row.unit_price)} DH = ${fmt(row.line_total)} DH`
    )
    .join('\n');

  const subject = `Order #${orderId} confirmed — thank you`;

  const text = `Hi ${customerName},\n\nThank you for your order.\n\nOrder #${orderId}\nTotal: ${fmt(totalAmount)} DH\n\nShipping address:\n${customerAddress}\n\nItems:\n${lines}\n\nYou will receive updates at this email address.\n`;

  const rowsHtml = items
    .map(
      (row) => `<tr>
  <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(row.name)}</td>
  <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${row.quantity}</td>
  <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${fmt(row.unit_price)} DH</td>
  <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${fmt(row.line_total)} DH</td>
</tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:system-ui,sans-serif;background:#f8fafc;padding:24px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;padding:28px;border:1px solid #e2e8f0;">
    <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">Thank you for your order</h1>
    <p style="margin:0 0 20px;color:#64748b;">Hi ${escapeHtml(customerName)}, here are your order details.</p>
    <p style="margin:0 0 8px;"><strong>Order #${orderId}</strong></p>
    <p style="margin:0 0 20px;color:#0f172a;font-size:18px;"><strong>Total: ${fmt(totalAmount)} DH</strong></p>
    <p style="margin:0 0 6px;font-size:13px;color:#64748b;">Shipping address</p>
    <p style="margin:0 0 20px;white-space:pre-wrap;">${escapeHtml(customerAddress)}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      <thead><tr>
        <th style="text-align:left;padding:8px;border-bottom:2px solid #cbd5e1;">Item</th>
        <th style="text-align:center;padding:8px;border-bottom:2px solid #cbd5e1;">Qty</th>
        <th style="text-align:right;padding:8px;border-bottom:2px solid #cbd5e1;">Unit</th>
        <th style="text-align:right;padding:8px;border-bottom:2px solid #cbd5e1;">Line</th>
      </tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <p style="margin:24px 0 0;font-size:13px;color:#94a3b8;">This is a confirmation of your purchase. Keep this email for your records.</p>
  </div>
</body></html>`;

  if (!t) {
    console.log('[email] Order confirmation for %s — order #%s:\n%s', to, orderId, text);
    return;
  }

  const info = await t.sendMail({
    from,
    to,
    subject,
    text,
    html
  });
  // eslint-disable-next-line no-console
  console.log(
    '[email] Order confirmation sent to %s order #%s messageId=%s',
    to,
    orderId,
    info.messageId
  );
}

module.exports = {
  sendPasswordResetEmail,
  sendOrderConfirmationEmail
};

