"use client";

import { createZipArchive } from "@/features/artifacts/infrastructure/zip-archive";
import { ArtifactServicesProvider } from "@/features/artifacts/ui/artifact-services";
import { createElkDiagramLayout } from "@/features/domain-story/infrastructure/elk-diagram-layout";
import { DiagramLayoutProvider } from "@/features/domain-story/ui/diagram-services";
import { createHttpFacilitatorGateway } from "@/features/facilitation/infrastructure/http-facilitator-gateway";
import { createHttpSpeechToText } from "@/features/facilitation/infrastructure/http-speech-to-text";
import { FacilitationServicesProvider } from "@/features/facilitation/ui/facilitation-services";
import { createSourceImporter } from "@/features/requirement-sources/application/import-source";
import { pptxSlideReader } from "@/features/requirement-sources/infrastructure/pptx-slide-reader";
import { SourceImporterProvider } from "@/features/requirement-sources/ui/source-services";
import { createBrowserUiPreferences } from "@/features/workshop/infrastructure/browser-ui-preferences";
import { createBrowserWorkshopStore } from "@/features/workshop/infrastructure/browser-workshop-store";
import { UiPreferencesProvider } from "@/features/workshop/ui/ui-preferences";
import { WorkshopProvider } from "@/features/workshop/ui/workshop-context";

/** Client composition root: picks the adapters the screens run on. */
const gateway = createHttpFacilitatorGateway();
const speechToText = createHttpSpeechToText();
const openBrowserStore = () => createBrowserWorkshopStore(window.localStorage);
const archive = createZipArchive();
const clock = () => new Date();
const openPreferences = () => createBrowserUiPreferences(window.localStorage);
const importer = createSourceImporter({
  slides: pptxSlideReader,
  newId: () => `src-${crypto.randomUUID().slice(0, 8)}`,
  now: () => new Date(),
});
const diagramLayout = createElkDiagramLayout();

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <FacilitationServicesProvider gateway={gateway} speechToText={speechToText}>
      <SourceImporterProvider importer={importer}>
        <UiPreferencesProvider createStore={openPreferences}>
          <ArtifactServicesProvider archive={archive} now={clock}>
            <DiagramLayoutProvider layout={diagramLayout}>
              <WorkshopProvider createStore={openBrowserStore}>{children}</WorkshopProvider>
            </DiagramLayoutProvider>
          </ArtifactServicesProvider>
        </UiPreferencesProvider>
      </SourceImporterProvider>
    </FacilitationServicesProvider>
  );
}
