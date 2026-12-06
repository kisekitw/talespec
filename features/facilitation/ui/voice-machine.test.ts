import { describe, expect, it } from "vitest";
import { demoUtterance, formatElapsed, voiceErrorCopy } from "@/features/facilitation/ui/voice-machine";

describe("voice session copy", () => {
  it("formats elapsed time and labels a demo transcript", () => {
    expect(formatElapsed(0)).toBe("0:00");
    expect(formatElapsed(65000)).toBe("1:05");
    expect(demoUtterance("想看哪一場")).toContain("示範辨識");
    expect(demoUtterance("想看哪一場")).toContain("想看哪一場");
  });

  it("explains a denied microphone without dropping the person into a dead end", () => {
    expect(voiceErrorCopy("denied")).toContain("麥克風沒有開");
    expect(voiceErrorCopy("unsupported")).toContain("改打字");
  });
});