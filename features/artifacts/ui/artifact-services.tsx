"use client";

import type { ArtifactArchive } from "@/features/artifacts/application/export-artifacts";
import { createContext, useContext } from "react";

type ArtifactServices = { archive: ArtifactArchive; now: () => Date };

const ServicesContext = createContext<ArtifactServices | null>(null);

/** The composition root (app/providers.tsx) decides how exports are packed. */
export function ArtifactServicesProvider({ children, ...services }: ArtifactServices & { children: React.ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useArtifactServices(): ArtifactServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("ArtifactServicesProvider 不在樹上");
  return services;
}
