import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import inboxRoutes from './routes/inbox.js';
import { startCleanupJob } from './cleanup.js';
import { startSmtpServer } from './smtp.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'Temp-Mail Generator',
    domain: process.env.MAIL_DOMAIN || 'gigachad.local',
    ttlMinutes: Number(process.env.INBOX_TTL_MINUTES) || 10,
  });
});

app.use('/api/inboxes', inboxRoutes);

// Global JSON error handler
app.use((err, req, res, _next) => {
  console.error('[api] Unhandled error:', err);
  res.status(err.status || 500).json({ error: 'Internal server error' });
});

const httpServer = app.listen(PORT, () => {
  console.log(`[api] Temp-Mail Generator API running on http://localhost:${PORT}`);
});

const cleanupTimer = startCleanupJob();
const smtpServer = startSmtpServer();

function shutdown(signal) {
  console.log(`\n[server] Received ${signal}, shutting down gracefully...`);
  clearInterval(cleanupTimer);
  smtpServer.close(() => {
    console.log('[smtp] SMTP server closed');
  });
  httpServer.close(() => {
    console.log('[api] HTTP server closed');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
