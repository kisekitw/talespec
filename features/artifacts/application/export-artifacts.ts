import { archiveName, buildArtifacts, type ArtifactFile } from "@/features/artifacts/domain/documents";
import type { Workshop } from "@/features/workshop/domain/workshop";

/** Packs text files into one archive the person can download, all under one folder. */
export interface ArtifactArchive {
  pack(folder: string, files: { path: string; content: string }[]): Uint8Array;
}

export type ArtifactExport = { fileName: string; bytes: Uint8Array; files: ArtifactFile[] };

/** One click at the end of a workshop: every artifact, in one archive. */
export function exportArtifacts(workshop: Workshop, deps: { archive: ArtifactArchive; now: () => Date }): ArtifactExport {
  const now = deps.now();
  const files = buildArtifacts(workshop, now);
  const fileName = archiveName(workshop, now);
  return { fileName, bytes: deps.archive.pack(fileName.replace(/\.zip$/, ""), files), files };
}
