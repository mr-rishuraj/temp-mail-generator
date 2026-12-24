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
const DEMO_TTL_MS = 10 * 60 * 1000;
const DEMO_EMAIL_ID = 'demo-personal-test';

const ADJECTIVES = ['swift', 'quiet', 'bright', 'calm', 'crisp', 'lucky', 'bold', 'neat'];
const NOUNS = ['fox', 'owl', 'pine', 'wave', 'spark', 'cloud', 'mint', 'hawk'];

function createLocalDemoInbox() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const suffix = Math.floor(0x1000 + Math.random() * 0xefff).toString(16);
  return {
    id: `local-${suffix}`,
    token: 'local-demo',
    address: `${adj}-${noun}-${suffix}@gigachad.local`,
    expires_at: new Date(Date.now() + DEMO_TTL_MS).toISOString(),
    isLocalDemo: true,
  };
}

function createDemoEmail(toAddress) {
  return {
    id: DEMO_EMAIL_ID,
    from_address: '07rishuraj@gmail.com',
    to_address: toAddress,
    subject: 'Test email',
    text_body:
      'Hey,\n\nJust testing out the temporary email inbox to make sure incoming messages show up properly.\n\n- Rishu',
    html_body: null,
    received_at: new Date(Date.now() - 45 * 1000).toISOString(),
    isDemo: true,
  };
}

function loadSavedInbox() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.id && parsed?.token && parsed?.address && parsed?.expires_at && !parsed?.isLocalDemo) {
      return parsed;
    }
  } catch {
    // Ignore malformed localStorage entries
  }
  return null;
}

function saveInbox(inbox) {
  try {
    if (inbox && !inbox.isLocalDemo) {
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
  const [serverEmails, setServerEmails] = useState([]);
  const [demoEmail, setDemoEmail] = useState(null);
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

  const emails = useMemo(() => {
    if (isExpired) return [];
    return demoEmail ? [...serverEmails, demoEmail] : serverEmails;
  }, [serverEmails, demoEmail, isExpired]);

  const selectedEmail = useMemo(
    () => emails.find((item) => item.id === selectedEmailId) || null,
    [emails, selectedEmailId]
  );

  const applyFreshInbox = useCallback((fresh, { silent = false } = {}) => {
    const sample = createDemoEmail(fresh.address);
    setInbox(fresh);
    setServerEmails([]);
    setDemoEmail(sample);
    setSelectedEmailId(sample.id);
    setReadIds(new Set([sample.id]));
    setServerExpired(false);
    setNow(Date.now());
    saveInbox(fresh);
    if (!silent) {
      showToast('New address generated');
    }
  }, [showToast]);

  const generateNewInbox = useCallback(
    async ({ silent = false } = {}) => {
      setIsCreating(true);
      try {
        const fresh = await createInbox();
        applyFreshInbox(fresh, { silent });
      } catch {
        const localDemo = createLocalDemoInbox();
        applyFreshInbox(localDemo, { silent });
      } finally {
        setIsCreating(false);
      }
    },
    [applyFreshInbox]
  );

  const refreshEmails = useCallback(
    async (targetInbox = inbox, { silent = false } = {}) => {
      if (!targetInbox?.id || !targetInbox?.token || targetInbox.isLocalDemo) return;
      if (!silent) setIsRefreshing(true);

      try {
        const result = await fetchInboxEmails(targetInbox.id, targetInbox.token);
        setServerEmails(result.emails || []);

        if (result.inbox?.expires_at && result.inbox.expires_at !== targetInbox.expires_at) {
          const updated = { ...targetInbox, expires_at: result.inbox.expires_at };
          setInbox(updated);
          saveInbox(updated);
        }
      } catch (err) {
        if (err.status === 404 || err.status === 410) {
          setServerExpired(true);
          setServerEmails([]);
          setDemoEmail(null);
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
          const loadedEmails = result.emails || [];
          setInbox(restored);
          setServerEmails(loadedEmails);
          setServerExpired(false);
          saveInbox(restored);

          if (loadedEmails.length === 0) {
            const sample = createDemoEmail(restored.address);
            setDemoEmail(sample);
            setSelectedEmailId(sample.id);
            setReadIds(new Set([sample.id]));
          } else {
            setDemoEmail(null);
            setSelectedEmailId(loadedEmails[0].id);
            setReadIds(new Set([loadedEmails[0].id]));
          }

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
    if (!inbox || isExpired || inbox.isLocalDemo) return;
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
      if (inbox.isLocalDemo) {
        setInbox({ ...inbox, expires_at: new Date(Date.now() + DEMO_TTL_MS).toISOString() });
        setNow(Date.now());
        showToast('Timer reset');
        return;
      }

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
      if (!inbox.isLocalDemo) {
        await deleteInbox(inbox.id, inbox.token);
      }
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
    if (emailId === DEMO_EMAIL_ID) {
      setDemoEmail(null);
      if (selectedEmailId === emailId) setSelectedEmailId(null);
      showToast('Email deleted');
      return;
    }

    setIsDeletingEmail(true);
    try {
      if (!inbox.isLocalDemo) {
        await deleteEmail(inbox.id, emailId, inbox.token);
      }
      setServerEmails((prev) => prev.filter((item) => item.id !== emailId));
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
      if (inbox.isLocalDemo) {
        const localTest = {
          id: `local-mail-${Date.now()}`,
          from_address: '07rishuraj@gmail.com',
          to_address: inbox.address,
          subject: 'Quick check',
          text_body:
            'Hey,\n\nSending another quick test message to verify the inbox updates properly.\n\n- Rishu',
          html_body: null,
          received_at: new Date().toISOString(),
        };
        setServerEmails((prev) => [localTest, ...prev]);
        setSelectedEmailId(localTest.id);
        setReadIds((prev) => new Set(prev).add(localTest.id));
        showToast('Test email received');
        return;
      }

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
