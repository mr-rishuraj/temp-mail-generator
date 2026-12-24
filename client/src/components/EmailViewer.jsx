import { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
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
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
        font-size: 14px;
        line-height: 1.5;
        color: #000000;
        background: #ffffff;
        word-break: break-word;
      }
      img { max-width: 100%; height: auto; }
      a { color: #000000; text-decoration: underline; }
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
      <div className="flex h-full min-h-[380px] items-center justify-center bg-white px-4 text-center text-sm text-neutral-500">
        Select an email to read.
      </div>
    );
  }

  return (
    <article className="flex h-full min-h-[380px] flex-col bg-white">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 px-4 py-2.5">
        <button
          type="button"
          onClick={onBack}
          className="rounded border border-neutral-300 bg-white px-2.5 py-1 text-xs text-black hover:bg-neutral-100 md:hidden"
        >
          Back
        </button>

        <div className="ml-auto flex items-center gap-2">
          {hasHtml && hasText && (
            <div className="inline-flex overflow-hidden rounded border border-neutral-300 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('html')}
                className={`px-2.5 py-1 ${
                  activeMode === 'html'
                    ? 'bg-black text-white'
                    : 'bg-white text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                HTML
              </button>
              <button
                type="button"
                onClick={() => setViewMode('text')}
                className={`border-l border-neutral-300 px-2.5 py-1 ${
                  activeMode === 'text'
                    ? 'bg-black text-white'
                    : 'bg-white text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                Text
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onDeleteEmail(email.id)}
            disabled={isDeletingEmail}
            className="rounded border border-neutral-300 bg-white px-2.5 py-1 text-xs text-black hover:border-black hover:bg-neutral-100 disabled:opacity-40"
          >
            {isDeletingEmail ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>

      {/* Metadata */}
      <div className="border-b border-neutral-200 px-4 py-3.5">
        <h2 className="text-base font-semibold text-black">
          {email.subject || '(No Subject)'}
        </h2>
        <div className="mt-2 space-y-0.5 text-xs text-neutral-600">
          <p>
            <span className="text-neutral-500">From: </span>
            <span className="text-black">{email.from_address}</span>
          </p>
          <p>
            <span className="text-neutral-500">To: </span>
            <span className="font-mono text-black">{email.to_address}</span>
          </p>
          <p className="text-neutral-500">{formatFullTimestamp(email.received_at)}</p>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 bg-white">
        {activeMode === 'html' && hasHtml ? (
          <iframe
            key={email.id}
            title={email.subject || 'Email content'}
            srcDoc={safeHtmlDoc}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            className="h-full min-h-[320px] w-full border-0"
          />
        ) : (
          <pre className="whitespace-pre-wrap break-words p-4 font-sans text-sm leading-relaxed text-black">
            {email.text_body || '(Empty message body)'}
          </pre>
        )}
      </div>
    </article>
  );
}
