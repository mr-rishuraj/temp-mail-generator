import { useMemo, useState } from 'react';
import { formatRelativeTime } from '../utils/time';

function getSnippet(email) {
  if (email.text_body) {
    return email.text_body.replace(/\s+/g, ' ').trim();
  }
  if (email.html_body) {
    return email.html_body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return '';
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
    <div className="flex h-full flex-col bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-2.5">
        <h2 className="text-sm font-medium text-black">
          Inbox ({emails.length})
        </h2>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing || isExpired}
          className="rounded border border-neutral-300 bg-white px-2.5 py-1 text-xs text-black hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isRefreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Filter input */}
      {emails.length > 0 && (
        <div className="border-b border-neutral-200 px-3 py-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter messages..."
            className="w-full rounded border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
          />
        </div>
      )}

      {/* Email rows */}
      <div className="flex-1 divide-y divide-neutral-200 overflow-y-auto">
        {emails.length === 0 ? (
          <div className="flex h-full min-h-[280px] items-center justify-center px-4 py-10 text-center text-sm text-neutral-500">
            {isExpired ? 'Inbox expired.' : 'Waiting for incoming emails...'}
          </div>
        ) : filteredEmails.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-neutral-500">
            No matching messages.
          </div>
        ) : (
          filteredEmails.map((email) => {
            const isSelected = email.id === selectedId;
            const isUnread = !readIds.has(email.id);
            const snippet = getSnippet(email);

            return (
              <button
                key={email.id}
                type="button"
                onClick={() => onSelect(email)}
                className={`block w-full border-l-2 px-4 py-3 text-left ${
                  isSelected
                    ? 'border-l-black bg-neutral-100'
                    : 'border-l-transparent hover:bg-neutral-50'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`truncate text-xs ${
                      isUnread ? 'font-semibold text-black' : 'text-neutral-600'
                    }`}
                  >
                    {email.from_address}
                  </span>
                  <span className="shrink-0 text-[11px] text-neutral-500">
                    {formatRelativeTime(email.received_at)}
                  </span>
                </div>

                <p
                  className={`mt-1 truncate text-sm ${
                    isUnread ? 'font-semibold text-black' : 'text-neutral-800'
                  }`}
                >
                  {email.subject || '(No Subject)'}
                </p>

                {snippet && (
                  <p className="mt-0.5 truncate text-xs text-neutral-500">
                    {snippet}
                  </p>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
