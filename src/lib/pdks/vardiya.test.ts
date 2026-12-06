import { describe, expect, it } from "vitest";
import { gerekliAraDinlenmesi, SAAT } from "./mevzuat";
import { POSTA_SISTEMLERI, VARDIYA_SABLONLARI } from "./sablonlar";
import { tatilBul, yilinTatilleri } from "./tatiller";
import {
  brutSure,
  geceSuresi,
  geceVardiyasiMi,
  haftalikNet,
  netSure,
  postaSistemiDogrula,
  uygunMu,
  vardiyaDogrula,
  type PostaSistemi,
  type Vardiya,
} from "./vardiya";

const sablon = (kod: string) => VARDIYA_SABLONLARI.find((v) => v.kod === kod)!;
const sistem = (kod: string) => POSTA_SISTEMLERI.find((s) => s.kod === kod)!;

describe("süre hesapları", () => {
  it("gece yarısını geçen vardiya", () => {
    const g = { gun: 1 as const, baslangic: "23:00", bitis: "07:00", mola: 30 };
    expect(brutSure(g)).toBe(8 * SAAT);
    expect(netSure(g)).toBe(7.5 * SAAT);
    expect(geceSuresi(g)).toBe(7 * SAAT);
    expect(geceVardiyasiMi(g)).toBe(true);
  });

  it("sabahın erken saatleri önceki gecenin dönemine sayılır", () => {
    const g = { gun: 1 as const, baslangic: "00:00", bitis: "08:00", mola: 30 };
    expect(geceSuresi(g)).toBe(6 * SAAT);
    expect(geceVardiyasiMi(g)).toBe(true);
  });

  it("akşam vardiyası gece postası sayılmaz", () => {
    const g = { gun: 1 as const, baslangic: "14:00", bitis: "22:00", mola: 30 };
    expect(geceSuresi(g)).toBe(2 * SAAT);
    expect(geceVardiyasiMi(g)).toBe(false);
  });

  it("m.68 ara dinlenmesi eşikleri", () => {
    expect(gerekliAraDinlenmesi(4 * SAAT)).toBe(15);
    expect(gerekliAraDinlenmesi(4 * SAAT + 1)).toBe(30);
    expect(gerekliAraDinlenmesi(7.5 * SAAT)).toBe(30);
    expect(gerekliAraDinlenmesi(7.5 * SAAT + 1)).toBe(60);
  });
});

describe("şablonlar", () => {
  it.each(["STD-5G", "STD-5.5G", "STD-6G"])("%s tam 45 saat ve yasaya uygun", (kod) => {
    const v = sablon(kod);
    expect(haftalikNet(v)).toBe(45 * SAAT);
    expect(vardiyaDogrula(v)).toEqual([]);
  });

  it("ofis ve kısmi süreli şablonlar uygun", () => {
    expect(vardiyaDogrula(sablon("OFIS-40"))).toEqual([]);
    expect(vardiyaDogrula(sablon("KISMI-20"))).toEqual([]);
  });

  it("mevcut 08–19 düzeni yıllık 270 saat sınırını aşar", () => {
    const v = sablon("MEVCUT-0819");
    expect(haftalikNet(v)).toBe(54.5 * SAAT);
    const b = vardiyaDogrula(v);
    expect(b).toHaveLength(1);
    expect(b[0]).toMatchObject({ seviye: "ihlal", madde: "m.41" });
  });

  it.each(["2X8", "3X8", "3X8-B"])("%s posta sistemi uygun", (kod) => {
    expect(postaSistemiDogrula(sistem(kod))).toEqual([]);
  });

  it("2x12 gece postası sadece istisna + onayla, uyarı olarak geçer", () => {
    const b = postaSistemiDogrula(sistem("2X12"));
    expect(uygunMu(b)).toBe(true);
    expect(b.every((x) => x.seviye === "uyari" && x.madde === "m.69")).toBe(true);
  });
});

describe("ihlaller", () => {
  const tek = (baslangic: string, bitis: string, mola: number, gun = 1 as const): Vardiya => ({
    kod: "T",
    ad: "Test",
    gunler: [{ gun, baslangic, bitis, mola }],
  });

  it("11 saati aşan günlük çalışma", () => {
    const b = vardiyaDogrula(tek("07:00", "20:00", 60));
    expect(b.map((x) => x.madde)).toContain("m.63");
  });

  it("yetersiz ara dinlenmesi", () => {
    const b = vardiyaDogrula(tek("08:00", "17:00", 30));
    expect(b.map((x) => x.madde)).toContain("m.68");
  });

  it("istisna olmadan 7,5 saati aşan gece çalışması", () => {
    const b = vardiyaDogrula(tek("20:00", "06:00", 60));
    expect(b).toContainEqual(expect.objectContaining({ seviye: "ihlal", madde: "m.69" }));
  });

  it("haftanın 7 günü çalışma hafta tatilini ihlal eder", () => {
    const v: Vardiya = {
      kod: "T",
      ad: "Test",
      gunler: ([1, 2, 3, 4, 5, 6, 7] as const).map((gun) => ({ gun, baslangic: "09:00", bitis: "14:00", mola: 30 })),
    };
    expect(vardiyaDogrula(v).map((x) => x.madde)).toContain("m.46");
  });

  it("aradaki dinlenme 11 saatten kısa olan posta geçişi", () => {
    const s: PostaSistemi = {
      kod: "T",
      ad: "Test",
      rotasyonHafta: 1,
      postalar: [
        { kod: "A", ad: "A", gunler: [{ gun: 7, baslangic: "14:00", bitis: "22:00", mola: 30 }] },
        { kod: "B", ad: "B", gunler: [{ gun: 1, baslangic: "06:00", bitis: "14:00", mola: 30 }] },
      ],
    };
    expect(postaSistemiDogrula(s)).toContainEqual(
      expect.objectContaining({ seviye: "ihlal", madde: "m.69" }),
    );
  });
});

describe("genel tatiller", () => {
  it("2026 tatilleri", () => {
    expect(tatilBul("2026-10-29")?.ad).toBe("Cumhuriyet Bayramı");
    expect(tatilBul("2026-10-28")?.yarimGun).toBe(true);
    expect(tatilBul("2026-03-19")).toMatchObject({ ad: "Ramazan Bayramı arifesi", yarimGun: true });
    expect(tatilBul("2026-05-30")?.ad).toBe("Kurban Bayramı 4. gün");
    expect(tatilBul("2026-05-31")).toBeUndefined();
  });

  it("tam ve yarım gün sayısı", () => {
    const t = yilinTatilleri(2026);
    expect(t.filter((x) => !x.yarimGun)).toHaveLength(14);
    expect(t.filter((x) => x.yarimGun)).toHaveLength(3);
  });
});
