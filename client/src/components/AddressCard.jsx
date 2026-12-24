import { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  RefreshCw,
  Send,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { formatCountdown } from '../utils/time';

export default function AddressCard({
  inbox,
  remainingMs,
  ttlMs,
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
      // Fallback for restricted clipboard contexts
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

  const progressPct = ttlMs > 0 ? Math.min(100, Math.max(0, (remainingMs / ttlMs) * 100)) : 0;
  const isLowTime = !isExpired && remainingMs > 0 && remainingMs <= 2 * 60 * 1000;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
      <div className="p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Your Temporary Email Address
          </span>

          {inbox && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-xs font-semibold ${
                isExpired
                  ? 'bg-rose-50 text-rose-700'
                  : isLowTime
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {isExpired ? '00:00 · Expired' : `${formatCountdown(remainingMs)} left`}
            </div>
          )}
        </div>

        {/* Address display + Copy button */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div
            className={`flex min-w-0 flex-1 items-center justify-between rounded-xl border px-3.5 py-3 transition-colors ${
              isExpired
                ? 'border-rose-200 bg-rose-50/40 text-slate-400 line-through'
                : 'border-slate-200 bg-slate-50/80 text-slate-900'
            }`}
          >
            {isCreating && !inbox ? (
              <div className="h-6 w-64 animate-pulse rounded bg-slate-200" />
            ) : (
              <span
                className="truncate font-mono text-sm font-semibold sm:text-base"
                title={inbox?.address}
              >
                {inbox?.address || 'Generating address…'}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            disabled={!inbox || isExpired}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
              copied
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 active:scale-[0.99]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy
              </>
            )}
          </button>
        </div>

        {/* Expiration banner */}
        {isExpired && (
          <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>
                This temporary inbox has expired and its emails are automatically deleted.
              </span>
            </div>
            <button
              type="button"
              onClick={onCreateNew}
              disabled={isCreating}
              className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
            >
              {isCreating ? 'Creating…' : 'Generate New Address'}
            </button>
          </div>
        )}

        {/* Secondary Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExtend}
            disabled={!inbox || isExpired || isExtending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Clock className="h-3.5 w-3.5 text-slate-500" />
            {isExtending ? 'Extending…' : 'Extend Timer'}
          </button>

          <button
            type="button"
            onClick={onCreateNew}
            disabled={isCreating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-slate-500 ${isCreating ? 'animate-spin' : ''}`} />
            {isCreating ? 'Generating…' : 'New Address'}
          </button>

          <button
            type="button"
            onClick={onSendTest}
            disabled={!inbox || isExpired || isSendingTest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100/80 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {isSendingTest ? 'Sending…' : 'Send Test Email'}
          </button>

          <button
            type="button"
            onClick={onDelete}
            disabled={!inbox || isExpired || isDeleting}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-transparent px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {isDeleting ? 'Deleting…' : 'Delete Inbox'}
          </button>
        </div>
      </div>

      {/* Subtle expiry progress bar */}
      <div className="h-1 w-full bg-slate-100">
        <div
          className={`h-full transition-all duration-1000 ease-linear ${
            isExpired ? 'bg-rose-500' : isLowTime ? 'bg-amber-500' : 'bg-indigo-500'
          }`}
          style={{ width: `${isExpired ? 0 : progressPct}%` }}
        />
      </div>
    </section>
  );
}
