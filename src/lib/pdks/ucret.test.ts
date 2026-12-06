import { describe, expect, it } from "vitest";
import { donemTopla, ucretHesapla, type BordroAlani } from "./hesap";

const ALANLAR = new Map<number, BordroAlani>([
  [1, { kod: 1, ad: "Normal Çalışma", kisaAd: "N.Ç.", tur: "N", katsayi: 0 }],
  [2, { kod: 2, ad: "%50 Fazla Mesai", kisaAd: "%50", tur: "M", katsayi: 50 }],
  [3, { kod: 3, ad: "%100 Fazla Mesai", kisaAd: "%100", tur: "M", katsayi: 100 }],
]);

const girdi = { maas: 6_500_000, saatUcreti: 21_667, mesaiSaatUcreti: 0, yol: 0, yemek: 0, donemSaati: 18_000, ekKazanc: 0, ekKesinti: 0, maasOdenen: 0, mesaiOdenen: 0, devir: 0 };

describe("ücret hesabı (DigiAccess bordrosu)", () => {
  it("Ümit Kına Eylül 2026: 300 sa normal = 65.000,00 TL, %50 5:20 = 1.733,33 TL", () => {
    const t = donemTopla([]);
    t.alanlar = { 1: 18_000, 2: 320 };
    const u = ucretHesapla(t, girdi, ALANLAR);
    expect(u.normalUcret).toBe(6_500_000);
    expect(u.mesaiUcret).toBe(173_333);
    expect(u.odenecek).toBe(6_673_333);
  });

  it("kesinti ücretleri = süre × maaş ÷ 300 sa (DigiAccess 2013 Temmuz: maaş 1.400, devamsızlık 10:00 = 46,67, geç 4:41 = 21,86, erken 3:57 = 18,43)", () => {
    const t = donemTopla([]);
    t.alanlar = { 1: 16_882 };
    Object.assign(t, { devamsizlik: 600, devamsizlikCeza: 600, gec: 281, gecCeza: 281, erken: 237, erkenCeza: 237 });
    const u = ucretHesapla(t, { ...girdi, maas: 140_000 }, ALANLAR);
    expect(u.kesintiler).toEqual({ devamsizlik: 4_667, gec: 2_186, eksik: 0, erken: 1_843, devamsizlikCeza: 4_667, gecCeza: 2_186, eksikCeza: 0, erkenCeza: 1_843 });
    // Kesintiler bilgi amaçlıdır; hakedişten ayrıca düşülmez (DigiAccess UCRET1 = 1.313,04)
    expect(u.normalUcret).toBe(131_304);
  });

  it("maaşı olmayan saat ücretli personelde karttaki saat ücreti kullanılır", () => {
    const t = donemTopla([]);
    t.alanlar = { 1: 600 };
    const u = ucretHesapla(t, { ...girdi, maas: 0, saatUcreti: 15_000 }, ALANLAR);
    expect(u.normalUcret).toBe(150_000);
  });
});
