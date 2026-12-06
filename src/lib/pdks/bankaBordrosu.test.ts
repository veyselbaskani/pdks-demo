import { describe, expect, it } from "vitest";
import { ayBul, bankaDosyasiOku, eslesmeAnahtari, eslestir, type EslesmePersoneli, type Hucre } from "./bankaBordrosu";

// Mali müşavir bordrosunun yapısı (yapı gerçek dosyadan, kişiler kurgusal): üstte kurum bilgisi, 10. satırda başlık,
// her personelden sonra iki ara bilgi satırı, en altta toplamlar
const bos = (n: number): Hucre[] => Array(n).fill(null);
const ara = (m: string) => Array(25).fill(m);
const musavir: Hucre[][] = [
  ["Kurum Adı", "Kurum Adı", "FİRMA", ...bos(5), "Adres"],
  ...Array.from({ length: 4 }, () => bos(25)),
  ["Vergi Dairesi", "Vergi Dairesi", "ÖRNEK", ...bos(5), "Ay / Yıl ", "Ay / Yıl ", "Ay / Yıl ", "EYLÜL / 2026"],
  bos(25),
  bos(25),
  bos(25),
  ["#", "Adı Soyadı", "TCKN", "Eksik Gün ", ...bos(19), "N.Ödenen", "İmza"],
  [1, "AYLA ORAN", "10000000001", ...bos(20), 28075.5, ""],
  ara("Normal Gün (30G): 33.030,00 B"),
  ara("Net Kazanç: 28.075,50"),
  [2, "MEHMET  REŞAT DEMİRCİ", "12345678901", ...bos(20), 7486.8, ""],
  ara("Normal Gün (8G): 8.808,00 B"),
  [null, "Toplamlar: ", ...bos(21), 35562.3],
];

describe("bankaDosyasiOku", () => {
  it("mali müşavir bordrosundan ad, TCKN, net tutar ve ayı okur; ara satırları ve toplamı atlar", () => {
    const d = bankaDosyasiOku(musavir);
    expect(d.ay).toBe("2026-09");
    expect(d.satirlar).toEqual([
      { satirNo: 11, ad: "AYLA ORAN", tckn: "10000000001", kart: null, net: 2807550 },
      { satirNo: 14, ad: "MEHMET REŞAT DEMİRCİ", tckn: "12345678901", kart: null, net: 748680 },
    ]);
    expect(d.uyarilar).toEqual([]);
  });

  it("programın şablonunu (Kart No, metin tutar) okur", () => {
    const d = bankaDosyasiOku([
      ["Ay / Yıl", "EKİM / 2026"],
      [],
      ["#", "Adı Soyadı", "TCKN", "Kart No", "N.Ödenen"],
      [1, "TUNA KOR", "", "00037", "28.075,50"],
      [2, "VEDAT TAŞKIN", null, "00014", ""],
    ]);
    expect(d.ay).toBe("2026-10");
    expect(d.satirlar).toEqual([{ satirNo: 4, ad: "TUNA KOR", tckn: null, kart: "00037", net: 2807550 }]);
  });

  it("okunamayan tutarı uyarır, başlık yoksa açıklayıcı hata verir", () => {
    const d = bankaDosyasiOku([["Adı Soyadı", "Net Ödenen"], ["ALİ VELİ", "yirmi bin"], ["AYŞE", 100]]);
    expect(d.uyarilar[0]).toContain("ALİ VELİ");
    expect(d.satirlar).toHaveLength(1);
    expect(() => bankaDosyasiOku([["a", "b"]])).toThrow(/Adı Soyadı/);
  });

  it("ayı sayfa adından da bulur", () => {
    expect(bankaDosyasiOku([["Adı Soyadı", "N.Ödenen"], ["X", 1]], "2026-EYLÜL  AYI MAAŞ BORDROSU").ay).toBe("2026-09");
    expect(ayBul("09/2026")).toBe("2026-09");
    expect(ayBul("Ağustos 2027")).toBe("2027-08");
    expect(ayBul("bilgi yok")).toBeNull();
  });
});

describe("eslestir", () => {
  const P: EslesmePersoneli[] = [
    { id: 1, kart: "000037", ad: "TUNA", soyad: "KOR", tckn: null, aktif: true },
    { id: 2, kart: "000055", ad: "GÜLCİHAN", soyad: "ALGAN", tckn: null, aktif: true },
    { id: 3, kart: "000060", ad: "FERHAT", soyad: "", tckn: null, aktif: true },
    { id: 4, kart: "000070", ad: "ALİ", soyad: "ÖRNEK", tckn: "11111111111", aktif: true },
    { id: 5, kart: "000080", ad: "MEHMET", soyad: "A", tckn: null, aktif: true },
  ];
  const s = (ad: string, ek: Partial<{ tckn: string; kart: string }> = {}) => ({ satirNo: 1, ad, tckn: ek.tckn ?? null, kart: ek.kart ?? null, net: 100 });

  it("hatırlanan → TCKN → kart → ad sırasıyla eşler; birini iki kez vermez", () => {
    const satirlar = [s("ALİ YILMAZ", { tckn: "11111111111" }), s("Tuna Kor"), s("X", { kart: "55" }), s("RESMİ AD", { tckn: "22222222222" }), s("TUNA KOR")];
    const r = eslestir(satirlar, P, new Map([["tc:22222222222", 5]]));
    expect(r).toEqual([
      { personelId: 4, neden: "tckn" },
      { personelId: 1, neden: "ad" },
      { personelId: 2, neden: "kart" },
      { personelId: 5, neden: "hatirlanan" },
      { personelId: null, neden: null },
    ]);
  });

  it("adı tek bir personelle tutan satıra öneri verir", () => {
    expect(eslestir([s("FERHAT DEMİRCİ")], P, new Map())).toEqual([{ personelId: 3, neden: "oneri" }]);
    expect(eslesmeAnahtari(s("Ferhat  Demirci"))).toBe("ad:FERHAT DEMİRCİ");
    expect(eslesmeAnahtari(s("X", { tckn: "1".repeat(11) }))).toBe("tc:11111111111");
  });
});
