"use client";

import type { DiagramLayout } from "@/features/domain-story/application/diagram-layout";
import { createContext, useContext } from "react";

const LayoutContext = createContext<DiagramLayout | null>(null);

/** The composition root (app/providers.tsx) decides which layout engine draws the picture. */
export function DiagramLayoutProvider({ layout, children }: { layout: DiagramLayout; children: React.ReactNode }) {
  return <LayoutContext.Provider value={layout}>{children}</LayoutContext.Provider>;
}

export function useDiagramLayout(): DiagramLayout {
  const layout = useContext(LayoutContext);
  if (!layout) throw new Error("DiagramLayoutProvider 不在樹上");
  return layout;
}
