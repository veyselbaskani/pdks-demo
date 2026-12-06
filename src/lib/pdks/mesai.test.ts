import { describe, expect, it } from "vitest";
import type { BordroAlani } from "./hesap";
import { gunMesaisi, kesilenDakika } from "./mesai";

const ALANLAR = new Map<number, BordroAlani>([
  [1, { kod: 1, ad: "Normal Çalışma", kisaAd: "N.Ç.", tur: "N", katsayi: 0 }],
  [2, { kod: 2, ad: "%50 Fazla Mesai", kisaAd: "%50", tur: "M", katsayi: 50 }],
  [3, { kod: 3, ad: "%100 Fazla Mesai", kisaAd: "%100", tur: "M", katsayi: 100 }],
  [4, { kod: 4, ad: "Ücretsiz İzin", kisaAd: "Ü.İ.", tur: "B", katsayi: 0 }],
]);

describe("günlük mesai", () => {
  it("bordrodaki gibi hesaplanır: 65.000 / 300 sa, %50 5:20 = 1.733,33 TL", () => {
    const m = gunMesaisi({ alanlar: { 1: 450, 2: 320 } }, ALANLAR, (6_500_000 * 60) / 18_000);
    expect(m?.dk).toBe(320);
    expect(m?.alanlar).toEqual({ 2: 320 });
    expect(Math.round(m!.ucret)).toBe(173_333);
  });

  it("%100 mesai iki kat, normal ve bilgi alanları sayılmaz", () => {
    const m = gunMesaisi({ alanlar: { 1: 450, 3: 60, 4: 30 } }, ALANLAR, 10_000);
    expect(m).toEqual({ alanlar: { 3: 60 }, dk: 60, ucret: 20_000 });
  });

  it("mesaisi olmayan gün null", () => {
    expect(gunMesaisi({ alanlar: { 1: 450, 2: 0 } }, ALANLAR, 10_000)).toBeNull();
  });
});

describe("kesilen dakika", () => {
  it("devamsızlık, geç, erken ve eksik cezaları toplanır", () => {
    expect(kesilenDakika({ devamsizlikCeza: 600, gecCeza: 18, erkenCeza: 26, eksikCeza: 0 })).toBe(644);
  });
});
