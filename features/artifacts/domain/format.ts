/** Text helpers that keep exported files safe to open in Markdown viewers and spreadsheets. */

/** Keeps free text on one line, so it cannot start a heading, list, or code block of its own. */
export function oneLine(text: string): string {
  return text.replace(/\s*\r?\n\s*/g, " ").trim();
}

/** One Markdown table cell: pipes escaped, line breaks flattened. */
export function cell(text: string): string {
  return text.replace(/\r?\n/g, " ").replace(/\|/g, "\\|").trim() || "—";
}

export function table(headers: string[], rows: string[][]): string {
  return [
    `| ${headers.map(cell).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(cell).join(" | ")} |`),
  ].join("\n");
}

/**
 * One CSV field (RFC 4180). A value a spreadsheet would run as a formula
 * (starting with = + - @ or a control character) is prefixed with an
 * apostrophe so opening the file never executes it.
 */
export function csvField(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV with a UTF-8 byte-order mark and CRLF line ends, so Excel opens Chinese text correctly. */
export function csv(headers: string[], rows: string[][]): string {
  return "﻿" + [headers, ...rows].map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}

/** yyyy-mm-dd hh:mm in the given time zone offset (minutes east of UTC). */
export function stamp(date: Date, offsetMinutes = 8 * 60): string {
  const local = new Date(date.getTime() + offsetMinutes * 60_000);
  return local.toISOString().slice(0, 16).replace("T", " ");
}
