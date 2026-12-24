import { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { ArrowLeft, Code, FileText, MailOpen, Trash2 } from 'lucide-react';
import { formatFullTimestamp } from '../utils/time';

function buildSandboxedHtml(rawHtml) {
  const clean = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'base'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
  });

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <base target="_blank" />
    <style>
      body {
        margin: 0;
        padding: 16px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 14px;
        line-height: 1.6;
        color: #0f172a;
        word-break: break-word;
      }
      img { max-width: 100%; height: auto; }
      a { color: #4f46e5; }
    </style>
  </head>
  <body>${clean}</body>
</html>`;
}

export default function EmailViewer({ email, onBack, onDeleteEmail, isDeletingEmail }) {
  const [viewMode, setViewMode] = useState('html');

  const htmlBody = email?.html_body || '';
  const hasHtml = Boolean(htmlBody);
  const hasText = Boolean(email?.text_body);
  const activeMode = viewMode === 'html' && hasHtml ? 'html' : hasText ? 'text' : 'html';

  const safeHtmlDoc = useMemo(() => {
    if (!htmlBody) return '';
    return buildSandboxedHtml(htmlBody);
  }, [htmlBody]);

  if (!email) {
    return (
      <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 text-center shadow-sm">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <MailOpen className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium text-slate-700">No message selected</p>
        <p className="mt-1 max-w-xs text-xs text-slate-500">
          Choose an incoming email from your inbox to read its contents safely.
        </p>
      </div>
    );
  }

  return (
    <article className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 lg:hidden"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Inbox
        </button>

        <div className="ml-auto flex items-center gap-2">
          {hasHtml && hasText && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('html')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  activeMode === 'html'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Code className="h-3 w-3" />
                HTML
              </button>
              <button
                type="button"
                onClick={() => setViewMode('text')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  activeMode === 'text'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileText className="h-3 w-3" />
                Text
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onDeleteEmail(email.id)}
            disabled={isDeletingEmail}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {isDeletingEmail ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>

      {/* Email metadata */}
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">
          {email.subject || '(No Subject)'}
        </h2>
        <div className="mt-2.5 flex flex-col gap-1 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p>
              <span className="font-medium text-slate-400">From: </span>
              <span className="font-medium text-slate-800">{email.from_address}</span>
            </p>
            <p>
              <span className="font-medium text-slate-400">To: </span>
              <span className="font-mono text-slate-700">{email.to_address}</span>
            </p>
          </div>
          <span className="text-slate-400">{formatFullTimestamp(email.received_at)}</span>
        </div>
      </div>

      {/* Email body */}
      <div className="flex-1 bg-white">
        {activeMode === 'html' && hasHtml ? (
          <iframe
            key={email.id}
            title={email.subject || 'Email content'}
            srcDoc={safeHtmlDoc}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            className="h-full min-h-[340px] w-full border-0"
          />
        ) : (
          <pre className="whitespace-pre-wrap break-words p-5 font-sans text-sm leading-relaxed text-slate-800">
            {email.text_body || '(Empty message body)'}
          </pre>
        )}
      </div>
    </article>
  );
}
