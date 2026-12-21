import crypto from 'crypto';
import { Router } from 'express';
import { supabase } from '../supabase.js';

const router = Router();

const ADJECTIVES = ['swift', 'quiet', 'bright', 'calm', 'crisp', 'lucky', 'bold', 'neat'];
const NOUNS = ['fox', 'owl', 'pine', 'wave', 'spark', 'cloud', 'mint', 'hawk'];

function generateEmailAddress() {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const suffix = crypto.randomBytes(2).toString('hex'); // 4 random hex characters 
    const domain = process.env.MAIL_DOMAIN;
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

// creating a new temp inbox

router.post('/', async (req, res) => {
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

// get all mails in an inbox 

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
})

// 3. Extend inbox expiration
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

// 4. Delete an inbox immediately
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