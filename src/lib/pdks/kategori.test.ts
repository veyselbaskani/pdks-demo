import { describe, expect, it } from "vitest";
import type { BordroAlani } from "./hesap";
import { alanKategorisi, gunTuru, izinMi } from "./kategori";

const ALANLAR = new Map<number, BordroAlani>([
  [1, { kod: 1, ad: "Normal Çalışma", kisaAd: "N.Ç.", tur: "N", katsayi: 0 }],
  [2, { kod: 2, ad: "% 50 Mesai", kisaAd: "%50", tur: "M", katsayi: 50 }],
  [3, { kod: 3, ad: "% 100 Mesai", kisaAd: "%100", tur: "M", katsayi: 100 }],
  [5, { kod: 5, ad: "ResmiTatil", kisaAd: "R.T", tur: "M", katsayi: 0 }],
]);
const gun = (v: Partial<Parameters<typeof gunTuru>[0]>) => ({ okumalar: [], durum: "", tatilTablo: null, alanlar: {}, devamsizlik: 0, eksikOkuma: false, ...v });

describe("ücret kategorileri", () => {
  it("bordro alanlarını kategoriye çevirir", () => {
    expect([1, 2, 3, 5].map((k) => alanKategorisi(ALANLAR.get(k)))).toEqual(["normal", "m50", "m100", "tatil"]);
  });

  it("Türkçe büyük İ ile yazılmış izinleri tanır", () => {
    expect(izinMi("Yıllık İzin")).toBe(true);
    expect(izinMi("Hafta Tatili Cmt.")).toBe(false);
  });

  it("günün baskın türünü bulur", () => {
    expect(gunTuru(gun({ okumalar: [480, 1140], alanlar: { 1: 600 } }), ALANLAR)).toBe("normal");
    expect(gunTuru(gun({ okumalar: [480, 1275], alanlar: { 1: 600, 2: 130 } }), ALANLAR)).toBe("m50");
    expect(gunTuru(gun({ okumalar: [480, 840], tatilTablo: 1, alanlar: { 1: 600, 3: 280 } }), ALANLAR)).toBe("m100");
    expect(gunTuru(gun({ tatilTablo: 3, durum: "Hafta Tatili Cmt.", alanlar: { 1: 600 } }), ALANLAR)).toBe("tatil");
    expect(gunTuru(gun({ durum: "Yıllık İzin", alanlar: { 1: 600 } }), ALANLAR)).toBe("izin");
    expect(gunTuru(gun({ durum: "Devamsız", devamsizlik: 600 }), ALANLAR)).toBe("devamsiz");
    expect(gunTuru(gun({ okumalar: [480], eksikOkuma: true }), ALANLAR)).toBe("eksik");
  });
});
