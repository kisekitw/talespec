import { describe, expect, it, vi } from "vitest";
import { workshops } from "@/features/workshop/domain/catalog";
import { exportArtifacts } from "./export-artifacts";

describe("exportArtifacts", () => {
  it("packs every artifact under one dated archive name", () => {
    const pack = vi.fn(() => new Uint8Array([1, 2, 3]));
    const workshop = workshops[0]!;
    const result = exportArtifacts(workshop, { archive: { pack }, now: () => new Date("2026-12-09T01:00:00Z") });
    expect(result.fileName).toBe(`talespec-${workshop.id}-20261209.zip`);
    expect(result.bytes).toEqual(new Uint8Array([1, 2, 3]));
    expect(pack).toHaveBeenCalledWith(`talespec-${workshop.id}-20261209`, result.files);
    expect(result.files).toHaveLength(7);
    expect(result.files.map((file) => file.path)).toContain("planning.md");
  });
});
