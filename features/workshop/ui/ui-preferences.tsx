"use client";

import type { UiPreferenceStore, UiPreferences } from "@/features/workshop/application/ui-preferences";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type PreferencesValue = { preferences: UiPreferences; setTipHidden: (id: string, hidden: boolean) => void };

const PreferencesContext = createContext<PreferencesValue | null>(null);

/** `createStore` runs once in the browser; the composition root chooses the adapter. */
export function UiPreferencesProvider({ createStore, children }: { createStore: () => UiPreferenceStore; children: React.ReactNode }) {
  const [store, setStore] = useState<UiPreferenceStore | null>(null);
  const [preferences, setPreferences] = useState<UiPreferences>({ hiddenTips: [] });

  useEffect(() => {
    const opened = createStore();
    setPreferences(opened.load());
    setStore(opened);
    // The store is opened once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setTipHidden = useCallback(
    (id: string, hidden: boolean) => {
      setPreferences((current) => {
        const others = current.hiddenTips.filter((tip) => tip !== id);
        const next = { hiddenTips: hidden ? [...others, id] : others };
        store?.save(next);
        return next;
      });
    },
    [store],
  );

  const value = useMemo(() => ({ preferences, setTipHidden }), [preferences, setTipHidden]);
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function useTipVisibility(id: string): { hidden: boolean; hide: () => void; show: () => void } {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("UiPreferencesProvider 不在樹上");
  return {
    hidden: value.preferences.hiddenTips.includes(id),
    hide: () => value.setTipHidden(id, true),
    show: () => value.setTipHidden(id, false),
  };
}
