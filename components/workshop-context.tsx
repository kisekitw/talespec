"use client";

import { cloneWorkshops } from "@/lib/domain/workshops";
import type { Workshop } from "@/lib/domain/types";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "shuoshu-desk-v1";

type WorkshopContextValue = {
  ready: boolean;
  workshops: Workshop[];
  reset: () => void;
  updateWorkshop: (id: string, recipe: (workshop: Workshop) => Workshop) => void;
};

const WorkshopContext = createContext<WorkshopContextValue | null>(null);

export function WorkshopProvider({ children }: { children: React.ReactNode }) {
  const [workshops, setWorkshops] = useState<Workshop[]>(() => cloneWorkshops());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Workshop[];
        if (Array.isArray(parsed) && parsed.length) setWorkshops(parsed);
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workshops));
  }, [ready, workshops]);

  const value = useMemo<WorkshopContextValue>(
    () => ({
      ready,
      workshops,
      reset: () => {
        window.localStorage.removeItem(STORAGE_KEY);
        setWorkshops(cloneWorkshops());
      },
      updateWorkshop: (id, recipe) => {
        setWorkshops((current) => current.map((workshop) => (workshop.id === id ? recipe(workshop) : workshop)));
      },
    }),
    [ready, workshops],
  );

  return <WorkshopContext.Provider value={value}>{children}</WorkshopContext.Provider>;
}

export function useWorkshops() {
  const value = useContext(WorkshopContext);
  if (!value) throw new Error("WorkshopProvider 不在樹上");
  return value;
}
