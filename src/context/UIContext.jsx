import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const UIContext = createContext(null);

function readFlag(key, fallback = false) {
  try { return localStorage.getItem(key) === '1' ? true : localStorage.getItem(key) === '0' ? false : fallback; }
  catch { return fallback; }
}
function writeFlag(key, value) {
  try { localStorage.setItem(key, value ? '1' : '0'); } catch { /* ignore */ }
}

export function UIProvider({ children }) {
  const [darkMode, setDarkMode] = useState(() => readFlag('wn.dark',
    typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches));
  const [largeText, setLargeText] = useState(() => readFlag('wn.largeText'));
  const [toasts, setToasts] = useState([]);
  const [authModal, setAuthModal] = useState(null); // null | { role, mode }

  useEffect(() => { writeFlag('wn.dark', darkMode); }, [darkMode]);
  useEffect(() => { writeFlag('wn.largeText', largeText); }, [largeText]);

  const notify = useCallback((message, tone = 'info') => {
    if (!message) return;
    const id = Date.now() + Math.random();
    setToasts((list) => [...list, { id, message, tone }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((list) => list.filter((x) => x.id !== id));
  }, []);

  const value = useMemo(() => ({
    darkMode, setDarkMode, largeText, setLargeText,
    toasts, notify, dismissToast,
    authModal, openAuth: (opts = {}) => setAuthModal({ role: 'client', mode: 'login', ...opts }),
    closeAuth: () => setAuthModal(null),
  }), [darkMode, largeText, toasts, notify, dismissToast, authModal]);

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI must be used inside UIProvider');
  return ctx;
}
