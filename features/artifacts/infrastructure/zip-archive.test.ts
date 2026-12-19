import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createZipArchive } from "./zip-archive";

describe("zip archive", () => {
  it("packs every file under one folder, keeping UTF-8 text intact", () => {
    const bytes = createZipArchive().pack("talespec-metropolis", [
      { path: "summary.md", content: "# 摘要" },
      { path: "features/metropolis.feature", content: "Feature: 售票" },
    ]);
    const files = unzipSync(bytes);
    expect(Object.keys(files).sort()).toEqual(["talespec-metropolis/features/metropolis.feature", "talespec-metropolis/summary.md"]);
    expect(strFromU8(files["talespec-metropolis/summary.md"]!)).toBe("# 摘要");
  });
});
