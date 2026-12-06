import { describe, expect, it } from "vitest";
import { gunKisaAdi, haftaSonuMu } from "./zaman";

describe("gün adları", () => {
  it("tarihin yanındaki kısa gün adı", () => {
    expect(gunKisaAdi("2026-10-01")).toBe("Per");
    expect(gunKisaAdi("2026-10-03 08:00:00")).toBe("Cmt");
    expect(gunKisaAdi("2026-10-05")).toBe("Pzt");
    expect(gunKisaAdi(null)).toBe("");
  });

  it("hafta sonu", () => {
    expect(haftaSonuMu("2026-10-03")).toBe(true);
    expect(haftaSonuMu("2026-10-04")).toBe(true);
    expect(haftaSonuMu("2026-10-05")).toBe(false);
  });
});
