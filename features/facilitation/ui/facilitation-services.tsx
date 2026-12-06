"use client";

import type { FacilitatorGateway } from "@/features/facilitation/application/facilitator-gateway";
import type { SpeechToText } from "@/features/facilitation/application/transcription";
import { createContext, useContext } from "react";

type FacilitationServices = { gateway: FacilitatorGateway; speechToText: SpeechToText };

const ServicesContext = createContext<FacilitationServices | null>(null);

/** The composition root (app/providers.tsx) decides which adapters the facilitation screens use. */
export function FacilitationServicesProvider({ children, ...services }: FacilitationServices & { children: React.ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

function useServices(): FacilitationServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("FacilitationServicesProvider 不在樹上");
  return services;
}

export function useFacilitatorGateway(): FacilitatorGateway {
  return useServices().gateway;
}

export function useSpeechToText(): SpeechToText {
  return useServices().speechToText;
}
