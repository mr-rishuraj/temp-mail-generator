import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import inboxRoutes from './routes/inbox.js';
import { startCleanupJob } from './cleanup.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', domain: process.env.MAIL_DOMAIN });
});

app.use('/api/inboxes', inboxRoutes);

app.listen(PORT, () => {
  console.log(`[api] mpMail API running on http://localhost:${PORT}`);
  startCleanupJob();
});
