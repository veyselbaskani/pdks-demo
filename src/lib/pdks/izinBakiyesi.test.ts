import { describe, expect, it } from "vitest";
import { izinBakiyesi, kullanilanGun, yillikIzinHakki } from "./izinBakiyesi";

const p = (iseGiris: string | null, v: { istenCikis?: string; dogum?: string; duzeltme?: number } = {}) => ({
  iseGiris, istenCikis: v.istenCikis ?? null, dogum: v.dogum ?? "1990-01-01", duzeltme: v.duzeltme ?? 0,
});

describe("yıllık izin hakkı", () => {
  it("kıdem sınırları", () => {
    expect([0, 1, 5, 6, 14, 15, 20].map((k) => yillikIzinHakki(k, 30))).toEqual([0, 14, 14, 20, 20, 26, 26]);
  });
  it("18 yaş ve altı, 50 yaş ve üstü en az 20 gün", () => {
    expect([18, 19, 49, 50].map((y) => yillikIzinHakki(1, y))).toEqual([20, 14, 14, 20]);
    expect(yillikIzinHakki(15, 55)).toBe(26);
  });
});

describe("izin bakiyesi", () => {
  it("bir yıl dolmadan hak yok, sonraki hak görünür", () => {
    expect(izinBakiyesi(p("2026-03-01"), 0, "2026-10-31")).toMatchObject({ kidem: 0, hakedilen: 0, kalan: 0, sonrakiTarih: "2027-03-01", sonrakiGun: 14 });
  });
  it("hak ediş tam yıl dönümünde işler", () => {
    expect(izinBakiyesi(p("2025-10-31"), 0, "2026-10-30")?.hakedilen).toBe(0);
    expect(izinBakiyesi(p("2025-10-31"), 0, "2026-10-31")?.hakedilen).toBe(14);
  });
  it("yıllar toplanır, kullanılan ve düzeltme işlenir", () => {
    // 7 yıl: 5×14 + 2×20 = 110
    expect(izinBakiyesi(p("2019-01-06", { duzeltme: -30 }), 12.5, "2026-10-31")).toMatchObject({ kidem: 7, hakedilen: 110, kalan: 67.5 });
  });
  it("yaş, hak edişin olduğu tarihe göre hesaplanır", () => {
    // 2025 başında 49, 2026 başında 50 yaş
    expect(izinBakiyesi(p("2024-02-01", { dogum: "1976-01-01" }), 0, "2026-10-31")?.hakedilen).toBe(14 + 20);
  });
  it("işten ayrılanda hak ediş çıkışta durur", () => {
    expect(izinBakiyesi(p("2020-01-01", { istenCikis: "2023-06-01" }), 0, "2026-10-31")).toMatchObject({ kidem: 3, hakedilen: 42, sonrakiTarih: null });
  });
  it("kullanım hakkı aşarsa eksi görünür", () => {
    expect(izinBakiyesi(p("2025-01-01"), 20, "2026-10-31")?.kalan).toBe(-6);
  });
  it("işe giriş tarihi yoksa hesaplanmaz", () => {
    expect(izinBakiyesi(p(null), 0, "2026-10-31")).toBeNull();
  });
});

describe("kullanılan gün", () => {
  const k = (tarih: string, v: { saatlik?: number; sure?: number; gunlukSure?: number | null } = {}) => ({ tarih, saatlik: 0, sure: 600, gunlukSure: 600, ...v });
  it("tam gün ve saatlik", () => {
    expect(kullanilanGun([k("2026-01-01"), k("2026-01-02", { saatlik: 1, sure: 150 })])).toBe(1.25);
  });
  it("aynı gün iki kez sayılmaz", () => {
    expect(kullanilanGun([k("2026-01-01"), k("2026-01-01")])).toBe(1);
  });
  it("grubun günlük süresi yoksa 7,5 saat sayılır", () => {
    expect(kullanilanGun([k("2026-01-02", { saatlik: 1, sure: 225, gunlukSure: null })])).toBe(0.5);
  });
});
