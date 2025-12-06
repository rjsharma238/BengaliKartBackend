const twilio = require('twilio');

let twilioClient = null;

function getClient() {
  if (twilioClient) return twilioClient;

  const sid = (process.env.SMS_TWILIO_ACCOUNT_SID || '').trim();
  const token = (process.env.SMS_TWILIO_AUTH_TOKEN || '').trim();
  const from = (process.env.SMS_TWILIO_FROM || '').trim();

  if (!sid || !token || !from) {
    console.warn('SMS provider env not fully configured. SMS will be no-op.');
    return null;
  }

  twilioClient = twilio(sid, token);
  return twilioClient;
}

/**
 * Send an SMS. If Twilio is not configured, logs a warning and resolves.
 * @param {string} to E.164 format recommended (+91XXXXXXXXXX)
 * @param {string} body message
 */
async function sendSMS(to, body) {
  const client = getClient();
  const from = (process.env.SMS_TWILIO_FROM || '').trim();

  if (!client || !from) {
    console.warn(`[sms] to=${to} body="${body}" (SMS not configured; skipping)`);
    return;
  }
  await client.messages.create({ to, from, body });
}

module.exports = { sendSMS };