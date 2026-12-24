import 'dotenv/config';
import nodemailer from 'nodemailer';

const toAddress = process.argv[2];
const customSubject = process.argv[3];

if (!toAddress) {
  console.error('Usage: node scripts/sendTestEmail.js <recipient@domain> [subject]');
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: '127.0.0.1',
  port: Number(process.env.SMTP_PORT) || 2525,
  secure: false,
  ignoreTLS: true,
});

const code = Math.floor(100000 + Math.random() * 900000);
const subject = customSubject || `Your verification code is ${code}`;

const info = await transporter.sendMail({
  from: '"Acme Security" <noreply@acme.example>',
  to: toAddress,
  subject,
  text: `Hi!\n\nYour Temp-Mail Generator verification code is: ${code}\n\nThis code expires in 10 minutes. If you did not request this, you can safely ignore this email.`,
  html: `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <h2 style="margin: 0 0 12px; font-size: 20px;">Verify your account</h2>
      <p style="margin: 0 0 16px; color: #475569; line-height: 1.5;">
        Use the one-time verification code below to finish signing in:
      </p>
      <div style="background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 16px;">
        <span style="font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0f172a;">
          ${code}
        </span>
      </div>
      <p style="margin: 0; font-size: 13px; color: #64748b;">
        Sent via Temp-Mail Generator local SMTP test script.
      </p>
    </div>
  `,
});

console.log(`Email sent to ${toAddress}! Message ID: ${info.messageId}`);
