/**
 * Nexus — changes_context.jsx
 *
 * Tracks per-section "dirty" state and the save/discard handlers for each
 * dirty section. The topbar surfaces a global banner when any section is dirty
 * and invokes the registered handlers.
 *
 * Pages use the `useSaveState(key, { onSave, onDiscard })` hook, which
 * registers + cleans up automatically. To signal dirtiness the page calls
 * `setDirty(bool)`.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const ChangesContext = createContext(null);

export function ChangesProvider({ children }) {
  const [dirtyKeys, setDirtyKeys] = useState(() => new Set());
  const handlersRef = useRef(new Map()); // key -> { onSave, onDiscard }
  const [saving, setSaving] = useState(false);

  const setDirty = useCallback((key, dirty) => {
    setDirtyKeys((prev) => {
      const next = new Set(prev);
      if (dirty) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const register = useCallback((key, handlers) => {
    handlersRef.current.set(key, handlers);
  }, []);

  const unregister = useCallback((key) => {
    handlersRef.current.delete(key);
    setDirtyKeys((prev) => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  }, []);

  const saveAll = useCallback(async () => {
    setSaving(true);
    try {
      const tasks = [];
      for (const key of dirtyKeys) {
        const h = handlersRef.current.get(key);
        if (h?.onSave) tasks.push(Promise.resolve(h.onSave()));
      }
      await Promise.all(tasks);
    } finally {
      setSaving(false);
    }
  }, [dirtyKeys]);

  const discardAll = useCallback(async () => {
    const tasks = [];
    for (const key of dirtyKeys) {
      const h = handlersRef.current.get(key);
      if (h?.onDiscard) tasks.push(Promise.resolve(h.onDiscard()));
    }
    await Promise.all(tasks);
  }, [dirtyKeys]);

  const value = useMemo(
    () => ({
      dirty: dirtyKeys.size > 0,
      dirtyKeys,
      saving,
      setDirty,
      register,
      unregister,
      saveAll,
      discardAll,
    }),
    [dirtyKeys, saving, setDirty, register, unregister, saveAll, discardAll],
  );

  return <ChangesContext.Provider value={value}>{children}</ChangesContext.Provider>;
}

export function useChanges() {
  const ctx = useContext(ChangesContext);
  if (!ctx) throw new Error('useChanges must be used within <ChangesProvider>');
  return ctx;
}

/**
 * Page-level hook. Register save/discard handlers once; update dirtiness as
 * the user edits fields.
 *
 *   const { setDirty } = useSaveState('general-settings', {
 *     onSave: async () => { ... },
 *     onDiscard: () => { ... },
 *   });
 */
export function useSaveState(key, { onSave, onDiscard } = {}) {
  const { register, unregister, setDirty } = useChanges();
  const saveRef = useRef(onSave);
  const discardRef = useRef(onDiscard);

  useEffect(() => { saveRef.current = onSave; }, [onSave]);
  useEffect(() => { discardRef.current = onDiscard; }, [onDiscard]);

  useEffect(() => {
    register(key, {
      onSave: () => saveRef.current?.(),
      onDiscard: () => discardRef.current?.(),
    });
    return () => unregister(key);
  }, [key, register, unregister]);

  return {
    setDirty: useCallback((d) => setDirty(key, d), [key, setDirty]),
  };
}