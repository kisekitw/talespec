import { strToU8, zipSync } from "fflate";
import type { ArtifactArchive } from "@/features/artifacts/application/export-artifacts";

/** A standard .zip with every file under one folder, so unzipping never scatters files. */
export function createZipArchive(): ArtifactArchive {
  return {
    pack(folder, files) {
      return zipSync(Object.fromEntries(files.map((file) => [`${folder}/${file.path}`, strToU8(file.content)])), { level: 6 });
    },
  };
}
