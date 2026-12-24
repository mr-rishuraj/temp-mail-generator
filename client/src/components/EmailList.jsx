import { useMemo, useState } from 'react';
import { Inbox, RefreshCw, Search } from 'lucide-react';
import { formatRelativeTime } from '../utils/time';

function getSnippet(email) {
  if (email.text_body) {
    return email.text_body.replace(/\s+/g, ' ').trim();
  }
  if (email.html_body) {
    return email.html_body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return 'No preview available';
}

export default function EmailList({
  emails,
  selectedId,
  readIds,
  isRefreshing,
  isExpired,
  onSelect,
  onRefresh,
}) {
  const [query, setQuery] = useState('');

  const filteredEmails = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return emails;
    return emails.filter(
      (email) =>
        email.subject?.toLowerCase().includes(q) ||
        email.from_address?.toLowerCase().includes(q) ||
        email.text_body?.toLowerCase().includes(q)
    );
  }, [emails, query]);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
      {/* List header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">Inbox</h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
            {emails.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing || isExpired}
          title="Check for new emails"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Search bar (shown when there are emails) */}
      {emails.length > 0 && (
        <div className="border-b border-slate-100 px-3 py-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter messages…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Email rows or empty state */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {emails.length === 0 ? (
          <div className="flex h-full min-h-[300px] flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Inbox className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-slate-700">
              {isExpired ? 'Inbox expired' : 'Waiting for incoming emails…'}
            </p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
              {isExpired
                ? 'Generate a new address above to start receiving emails again.'
                : 'Auto-checking every few seconds. Click "Send Test Email" above to test the SMTP pipeline right now.'}
            </p>
          </div>
        ) : filteredEmails.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            No emails match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          filteredEmails.map((email) => {
            const isSelected = email.id === selectedId;
            const isUnread = !readIds.has(email.id);

            return (
              <button
                key={email.id}
                type="button"
                onClick={() => onSelect(email)}
                className={`block w-full px-4 py-3.5 text-left transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/80'
                    : 'hover:bg-slate-50/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {isUnread && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                    )}
                    <span
                      className={`truncate text-xs ${
                        isUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-600'
                      }`}
                    >
                      {email.from_address}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatRelativeTime(email.received_at)}
                  </span>
                </div>

                <p
                  className={`mt-1 truncate text-sm ${
                    isUnread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                  }`}
                >
                  {email.subject || '(No Subject)'}
                </p>

                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {getSnippet(email)}
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
