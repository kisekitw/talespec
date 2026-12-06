"use client";

import type { SourceImporter } from "@/features/requirement-sources/application/import-source";
import { createContext, useContext } from "react";

const ImporterContext = createContext<SourceImporter | null>(null);

/** The composition root (app/providers.tsx) decides how uploads are read. */
export function SourceImporterProvider({ importer, children }: { importer: SourceImporter; children: React.ReactNode }) {
  return <ImporterContext.Provider value={importer}>{children}</ImporterContext.Provider>;
}

export function useSourceImporter(): SourceImporter {
  const importer = useContext(ImporterContext);
  if (!importer) throw new Error("SourceImporterProvider 不在樹上");
  return importer;
}
