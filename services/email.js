const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const host = (process.env.EMAIL_SMTP_HOST || '').trim();
  const port = Number(process.env.EMAIL_SMTP_PORT || 587);
  const user = (process.env.EMAIL_SMTP_USER || '').trim();
  const pass = (process.env.EMAIL_SMTP_PASS || '').trim();

  if (!host || !user || !pass) {
    console.warn('Email SMTP env not fully configured. Emails will be no-op.');
    transporter = null;
    return null;
  }

  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return transporter;
}

/**
 * Send an email. If SMTP is not configured, logs a warning and resolves.
 * @param {string} to
 * @param {string} subject
 * @param {string} text
 * @param {string} html
 */
async function sendEmail(to, subject, text, html) {
  const t = getTransporter();
  if (!t) {
    console.warn(`[email] to=${to} subject=${subject} (SMTP not configured; skipping)`);
    return;
  }

  const from = (process.env.EMAIL_FROM || 'senharshit@gmail.com').trim();

  await t.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}

module.exports = { sendEmail };