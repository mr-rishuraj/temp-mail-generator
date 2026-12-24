import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createInbox,
  deleteEmail,
  deleteInbox,
  extendInbox,
  fetchInboxEmails,
  sendTestEmail,
} from './api';
import Header from './components/Header';
import AddressCard from './components/AddressCard';
import EmailList from './components/EmailList';
import EmailViewer from './components/EmailViewer';

const STORAGE_KEY = 'temp_mail_generator_inbox_v1';
const POLL_INTERVAL_MS = 4000;

function loadSavedInbox() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.id && parsed?.token && parsed?.address && parsed?.expires_at) {
      return parsed;
    }
  } catch {
    // Ignore malformed localStorage entries
  }
  return null;
}

function saveInbox(inbox) {
  try {
    if (inbox) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(inbox));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export default function App() {
  const [inbox, setInbox] = useState(null);
  const [emails, setEmails] = useState([]);
  const [selectedEmailId, setSelectedEmailId] = useState(null);
  const [readIds, setReadIds] = useState(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const [serverExpired, setServerExpired] = useState(false);

  const [isInitializing, setIsInitializing] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExtending, setIsExtending] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeletingEmail, setIsDeletingEmail] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = 'neutral') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const remainingMs = useMemo(() => {
    if (!inbox?.expires_at) return 0;
    return Math.max(0, new Date(inbox.expires_at).getTime() - now);
  }, [inbox, now]);

  const isExpired = Boolean(inbox) && (serverExpired || remainingMs <= 0);

  const selectedEmail = useMemo(
    () => emails.find((item) => item.id === selectedEmailId) || null,
    [emails, selectedEmailId]
  );

  const generateNewInbox = useCallback(
    async ({ silent = false } = {}) => {
      setIsCreating(true);
      try {
        const fresh = await createInbox();
        setInbox(fresh);
        setEmails([]);
        setSelectedEmailId(null);
        setReadIds(new Set());
        setServerExpired(false);
        setNow(Date.now());
        saveInbox(fresh);
        if (!silent) {
          showToast('New address generated');
        }
      } catch (err) {
        showToast(err.message || 'Could not create temporary inbox', 'error');
      } finally {
        setIsCreating(false);
      }
    },
    [showToast]
  );

  const refreshEmails = useCallback(
    async (targetInbox = inbox, { silent = false } = {}) => {
      if (!targetInbox?.id || !targetInbox?.token) return;
      if (!silent) setIsRefreshing(true);

      try {
        const result = await fetchInboxEmails(targetInbox.id, targetInbox.token);
        setEmails(result.emails || []);

        if (result.inbox?.expires_at && result.inbox.expires_at !== targetInbox.expires_at) {
          const updated = { ...targetInbox, expires_at: result.inbox.expires_at };
          setInbox(updated);
          saveInbox(updated);
        }
      } catch (err) {
        if (err.status === 404 || err.status === 410) {
          setServerExpired(true);
          setEmails([]);
          setSelectedEmailId(null);
          saveInbox(null);
        } else if (!silent) {
          showToast(err.message || 'Failed to refresh inbox', 'error');
        }
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [inbox, showToast]
  );

  useEffect(() => {
    let active = true;

    async function init() {
      const saved = loadSavedInbox();
      if (saved && new Date(saved.expires_at).getTime() > Date.now()) {
        try {
          const result = await fetchInboxEmails(saved.id, saved.token);
          if (!active) return;
          const restored = { ...saved, expires_at: result.inbox.expires_at };
          setInbox(restored);
          setEmails(result.emails || []);
          setServerExpired(false);
          saveInbox(restored);
          setIsInitializing(false);
          return;
        } catch {
          saveInbox(null);
        }
      }

      if (!active) return;
      await generateNewInbox({ silent: true });
      if (active) setIsInitializing(false);
    }

    init();
    return () => {
      active = false;
    };
  }, [generateNewInbox]);

  useEffect(() => {
    if (!inbox || isExpired) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [inbox, isExpired]);

  useEffect(() => {
    if (!inbox || isExpired) return;
    const timer = setInterval(() => {
      refreshEmails(inbox, { silent: true });
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [inbox, isExpired, refreshEmails]);

  const handleSelectEmail = (email) => {
    setSelectedEmailId(email.id);
    setReadIds((prev) => {
      if (prev.has(email.id)) return prev;
      const next = new Set(prev);
      next.add(email.id);
      return next;
    });
  };

  const handleExtend = async () => {
    if (!inbox || isExpired) return;
    setIsExtending(true);
    try {
      const updated = await extendInbox(inbox.id, inbox.token);
      const nextInbox = { ...inbox, expires_at: updated.expires_at };
      setInbox(nextInbox);
      setNow(Date.now());
      saveInbox(nextInbox);
      showToast('Timer reset');
    } catch (err) {
      if (err.status === 404 || err.status === 410) {
        setServerExpired(true);
        saveInbox(null);
      }
      showToast(err.message || 'Could not extend timer', 'error');
    } finally {
      setIsExtending(false);
    }
  };

  const handleDeleteInbox = async () => {
    if (!inbox) return;
    setIsDeleting(true);
    try {
      await deleteInbox(inbox.id, inbox.token);
      saveInbox(null);
      showToast('Inbox deleted');
      await generateNewInbox({ silent: true });
    } catch (err) {
      showToast(err.message || 'Could not delete inbox', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteEmail = async (emailId) => {
    if (!inbox) return;
    setIsDeletingEmail(true);
    try {
      await deleteEmail(inbox.id, emailId, inbox.token);
      setEmails((prev) => prev.filter((item) => item.id !== emailId));
      if (selectedEmailId === emailId) {
        setSelectedEmailId(null);
      }
      showToast('Email deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete email', 'error');
    } finally {
      setIsDeletingEmail(false);
    }
  };

  const handleSendTest = async () => {
    if (!inbox || isExpired) return;
    setIsSendingTest(true);
    try {
      await sendTestEmail(inbox.id, inbox.token);
      showToast('Test email sent');
      setTimeout(() => refreshEmails(inbox, { silent: true }), 450);
    } catch (err) {
      showToast(err.message || 'Could not send test email', 'error');
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-black">
      <Header />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 px-4 py-6">
        <AddressCard
          inbox={inbox}
          remainingMs={remainingMs}
          isExpired={isExpired}
          isCreating={isCreating || isInitializing}
          isExtending={isExtending}
          isDeleting={isDeleting}
          isSendingTest={isSendingTest}
          onCopy={() => showToast('Copied to clipboard')}
          onExtend={handleExtend}
          onCreateNew={() => generateNewInbox()}
          onDelete={handleDeleteInbox}
          onSendTest={handleSendTest}
        />

        <section className="grid flex-1 grid-cols-1 overflow-hidden rounded border border-neutral-300 bg-white md:grid-cols-12 md:divide-x md:divide-neutral-300">
          <div
            className={`md:col-span-5 ${
              selectedEmail ? 'hidden md:block' : 'block'
            }`}
          >
            <EmailList
              emails={emails}
              selectedId={selectedEmailId}
              readIds={readIds}
              isRefreshing={isRefreshing}
              isExpired={isExpired}
              onSelect={handleSelectEmail}
              onRefresh={() => refreshEmails(inbox)}
            />
          </div>

          <div
            className={`md:col-span-7 ${
              selectedEmail ? 'block' : 'hidden md:block'
            }`}
          >
            <EmailViewer
              email={selectedEmail}
              onBack={() => setSelectedEmailId(null)}
              onDeleteEmail={handleDeleteEmail}
              isDeletingEmail={isDeletingEmail}
            />
          </div>
        </section>
      </main>

      {toast && (
        <div
          role="status"
          className={`fixed right-4 bottom-4 z-50 rounded border px-3.5 py-2 text-xs ${
            toast.tone === 'error'
              ? 'border-black bg-white text-black'
              : 'border-black bg-black text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
