"use client";

import { createHttpFacilitatorGateway } from "@/features/facilitation/infrastructure/http-facilitator-gateway";
import { createHttpSpeechToText } from "@/features/facilitation/infrastructure/http-speech-to-text";
import { FacilitationServicesProvider } from "@/features/facilitation/ui/facilitation-services";
import { createBrowserWorkshopStore } from "@/features/workshop/infrastructure/browser-workshop-store";
import { WorkshopProvider } from "@/features/workshop/ui/workshop-context";

/** Client composition root: picks the adapters the screens run on. */
const gateway = createHttpFacilitatorGateway();
const speechToText = createHttpSpeechToText();
const openBrowserStore = () => createBrowserWorkshopStore(window.localStorage);

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <FacilitationServicesProvider gateway={gateway} speechToText={speechToText}>
      <WorkshopProvider createStore={openBrowserStore}>{children}</WorkshopProvider>
    </FacilitationServicesProvider>
  );
}
