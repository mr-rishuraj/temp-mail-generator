# Temp-Mail Generator

A lightweight, fast, and responsive web application for generating disposable temporary email addresses and receiving incoming emails without registration. Each inbox automatically expires after a predefined TTL, permanently deleting the inbox and all associated emails.

## Architecture

```text
Sender / Test Script (SMTP :2525)
               │
               ▼
┌─────────────────────────────────┐
│  server/ (Node.js + Express 5)  │
│  ├─ Custom SMTP Server          │──► mailparser (MIME -> subject/text/html)
│  ├─ REST API + Rate Limiting    │◄──────┐
│  └─ Auto-Expiration Cleanup Job │───────┼──► Supabase (PostgreSQL)
└─────────────────────────────────┘       │    ├─ inboxes (expires_at, token)
               ▲                          │    └─ emails (ON DELETE CASCADE)
               │  REST API (:4000)        │
┌──────────────┴──────────────────┐       │
│  client/ (React + Vite + TW v4) │───────┘
└─────────────────────────────────┘
```

## Features

- **Instant Temporary Inboxes** — Generate unique disposable addresses without signing up.
- **Custom SMTP Receiver** — Built-in SMTP listener (`smtp-server` + `mailparser`) that rejects unknown/expired recipients at `RCPT TO` and parses plain-text & HTML emails.
- **Automatic Expiration** — Periodic cleanup job deletes expired inboxes, with PostgreSQL `ON DELETE CASCADE` wiping all associated emails.
- **Token-Protected Access** — Each inbox returns a secret access token (`x-inbox-token`) so only the creator can read, extend, or delete it.
- **Safe Email Rendering** — HTML emails are sanitized with `DOMPurify` and isolated inside a sandboxed `<iframe>`.
- **Responsive Minimal UI** — One-click copy, live countdown timer & progress bar, extend timer, delete inbox/message, search, auto-polling, and a one-click **Send Test Email** button.

## Running Locally

### 1. Database Setup (Supabase)

Run this SQL in the Supabase SQL Editor:

```sql
create table public.inboxes (
  id uuid primary key default gen_random_uuid(),
  address text unique not null,
  token text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table public.emails (
  id uuid primary key default gen_random_uuid(),
  inbox_id uuid not null references public.inboxes(id) on delete cascade,
  from_address text not null,
  to_address text not null,
  subject text not null default '(No Subject)',
  text_body text,
  html_body text,
  received_at timestamptz not null default now()
);

create index idx_inboxes_expires_at on public.inboxes (expires_at);
create index idx_emails_inbox_received on public.emails (inbox_id, received_at desc);

alter table public.inboxes enable row level security;
alter table public.emails enable row level security;
```

### 2. Backend (`server/`)

Configure `server/.env`:
```env
PORT=4000
SMTP_PORT=2525
MAIL_DOMAIN=gigachad.local
INBOX_TTL_MINUTES=10
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_or_secret_key
```

Start the API + SMTP server:
```bash
cd server
npm install
npm run dev
```

Send a CLI test email to any active temporary address:
```bash
cd server
npm run send-test -- <address@gigachad.local>
```

### 3. Frontend (`client/`)

```bash
cd client
npm install
npm run dev
```

Open the Vite URL (usually `http://localhost:5173`).
