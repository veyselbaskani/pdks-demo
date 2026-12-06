import { describe, expect, it } from "vitest";
import { BOS_CEZA, cezaUygula, donemFarkiUygula, donemGunFarkiUygula, donemTopla, gunHesapla, type CezaAyarlari, type PuantajTablosu } from "./hesap";

// DigiAccess aylık puantajı (DigiAccess.exe, GCEZA kullanımı) ile aynı sıra ve sınırlar
const toplam = (alanlar: Record<number, number>, ek: Partial<ReturnType<typeof donemTopla>> = {}) => ({ ...donemTopla([]), alanlar, ...ek });
const ayar = (k1: number | null, k2: number | null, k3: number | null, dev: number | null, ekle: number | null): CezaAyarlari => ({
  kesintiAlanlari: [k1, k2, k3],
  devamsizlikAlani: dev,
  eklemeAlani: ekle,
});

describe("ceza kesintileri (DigiAccess GCEZA)", () => {
  it("hepsi Normal Çalışma ve yüzde 0 iken sonuç değişmez", () => {
    const t = toplam({ 1: 10_000, 2: 300 }, { devamsizlik: 600, devamsizlikCeza: 600, gec: 30, gecCeza: 30, erken: 20, erkenCeza: 20, eksik: 50, eksikCeza: 50 });
    expect(cezaUygula(t, ayar(1, 1, 1, 1, 1))).toEqual({ 1: 10_000, 2: 300 });
  });

  it("ceza yüzdesi kadar fazlası Normal Çalışma'dan düşülür", () => {
    // geç 60 dk, %50 ceza → ceza 90 dk; 60 dk eklenir, 90 dk düşülür
    const t = toplam({ 1: 10_000 }, { gec: 60, gecCeza: 90 });
    expect(cezaUygula(t, ayar(1, 1, 1, 1, 1))).toEqual({ 1: 9_970 });
  });

  it("alan yetmezse sıradaki alandan düşülür, 3. alan da yetmezse sıfırlanır", () => {
    const t = toplam({ 1: 100, 2: 50, 3: 30 }, { gecCeza: 170 });
    expect(cezaUygula(t, ayar(1, 2, 3, null, null))).toEqual({ 1: 0, 2: 0, 3: 10 });
    expect(cezaUygula(toplam({ 1: 100, 2: 50, 3: 30 }, { gecCeza: 500 }), ayar(1, 2, 3, null, null))).toEqual({ 1: 0, 2: 0, 3: 0 });
    expect(cezaUygula(toplam({ 1: 100, 2: 50, 3: 30 }, { gecCeza: 120 }), ayar(1, 2, 3, null, null))).toEqual({ 1: 0, 2: 30, 3: 30 });
  });

  it("devamsızlık cezası kendi alanından düşülür, artanı Alan 1'e kalır", () => {
    const t = toplam({ 1: 1_000, 4: 200 }, { devamsizlikCeza: 300 });
    expect(cezaUygula(t, ayar(1, null, null, 4, null))).toEqual({ 1: 900, 4: 0 });
  });

  it("alan seçilmemişse hiçbir şey eklenmez ve düşülmez", () => {
    const t = toplam({ 1: 1_000 }, { devamsizlik: 600, devamsizlikCeza: 600, gec: 30, gecCeza: 45 });
    expect(cezaUygula(t, BOS_CEZA)).toEqual({ 1: 1_000 });
  });

  it("günlük ceza: süre + süre × yüzde / 100 (tam sayı bölmesi), devamsızlığa ceza süresi eklenir", () => {
    const pt: PuantajTablosu = {
      kod: 1, ad: "T", giris: 480, gecGelmeTol: 485, erkenGelmeTol: 470, cikis: 1080, erkenCikmaTol: 1075, gecCikmaTol: 1090,
      gunDonum: 360, gunBitis: 1800, calisilmasiGereken: 600, devamsizlikCeza: 120, gecCeza: 50, eksikCeza: 0, erkenCeza: 25,
      dilimler: [{ alan: 1, bas: 480, bit: 1080, min: 0, mak: 600 }], molalar: [],
    };
    const alanlar = new Map([[1, { kod: 1, ad: "Normal Çalışma", kisaAd: "N.Ç.", tur: "N" as const, katsayi: 0 }]]);
    const ayarlar = { mesaiYuvarlama: 10, tekrarTolerans: 1 };
    const gec = gunHesapla({ tarih: "2026-03-02", mesai: pt, tatil: null, izinler: [], okumalar: [513, 1061] }, alanlar, ayarlar);
    expect([gec.gec, gec.gecCeza, gec.erken, gec.erkenCeza]).toEqual([33, 49, 19, 23]);
    const yok = gunHesapla({ tarih: "2026-03-02", mesai: pt, tatil: null, izinler: [], okumalar: [] }, alanlar, ayarlar);
    expect([yok.devamsizlik, yok.devamsizlikCeza]).toEqual([600, 720]);
  });
});

describe("dönemlik çalışma eksiği / fazlası (DigiAccess UCRETLER.AYS)", () => {
  const fark = (eksik: number, fazla: number) => ({ eksikSure: eksik, eksikAlan: 1, fazlaSure: fazla, fazlaAlan: 1 });

  it("31 günlük ay: 10:00 fazla Normal Çalışma'dan düşülür (310 → 300 saat)", () => {
    expect(donemFarkiUygula({ 1: 18_600, 2: 270 }, fark(0, 600))).toEqual({ 1: 18_000, 2: 270 });
    // Velat Taştekin, Ekim 2026: 10:07 geç kalma 310 saatten düşülmüş (17.993 dk); 300 saate göre 17.393 dk kalır
    expect(donemFarkiUygula({ 1: 17_993 }, fark(0, 600))).toEqual({ 1: 17_393 });
  });

  it("28 günlük Şubat: 20:00 eksik eklenir, devamsızlık olsa da (DigiAccess 2011 Şubat: 280 − 10 + 20 = 290)", () => {
    expect(donemFarkiUygula({ 1: 16_200 }, fark(1_200, 0))).toEqual({ 1: 17_400 });
  });

  it("gün de düzeltilir (SSK Günü): DigiAccess UCRETLER.GUN1 kayıtları", () => {
    const g = (eksik: number, eksikGun: number, fazla: number, fazlaGun: number) => ({ ...fark(eksik, fazla), eksikGun, fazlaGun });
    // 31 günlük ay, devamsızlık yok: 31 → 30; 2014 Ekim: 31 − 6 devamsız = 25 → 24
    expect(donemGunFarkiUygula({ 1: 31, 2: 3 }, g(0, 0, 600, 1))).toEqual({ 1: 30, 2: 3 });
    expect(donemGunFarkiUygula({ 1: 25 }, g(0, 0, 600, 1))).toEqual({ 1: 24 });
    // 28 günlük Şubat 28 + 2 = 30; 29 günlük Şubat, 3 devamsız: 26 + 1 = 27
    expect(donemGunFarkiUygula({ 1: 28 }, g(1_200, 2, 0, 0))).toEqual({ 1: 30 });
    expect(donemGunFarkiUygula({ 1: 26 }, g(600, 1, 0, 0))).toEqual({ 1: 27 });
    // Süre 0 ise gün de değişmez; gün sıfırın altına inmez
    expect(donemGunFarkiUygula({ 1: 30 }, g(0, 0, 0, 1))).toEqual({ 1: 30 });
    expect(donemGunFarkiUygula({}, g(0, 0, 600, 1))).toEqual({ 1: 0 });
  });

  it("alan seçilmemişse ya da süre 0 ise değişmez, alan sıfırın altına inmez", () => {
    expect(donemFarkiUygula({ 1: 1_000 }, { eksikSure: 600, eksikAlan: null, fazlaSure: 600, fazlaAlan: null })).toEqual({ 1: 1_000 });
    expect(donemFarkiUygula({ 1: 1_000 }, fark(0, 0))).toEqual({ 1: 1_000 });
    expect(donemFarkiUygula({ 1: 300 }, fark(0, 600))).toEqual({ 1: 0 });
  });
});
