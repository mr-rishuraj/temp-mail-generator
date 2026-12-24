import { Mail, ShieldCheck } from 'lucide-react';

export default function Header({ isExpired, isLoading }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              Temp-Mail Generator
            </h1>
            <p className="hidden text-xs text-slate-500 sm:block">
              Instant disposable inbox · Automatically purged on expiration
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
              isLoading
                ? 'border-slate-200 bg-slate-100 text-slate-600'
                : isExpired
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLoading
                  ? 'bg-slate-400'
                  : isExpired
                    ? 'bg-rose-500'
                    : 'animate-pulse bg-emerald-500'
              }`}
            />
            {isLoading ? 'Starting…' : isExpired ? 'Expired' : 'Active'}
          </span>

          <span className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 md:inline-flex">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
            No signup required
          </span>
        </div>
      </div>
    </header>
  );
}
