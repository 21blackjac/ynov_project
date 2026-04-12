const nodemailer = require('nodemailer');
const logger = require('./utils/logger');

let transporter;

/** Gmail app passwords are 16 chars without spaces — strip spaces from pasted values. */
function normalizeSmtpPassword(pass) {
  if (typeof pass !== 'string') return '';
  return pass.replace(/\s/g, '');
}

function getTransporter() {
  if (transporter) return transporter;

  const SMTP_HOST = typeof process.env.SMTP_HOST === 'string' ? process.env.SMTP_HOST.trim() : '';
  const SMTP_PORT = process.env.SMTP_PORT;
  const SMTP_USER = typeof process.env.SMTP_USER === 'string' ? process.env.SMTP_USER.trim() : '';
  const SMTP_PASS = process.env.SMTP_PASS;
  const MAIL_FROM = typeof process.env.MAIL_FROM === 'string' ? process.env.MAIL_FROM.trim() : '';

  if (!SMTP_HOST || !SMTP_PORT || !MAIL_FROM) {
    logger.warn(
      '[email] SMTP is not fully configured (SMTP_HOST/SMTP_PORT/MAIL_FROM). ' +
        'Password reset and contact notifications will not be sent.'
    );
    return null;
  }

  const port = Number(SMTP_PORT);
  const secure = port === 465;
  const pass = normalizeSmtpPassword(SMTP_PASS);

  if (/gmail\.com/i.test(SMTP_HOST) && (!SMTP_USER || !pass)) {
    logger.warn(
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

/** Absolute URL for <img src> in emails (many clients block relative URLs). */
function resolveProductImageUrlForEmail(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  const u = imageUrl.trim();
  if (!u) return null;
  if (/^https?:\/\//i.test(u)) return u;
  const base = String(
    process.env.FRONTEND_BASE_URL ||
      process.env.BACKEND_BASE_URL ||
      ''
  ).replace(/\/$/, '');
  if (base && u.startsWith('/')) return `${base}${u}`;
  return null;
}

/**
 * @param {string} to
 * @param {{
 *   orderId: number;
 *   customerName: string;
 *   customerAddress: string;
 *   totalAmount: number;
 *   items: Array<{
 *     name: string;
 *     quantity: number;
 *     unit_price: number;
 *     line_total: number;
 *     image_url?: string | null;
 *   }>;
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

  const brandName = (process.env.STORE_NAME || 'My Shop').trim() || 'My Shop';
  const fmt = (n) =>
    Number(n) % 1 === 0 ? String(Number(n)) : Number(n).toFixed(2);

  const lines = items
    .map(
      (row) =>
        `${row.name} × ${row.quantity} @ ${fmt(row.unit_price)} DH = ${fmt(row.line_total)} DH`
    )
    .join('\n');

  const subject = `Order #${orderId} confirmed — thank you`;

  const text = `Hi ${customerName},\n\nThank you for your order from ${brandName}.\n\nOrder #${orderId}\nTotal: ${fmt(totalAmount)} DH\n\nShipping address:\n${customerAddress}\n\nItems:\n${lines}\n\nThis email confirms your purchase. Keep it for your records.\n`;

  const itemRowsHtml = items
    .map((row, index) => {
      const absImg = resolveProductImageUrlForEmail(row.image_url);
      const thumb = absImg
        ? `<img src="${escapeHtml(absImg)}" alt="" width="80" height="80" style="display:block;width:80px;height:80px;border-radius:12px;object-fit:cover;border:1px solid #e2e8f0;background:#f1f5f9;" />`
        : `<table role="presentation" cellpadding="0" cellspacing="0" style="width:80px;height:80px;border-radius:12px;background:#e2e8f0;border:1px solid #cbd5e1;"><tr><td align="center" valign="middle" style="font-size:28px;color:#94a3b8;">&#128230;</td></tr></table>`;
      const topBorder = index > 0 ? 'border-top:1px solid #f1f5f9;' : '';
      return `<tr>
  <td colspan="3" style="padding:20px 0;${topBorder}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        <td width="88" valign="top" style="padding-right:16px;">${thumb}</td>
        <td valign="middle" style="font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
          <p style="margin:0 0 6px;font-size:16px;font-weight:700;color:#0f172a;line-height:1.35;">${escapeHtml(row.name)}</p>
          <p style="margin:0;font-size:13px;color:#64748b;line-height:1.5;">Qty <strong style="color:#334155;">${row.quantity}</strong> &nbsp;&middot;&nbsp; ${fmt(row.unit_price)} DH each</p>
        </td>
        <td valign="middle" align="right" style="font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;white-space:nowrap;padding-left:12px;">
          <p style="margin:0;font-size:17px;font-weight:700;color:#0f172a;">${fmt(row.line_total)} <span style="font-size:13px;font-weight:600;color:#64748b;">DH</span></p>
        </td>
      </tr>
    </table>
  </td>
</tr>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order #${orderId}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2ff;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#ffffff;opacity:0;">
    Order #${orderId} — ${fmt(totalAmount)} DH total. ${escapeHtml(customerName)}, thank you for your purchase.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef2ff;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-collapse:separate;">
          <tr>
            <td style="background-color:#4f46e5;background-image:linear-gradient(135deg,#4f46e5 0%,#2563eb 55%,#1d4ed8 100%);border-radius:16px 16px 0 0;padding:28px 28px 24px;">
              <p style="margin:0 0 4px;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:rgba(255,255,255,0.85);">${escapeHtml(brandName)}</p>
              <h1 style="margin:0;font-size:24px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;line-height:1.25;">Thank you for your order</h1>
              <p style="margin:12px 0 0;font-size:15px;line-height:1.5;color:rgba(255,255,255,0.92);">Hi ${escapeHtml(customerName)}, we&rsquo;ve received your payment and are preparing your order.</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:0 28px 8px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:-18px;">
                <tr>
                  <td align="center">
                    <div style="display:inline-block;background:#ffffff;border:1px solid #e0e7ff;border-radius:999px;padding:10px 20px;box-shadow:0 10px 25px rgba(15,23,42,0.08);">
                      <span style="font-size:13px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;">Order</span>
                      <span style="font-size:15px;font-weight:800;color:#4f46e6;margin-left:8px;">#${orderId}</span>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:8px 28px 24px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:14px;background:linear-gradient(135deg,#f8fafc 0%,#f1f5f9 100%);border:1px solid #e2e8f0;">
                <tr>
                  <td style="padding:20px 22px;">
                    <p style="margin:0 0 4px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Order total</p>
                    <p style="margin:0;font-size:28px;font-weight:800;letter-spacing:-0.03em;color:#0f172a;">${fmt(totalAmount)} <span style="font-size:18px;font-weight:700;color:#64748b;">DH</span></p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:0 28px 8px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <p style="margin:0 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Your items</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:0 28px 8px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${itemRowsHtml}</table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:16px 28px 28px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;border-bottom:1px solid #e0e7ff;border-radius:0 0 16px 16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Shipping address</p>
                    <p style="margin:0;font-size:14px;line-height:1.6;color:#0f172a;white-space:pre-wrap;">${escapeHtml(customerAddress)}</p>
                  </td>
                </tr>
              </table>
              <p style="margin:24px 0 0;font-size:12px;line-height:1.55;color:#94a3b8;text-align:center;">This message confirms your purchase from ${escapeHtml(brandName)}. Please keep this email for your records.</p>
              <p style="margin:12px 0 0;font-size:12px;line-height:1.55;color:#cbd5e1;text-align:center;">Questions? Reply to this email or contact us through our website.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  if (!t) {
    logger.warn(
      { to, orderId, items: items.length },
      '[email] Order confirmation not sent — configure SMTP_HOST, SMTP_PORT, MAIL_FROM, SMTP_USER, SMTP_PASS'
    );
    return;
  }

  /** Optional shop copy: ORDER_BCC_EMAIL only. Never BCCs CONTACT_NOTIFY_EMAIL or SMTP_USER. */
  const bccList = getOrderBccEmails(to);

  const mailOpts = {
    from,
    to,
    subject,
    text,
    html
  };
  if (bccList.length) {
    mailOpts.bcc = bccList;
  }

  const info = await t.sendMail(mailOpts);
  logger.info(
    { to, orderId, messageId: info.messageId, bcc: bccList.length ? bccList : undefined },
    '[email] Order confirmation sent'
  );
}

/**
 * BCC addresses for order confirmations (optional shop copy). Only ORDER_BCC_EMAIL is used —
 * not CONTACT_NOTIFY_EMAIL (used for contact form) and not SMTP_USER (sending account).
 */
function getOrderBccEmails(customerEmail) {
  const raw = String(process.env.ORDER_BCC_EMAIL ?? '');
  const cust = String(customerEmail || '').toLowerCase().trim();
  const smtpUser =
    typeof process.env.SMTP_USER === 'string'
      ? process.env.SMTP_USER.trim().toLowerCase()
      : '';
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(
      (e) =>
        e &&
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(e) &&
        e !== cust &&
        e !== smtpUser
    );
}

/**
 * Where to receive contact-form submissions. Set CONTACT_NOTIFY_EMAIL or we fall back to SMTP_USER / MAIL_FROM.
 */
function getContactNotifyRecipient() {
  const explicit = process.env.CONTACT_NOTIFY_EMAIL;
  if (explicit && String(explicit).trim()) return String(explicit).trim();
  if (process.env.SMTP_USER) return process.env.SMTP_USER;
  const raw = process.env.MAIL_FROM || '';
  const angle = raw.match(/<([^>]+)>/);
  if (angle) return angle[1].trim();
  const trimmed = raw.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(trimmed)) return trimmed;
  return null;
}

/**
 * @param {{ visitorName: string; visitorEmail: string; message: string }} payload
 */
async function sendContactFormNotification(payload) {
  const { visitorName, visitorEmail, message } = payload;
  const notifyTo = getContactNotifyRecipient();
  const from = process.env.MAIL_FROM || 'no-reply@example.com';
  const t = getTransporter();
  const brandName = (process.env.STORE_NAME || 'My Shop').trim() || 'My Shop';

  const subject = `[Contact] ${String(visitorName).slice(0, 80)} — ${visitorEmail}`;

  const text = `New message from your website contact form (${brandName}).

Name: ${visitorName}
Email: ${visitorEmail}

Message:
${message}

Reply directly to ${visitorEmail} to respond.
`;

  const safeName = escapeHtml(visitorName);
  const safeEmail = escapeHtml(visitorEmail);
  const safeMessage = escapeHtml(message);
  const previewText = `${safeName} sent a message via your contact form. Open this email to read and reply.`.slice(
    0,
    140
  );

  const replySubject = encodeURIComponent(`Re: Your message to ${brandName}`);
  const mailtoHref = `mailto:${encodeURIComponent(visitorEmail)}?subject=${replySubject}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>New contact — ${safeName}</title>
</head>
<body style="margin:0;padding:0;background-color:#eef2ff;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:#ffffff;opacity:0;">
    ${previewText}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef2ff;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-collapse:separate;">
          <tr>
            <td style="background-color:#4f46e5;background-image:linear-gradient(135deg,#4f46e5 0%,#2563eb 55%,#1d4ed8 100%);border-radius:16px 16px 0 0;padding:28px 28px 24px;">
              <p style="margin:0 0 4px;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:rgba(255,255,255,0.85);">${escapeHtml(brandName)}</p>
              <h1 style="margin:0;font-size:24px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;line-height:1.25;">New contact inquiry</h1>
              <p style="margin:12px 0 0;font-size:15px;line-height:1.5;color:rgba(255,255,255,0.92);">Someone reached out through your website contact form.</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:0 28px 8px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:-18px;">
                <tr>
                  <td align="center">
                    <div style="display:inline-block;background:#ffffff;border:1px solid #e0e7ff;border-radius:999px;padding:10px 20px;box-shadow:0 10px 25px rgba(15,23,42,0.08);">
                      <span style="font-size:13px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;">Website</span>
                      <span style="font-size:15px;font-weight:800;color:#4f46e6;margin-left:8px;">Contact</span>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:16px 28px 12px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <p style="margin:0 0 10px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Visitor</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;">Name</p>
                    <p style="margin:0 0 16px;font-size:16px;font-weight:700;color:#0f172a;line-height:1.35;">${safeName}</p>
                    <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#64748b;text-transform:uppercase;letter-spacing:0.06em;">Email</p>
                    <p style="margin:0;font-size:15px;line-height:1.45;">
                      <a href="mailto:${safeEmail}" style="color:#2563eb;text-decoration:none;font-weight:600;">${safeEmail}</a>
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:8px 28px 20px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <p style="margin:0 0 10px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Message</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;border:1px solid #e0e7ff;background:linear-gradient(180deg,#ffffff 0%,#f8fafc 100%);">
                <tr>
                  <td style="padding:20px 22px;border-left:4px solid #6366f1;">
                    <div style="margin:0;font-size:15px;line-height:1.65;color:#0f172a;white-space:pre-wrap;word-break:break-word;">${safeMessage}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="background-color:#ffffff;padding:0 28px 24px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;">
              <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:separate;">
                <tr>
                  <td style="border-radius:999px;background:linear-gradient(135deg,#4f46e5,#2563eb);">
                    <a href="${escapeHtml(mailtoHref)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">Reply to ${safeName}</a>
                  </td>
                </tr>
              </table>
              <p style="margin:18px 0 0;font-size:12px;line-height:1.55;color:#94a3b8;text-align:center;">Or use <strong style="color:#64748b;">Reply</strong> in your mail app — the visitor&rsquo;s address is set when possible.</p>
            </td>
          </tr>
          <tr>
            <td style="background-color:#ffffff;padding:8px 28px 28px;border-left:1px solid #e0e7ff;border-right:1px solid #e0e7ff;border-bottom:1px solid #e0e7ff;border-radius:0 0 16px 16px;">
              <p style="margin:0;font-size:12px;line-height:1.55;color:#cbd5e1;text-align:center;">This notification was sent because a form was submitted on your ${escapeHtml(brandName)} site.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  if (!t || !notifyTo) {
    // eslint-disable-next-line no-console
    console.log('[email] Contact form (configure SMTP + CONTACT_NOTIFY_EMAIL or SMTP_USER):\n%s', text);
    return;
  }

  /** Gmail: avoid replyTo === to when visitor uses the same inbox as the notify address */
  const mailOpts = {
    from,
    to: notifyTo,
    subject,
    text,
    html
  };
  const vis = String(visitorEmail || '').toLowerCase();
  const dest = String(notifyTo || '').toLowerCase();
  if (vis && vis !== dest) {
    mailOpts.replyTo = visitorEmail;
  }

  try {
    const info = await t.sendMail(mailOpts);
    // eslint-disable-next-line no-console
    console.log(
      '[email] Contact notification sent to %s (visitor %s) messageId=%s',
      notifyTo,
      visitorEmail,
      info.messageId
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(
      '[email] Contact sendMail failed:',
      err && err.message,
      err && err.response,
      err && err.responseCode
    );
    throw err;
  }
}

/**
 * Call once at startup. Verifies SMTP auth so misconfigured Gmail/App Password fails fast in logs.
 */
async function verifySmtpReady() {
  const t = getTransporter();
  if (!t) {
    logger.warn('[email] Contact/order/password emails disabled until SMTP_HOST, SMTP_PORT, MAIL_FROM are set.');
    return;
  }
  const notify = getContactNotifyRecipient();
  if (!notify) {
    logger.warn(
      '[email] Set CONTACT_NOTIFY_EMAIL (or SMTP_USER / MAIL_FROM) to receive contact form messages.'
    );
  }
  try {
    await t.verify();
    logger.info('[email] SMTP ready (contact notifications → %s)', notify || '(set CONTACT_NOTIFY_EMAIL)');
  } catch (err) {
    logger.error(
      { err: err && err.message, code: err && err.code },
      '[email] SMTP verify failed — check SMTP_USER/SMTP_PASS (Gmail: 16-char App Password, no spaces needed)'
    );
  }
}

module.exports = {
  sendPasswordResetEmail,
  sendOrderConfirmationEmail,
  sendContactFormNotification,
  verifySmtpReady
};

