import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createZipArchive } from "./zip-archive";

describe("zip archive", () => {
  it("packs every file under one folder, keeping UTF-8 text intact", () => {
    const bytes = createZipArchive().pack("talespec-alphorn", [
      { path: "summary.md", content: "# 摘要" },
      { path: "features/alphorn.feature", content: "Feature: 租車" },
    ]);
    const files = unzipSync(bytes);
    expect(Object.keys(files).sort()).toEqual(["talespec-alphorn/features/alphorn.feature", "talespec-alphorn/summary.md"]);
    expect(strFromU8(files["talespec-alphorn/summary.md"]!)).toBe("# 摘要");
  });
});
