"use client";

import type { WorkshopStore } from "@/features/workshop/application/workshop-store";
import { cloneWorkshops } from "@/features/workshop/domain/catalog";
import type { Workshop } from "@/features/workshop/domain/workshop";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

type WorkshopContextValue = {
  ready: boolean;
  workshops: Workshop[];
  reset: () => void;
  updateWorkshop: (id: string, recipe: (workshop: Workshop) => Workshop) => void;
};

const WorkshopContext = createContext<WorkshopContextValue | null>(null);

/**
 * Holds the workshops on screen. `createStore` runs once in the browser, so the
 * storage adapter is chosen by the composition root (app/providers.tsx).
 */
export function WorkshopProvider({ createStore, children }: { createStore: () => WorkshopStore; children: React.ReactNode }) {
  const [workshops, setWorkshops] = useState<Workshop[]>(() => cloneWorkshops());
  const [store, setStore] = useState<WorkshopStore | null>(null);

  useEffect(() => {
    const opened = createStore();
    const saved = opened.load();
    if (saved) setWorkshops(saved);
    setStore(opened);
    // The store is opened once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    store?.save(workshops);
  }, [store, workshops]);

  const value = useMemo<WorkshopContextValue>(
    () => ({
      ready: store !== null,
      workshops,
      reset: () => {
        store?.clear();
        setWorkshops(cloneWorkshops());
      },
      updateWorkshop: (id, recipe) => {
        setWorkshops((current) => current.map((workshop) => (workshop.id === id ? recipe(workshop) : workshop)));
      },
    }),
    [store, workshops],
  );

  return <WorkshopContext.Provider value={value}>{children}</WorkshopContext.Provider>;
}

export function useWorkshops() {
  const value = useContext(WorkshopContext);
  if (!value) throw new Error("WorkshopProvider 不在樹上");
  return value;
}
