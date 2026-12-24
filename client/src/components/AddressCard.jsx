import { useState } from 'react';
import { formatCountdown } from '../utils/time';

export default function AddressCard({
  inbox,
  remainingMs,
  isExpired,
  isCreating,
  isExtending,
  isDeleting,
  isSendingTest,
  onCopy,
  onExtend,
  onCreateNew,
  onDelete,
  onSendTest,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!inbox?.address) return;
    try {
      await navigator.clipboard.writeText(inbox.address);
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = inbox.address;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      onCopy?.();
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section className="rounded border border-neutral-300 bg-white p-4 sm:p-5">
      <div className="mb-2.5 flex items-center justify-between gap-2 text-xs text-neutral-600">
        <span>Your temporary email</span>
        {inbox && (
          <span className="font-mono text-black">
            {isExpired ? 'Expired' : `${formatCountdown(remainingMs)} left`}
          </span>
        )}
      </div>

      {/* Address display + Copy */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div
          className={`flex min-w-0 flex-1 items-center rounded border px-3 py-2.5 ${
            isExpired
              ? 'border-neutral-300 bg-neutral-100 text-neutral-400 line-through'
              : 'border-neutral-300 bg-neutral-50 text-black'
          }`}
        >
          <span
            className="truncate font-mono text-sm sm:text-base"
            title={inbox?.address}
          >
            {isCreating && !inbox
              ? 'Generating address...'
              : inbox?.address || 'Generating address...'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          disabled={!inbox || isExpired}
          className="rounded border border-black bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      {/* Expiration notice */}
      {isExpired && (
        <div className="mt-3 flex flex-col items-start justify-between gap-2 rounded border border-black bg-neutral-50 px-3 py-2.5 text-sm text-black sm:flex-row sm:items-center">
          <span>This inbox has expired and its messages have been deleted.</span>
          <button
            type="button"
            onClick={onCreateNew}
            disabled={isCreating}
            className="shrink-0 rounded border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
          >
            {isCreating ? 'Creating...' : 'Generate New Address'}
          </button>
        </div>
      )}

      {/* Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onExtend}
          disabled={!inbox || isExpired || isExtending}
          className="rounded border border-neutral-300 bg-white px-3 py-1.5 text-xs text-black hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isExtending ? 'Extending...' : 'Extend Timer'}
        </button>

        <button
          type="button"
          onClick={onCreateNew}
          disabled={isCreating}
          className="rounded border border-neutral-300 bg-white px-3 py-1.5 text-xs text-black hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isCreating ? 'Generating...' : 'New Address'}
        </button>

        <button
          type="button"
          onClick={onSendTest}
          disabled={!inbox || isExpired || isSendingTest}
          className="rounded border border-neutral-300 bg-white px-3 py-1.5 text-xs text-black hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isSendingTest ? 'Sending...' : 'Send Test Email'}
        </button>

        <button
          type="button"
          onClick={onDelete}
          disabled={!inbox || isExpired || isDeleting}
          className="ml-auto rounded border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-700 hover:border-black hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isDeleting ? 'Deleting...' : 'Delete Inbox'}
        </button>
      </div>
    </section>
  );
}
