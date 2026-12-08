import { describe, expect, it } from "vitest";
import { cell, csv, csvField, stamp, table } from "./format";

describe("export formatting", () => {
  it("keeps a Markdown table cell on one line and escapes pipes", () => {
    expect(cell("a|b\nc")).toBe("a\\|b c");
    expect(cell("  ")).toBe("—");
    expect(table(["x"], [["1"]])).toBe("| x |\n| --- |\n| 1 |");
  });

  it("quotes CSV fields that need it", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvField("two\nlines")).toBe('"two\nlines"');
  });

  it("defuses values a spreadsheet would run as formulas", () => {
    expect(csvField("=HYPERLINK(\"x\")")).toBe("\"'=HYPERLINK(\"\"x\"\")\"");
    expect(csvField("+1")).toBe("'+1");
    expect(csvField("-2")).toBe("'-2");
    expect(csvField("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("writes CSV with a BOM and CRLF line ends", () => {
    expect(csv(["a", "b"], [["1", "2"]])).toBe("﻿a,b\r\n1,2\r\n");
  });

  it("stamps the time in Taipei", () => {
    expect(stamp(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09 07:30");
  });
});
