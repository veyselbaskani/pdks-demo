import { describe, expect, it } from "vitest";
import { tlOku, tlYaz } from "./para";

describe("tutar okuma (Türkçe biçim)", () => {
  it("binlik ayracı nokta, ondalık virgül", () => {
    expect(tlOku("65.000,00")).toBe(6_500_000);
    expect(tlOku("30.000,50")).toBe(3_000_050);
    expect(tlOku("216,67")).toBe(21_667);
    expect(tlOku("1.234.567")).toBe(123_456_700);
  });

  it("virgülsüz noktalı yazım binliktir: 31.000 = otuz bir bin", () => {
    expect(tlOku("31.000")).toBe(3_100_000);
    expect(tlOku("31000")).toBe(3_100_000);
    expect(tlOku("31.5")).toBe(3_150);
  });

  it("boş 0, okunamayan yazım hata verir", () => {
    expect(tlOku("")).toBe(0);
    expect(tlOku(null)).toBe(0);
    expect(() => tlOku("abc")).toThrow(/okunamadı/);
  });

  it("yazılan tutar geri okunur", () => {
    for (const k of [0, 1, 21_667, 6_500_000, 123_456_789]) expect(tlOku(tlYaz(k))).toBe(k);
  });
});
