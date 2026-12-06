import { describe, expect, it } from "vitest";
import { gunZamanlari, topluGunPlani } from "./topluGun";

const HAFTA_ICI = [1, 2, 3, 4, 5];

describe("toplu gün ekleme planı", () => {
  it("Ekim 2026'da hafta içi 22 gün seçili gelir", () => {
    const p = topluGunPlani("2026-10-01", "2026-10-31", HAFTA_ICI, {});
    expect(p).toHaveLength(31);
    expect(p.filter((g) => g.secili)).toHaveLength(22);
    expect(p.find((g) => g.tarih === "2026-10-03")?.secili).toBe(false); // Cumartesi
  });

  it("okuması olan gün kapalı ve seçilemez", () => {
    const g = topluGunPlani("2026-10-01", "2026-10-01", HAFTA_ICI, { "2026-10-01": { okuma: true } })[0];
    expect(g).toMatchObject({ secili: false, kapali: true, not: "okuma var" });
  });

  it("hafta içi bayram ve izin işaretsiz ama açık gelir", () => {
    const p = topluGunPlani("2026-10-28", "2026-10-29", HAFTA_ICI, { "2026-10-28": { izin: "Yıllık İzin" }, "2026-10-29": { tatil: "Resmi Tatil." } });
    expect(p.map((g) => [g.secili, g.kapali, g.not])).toEqual([
      [false, false, "Yıllık İzin"],
      [false, false, "Resmi Tatil."],
    ]);
  });

  it("Cumartesi seçilirse hafta sonu tatil tablosu engel olmaz", () => {
    const g = topluGunPlani("2026-10-03", "2026-10-03", [6], { "2026-10-03": { tatil: "Hafta Tatili Cmt." } })[0];
    expect(g.secili).toBe(true);
    expect(g.not).toBeUndefined();
  });

  it("ters ya da boş aralık boş liste verir", () => {
    expect(topluGunPlani("2026-10-31", "2026-10-01", HAFTA_ICI, {})).toEqual([]);
  });

  it("gece vardiyasında çıkış ertesi güne yazılır", () => {
    expect(gunZamanlari("2026-10-31", "08:00", "19:00")).toEqual({ giris: "2026-10-31 08:00", cikis: "2026-10-31 19:00" });
    expect(gunZamanlari("2026-10-31", "20:00", "06:00")).toEqual({ giris: "2026-10-31 20:00", cikis: "2026-11-01 06:00" });
  });
});
