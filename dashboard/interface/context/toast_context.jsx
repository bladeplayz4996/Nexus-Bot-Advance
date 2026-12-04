import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext(null);

let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((toast) => {
    const id = nextId++;
    const t = {
      id,
      type: toast.type ?? 'info',
      title: toast.title ?? '',
      description: toast.description ?? '',
      ttl: toast.ttl ?? 4_000,
    };
    setToasts((list) => [...list, t]);
    if (t.ttl > 0) setTimeout(() => dismiss(id), t.ttl);
    return id;
  }, [dismiss]);

  const value = useMemo(
    () => ({
      toasts,
      push,
      dismiss,
      success: (title, description) => push({ type: 'success', title, description }),
      error: (title, description) => push({ type: 'error', title, description, ttl: 6_000 }),
      info: (title, description) => push({ type: 'info', title, description }),
      warn: (title, description) => push({ type: 'warn', title, description }),
    }),
    [toasts, push, dismiss],
  );

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within <ToastProvider>');
  return ctx;
}
