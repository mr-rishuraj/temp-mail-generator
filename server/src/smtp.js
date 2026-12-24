import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';
import { supabase } from './supabase.js';

async function findActiveInboxByAddress(address) {
  const { data, error } = await supabase
    .from('inboxes')
    .select('id, address, expires_at')
    .eq('address', address.toLowerCase())
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error) throw error;
  return data;
}

export function startSmtpServer() {
  const port = Number(process.env.SMTP_PORT) || 2525;

  const server = new SMTPServer({
    // Incoming mail delivery does not require SMTP authentication
    authOptional: true,
    // Limit incoming email size to 2 MB
    size: 2 * 1024 * 1024,
    disabledCommands: ['STARTTLS'],

    // 1. Validate that the recipient inbox exists and is still active
    async onRcptTo(address, session, callback) {
      try {
        const recipient = address.address.toLowerCase();
        const inbox = await findActiveInboxByAddress(recipient);

        if (!inbox) {
          const err = new Error(`Mailbox not found or expired: ${recipient}`);
          err.responseCode = 550;
          return callback(err);
        }

        callback();
      } catch (err) {
        console.error('[smtp] onRcptTo error:', err.message);
        const serverErr = new Error('Temporary server error');
        serverErr.responseCode = 451;
        callback(serverErr);
      }
    },

    // 2. Parse raw MIME email stream and persist to Supabase
    async onData(stream, session, callback) {
      try {
        const parsed = await simpleParser(stream);

        const fromAddress =
          parsed.from?.text || session.envelope.mailFrom?.address || 'unknown@sender';
        const subject = parsed.subject || '(No Subject)';
        const textBody = parsed.text || null;
        // mailparser sets parsed.html to `false` when no HTML part is present
        const htmlBody = typeof parsed.html === 'string' ? parsed.html : null;

        const recipients = [
          ...new Set(session.envelope.rcptTo.map((r) => r.address.toLowerCase())),
        ];

        for (const toAddress of recipients) {
          const inbox = await findActiveInboxByAddress(toAddress);
          if (!inbox) continue;

          const { error } = await supabase.from('emails').insert({
            inbox_id: inbox.id,
            from_address: fromAddress,
            to_address: toAddress,
            subject,
            text_body: textBody,
            html_body: htmlBody,
          });

          if (error) {
            console.error('[smtp] Failed to save email:', error.message);
          } else {
            console.log(`[smtp] Received email for ${toAddress}: "${subject}"`);
          }
        }

        callback();
      } catch (err) {
        console.error('[smtp] onData error:', err.message);
        callback(err);
      }
    },
  });

  server.on('error', (err) => {
    console.error('[smtp] Server error:', err.message);
  });

  server.listen(port, () => {
    console.log(`[smtp] Temp-Mail Generator SMTP server listening on port ${port}`);
  });

  return server;
}
