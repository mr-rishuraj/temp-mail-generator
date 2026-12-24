import crypto from 'crypto';
import { Router } from 'express';
import nodemailer from 'nodemailer';
import { supabase } from '../supabase.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

const ADJECTIVES = ['swift', 'quiet', 'bright', 'calm', 'crisp', 'lucky', 'bold', 'neat'];
const NOUNS = ['fox', 'owl', 'pine', 'wave', 'spark', 'cloud', 'mint', 'hawk'];

const createInboxLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many inboxes created from this IP. Please wait a few minutes.',
});

const testEmailLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 20,
  message: 'Too many test emails sent. Please wait a moment.',
});

function generateEmailAddress() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const suffix = crypto.randomBytes(2).toString('hex'); // 4 random hex characters
  const domain = process.env.MAIL_DOMAIN || 'gigachad.local';
  return `${adj}-${noun}-${suffix}@${domain}`.toLowerCase();
}

function getExpiryDate() {
  const ttlMinutes = Number(process.env.INBOX_TTL_MINUTES) || 10;
  return new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
}

async function getAuthorizedInbox(id, token) {
  if (!token) return { error: 'Missing x-inbox-token header', status: 401 };

  const { data: inbox, error } = await supabase
    .from('inboxes')
    .select('id, address, token, created_at, expires_at')
    .eq('id', id)
    .maybeSingle();

  if (error) return { error: error.message, status: 500 };
  if (!inbox) return { error: 'Inbox not found', status: 404 };
  if (inbox.token !== token) return { error: 'Invalid inbox token', status: 403 };

  if (new Date(inbox.expires_at) <= new Date()) {
    return { error: 'Inbox has expired', status: 410 };
  }

  return { inbox };
}

function buildSampleEmail(toAddress) {
  const code = Math.floor(100000 + Math.random() * 900000);
  const templates = [
    {
      from: '"Acme Security" <noreply@acme.example>',
      subject: `Your verification code is ${code}`,
      text: `Hi there,\n\nYour one-time verification code is ${code}.\nIt expires in 10 minutes.\n\nIf you didn't request this, you can safely ignore this message.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
          <h2 style="margin: 0 0 12px; font-size: 20px;">Verify your sign-in</h2>
          <p style="margin: 0 0 16px; color: #475569; line-height: 1.6;">
            Enter the 6-digit code below to confirm your temporary email address <strong>${toAddress}</strong>:
          </p>
          <div style="background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; text-align: center; margin-bottom: 18px;">
            <span style="font-family: ui-monospace, monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0f172a;">${code}</span>
          </div>
          <p style="margin: 0; font-size: 13px; color: #64748b;">This code is valid for 10 minutes.</p>
        </div>
      `,
    },
    {
      from: '"CloudPulse Team" <hello@cloudpulse.example>',
      subject: 'Welcome to CloudPulse — confirm your trial',
      text: `Welcome aboard!\n\nThanks for trying CloudPulse with ${toAddress}.\nYour 14-day sandbox is ready to explore.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
          <h2 style="margin: 0 0 10px; font-size: 20px;">Welcome to CloudPulse</h2>
          <p style="margin: 0 0 16px; color: #475569; line-height: 1.6;">
            Thanks for signing up with <strong>${toAddress}</strong>. Your temporary sandbox environment is provisioned and ready.
          </p>
          <ul style="padding-left: 20px; color: #334155; line-height: 1.7; margin-bottom: 18px;">
            <li>Instant disposable inbox testing</li>
            <li>Zero spam on your personal email</li>
            <li>Automatic cleanup after expiration</li>
          </ul>
          <a href="https://example.com" target="_blank" rel="noopener noreferrer" style="display: inline-block; background: #0f172a; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; font-size: 14px;">
            Open Dashboard
          </a>
        </div>
      `,
    },
    {
      from: '"GitForge Alerts" <notifications@gitforge.example>',
      subject: '[Action Required] New login detected',
      text: `We noticed a new sign-in for ${toAddress} from macOS Chrome.\nReference ID: #${code}.\nIf this was you, no action is needed.`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
          <div style="background: #fef3c7; border: 1px solid #fde68a; color: #92400e; padding: 10px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; margin-bottom: 16px;">
            Security Notification · Ref #${code}
          </div>
          <h2 style="margin: 0 0 10px; font-size: 19px;">New login detected</h2>
          <p style="margin: 0 0 12px; color: #475569; line-height: 1.6;">
            A new session was started for <strong>${toAddress}</strong> on macOS (Chrome).
          </p>
          <p style="margin: 0; font-size: 13px; color: #64748b;">
            If this was you, you can safely dismiss this alert.
          </p>
        </div>
      `,
    },
  ];

  return templates[Math.floor(Math.random() * templates.length)];
}

// 1. Create a new temporary inbox
router.post('/', createInboxLimiter, async (req, res) => {
  const address = generateEmailAddress();
  const token = crypto.randomBytes(24).toString('hex');
  const expires_at = getExpiryDate();

  const { data, error } = await supabase
    .from('inboxes')
    .insert({ address, token, expires_at })
    .select('id, address, token, created_at, expires_at')
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  res.status(201).json(data);
});

// 2. Get all emails in an inbox
router.get('/:id/emails', async (req, res) => {
  const token = req.header('x-inbox-token');
  const auth = await getAuthorizedInbox(req.params.id, token);

  if (auth.error) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const { data: emails, error } = await supabase
    .from('emails')
    .select('id, from_address, to_address, subject, text_body, html_body, received_at')
    .eq('inbox_id', auth.inbox.id)
    .order('received_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  const { token: _hidden, ...publicInbox } = auth.inbox;
  res.json({ inbox: publicInbox, emails });
});

// 3. Delete a single email from an inbox
router.delete('/:id/emails/:emailId', async (req, res) => {
  const token = req.header('x-inbox-token');
  const auth = await getAuthorizedInbox(req.params.id, token);

  if (auth.error) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const { error } = await supabase
    .from('emails')
    .delete()
    .eq('id', req.params.emailId)
    .eq('inbox_id', auth.inbox.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  res.json({ deleted: true });
});

// 4. Send a sample test email via the local SMTP server (exercises the real SMTP pipeline)
router.post('/:id/test-email', testEmailLimiter, async (req, res) => {
  const token = req.header('x-inbox-token');
  const auth = await getAuthorizedInbox(req.params.id, token);

  if (auth.error) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const transporter = nodemailer.createTransport({
    host: '127.0.0.1',
    port: Number(process.env.SMTP_PORT) || 2525,
    secure: false,
    ignoreTLS: true,
  });

  const sample = buildSampleEmail(auth.inbox.address);

  try {
    const info = await transporter.sendMail({
      from: sample.from,
      to: auth.inbox.address,
      subject: sample.subject,
      text: sample.text,
      html: sample.html,
    });

    res.status(201).json({ sent: true, messageId: info.messageId, subject: sample.subject });
  } catch (err) {
    console.error('[api] Failed to send test email via SMTP:', err.message);
    res.status(500).json({ error: 'Failed to deliver test email to SMTP server' });
  }
});

// 5. Extend inbox expiration
router.post('/:id/extend', async (req, res) => {
  const token = req.header('x-inbox-token');
  const auth = await getAuthorizedInbox(req.params.id, token);

  if (auth.error) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const newExpiry = getExpiryDate();
  const { data, error } = await supabase
    .from('inboxes')
    .update({ expires_at: newExpiry })
    .eq('id', auth.inbox.id)
    .select('id, address, created_at, expires_at')
    .single();

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  res.json(data);
});

// 6. Delete an inbox immediately
router.delete('/:id', async (req, res) => {
  const token = req.header('x-inbox-token');
  const auth = await getAuthorizedInbox(req.params.id, token);

  if (auth.error) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const { error } = await supabase
    .from('inboxes')
    .delete()
    .eq('id', auth.inbox.id);

  if (error) {
    return res.status(500).json({ error: error.message });
  }

  res.json({ deleted: true });
});

export default router;
