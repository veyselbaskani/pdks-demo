import { describe, expect, it } from "vitest";
import type { GunSonucu } from "./hesap";
import { puantajDurumuBul } from "./puantajDurumu";

const gun = (tarih: string, v: Partial<GunSonucu> = {}): GunSonucu => ({
  tarih, mesaiTablo: 1, tatilTablo: null, durum: "", giris: 480, cikis: 1140, okumalar: [480, 1140], alanlar: { 1: 600 }, gunler: { 1: 1 },
  gec: 0, erken: 0, eksik: 0, devamsizlik: 0, devamsizGun: 0, gecCeza: 0, erkenCeza: 0, eksikCeza: 0, devamsizlikCeza: 0, eksikOkuma: false,
  ...v,
});
const kisi = (id: number, ...gunler: GunSonucu[]) => ({ personel: { id }, gunler });
const BUGUN = "2026-10-31";

describe("puantaj durumu", () => {
  it("aynı sonuçta uyarı vermez", () => {
    const k = [kisi(1, gun("2026-10-01"))];
    expect(puantajDurumuBul(k, k, BUGUN)).toEqual({ eskiKisi: 0, eskiGun: 0, eksikKisi: 0, eksikGun: 0 });
  });

  it("düzeltilen okumayı eski hesap sayar", () => {
    const kayitli = [kisi(1, gun("2026-10-01", { cikis: null, okumalar: [480], alanlar: {}, eksikOkuma: true }))];
    expect(puantajDurumuBul([kisi(1, gun("2026-10-01"))], kayitli, BUGUN)).toMatchObject({ eskiKisi: 1, eskiGun: 1, eksikGun: 0 });
  });

  it("hiç hesaplanmamış günü eski hesap sayar", () => {
    expect(puantajDurumuBul([kisi(1, gun("2026-10-01"), gun("2026-10-02"))], [kisi(1, gun("2026-10-01"))], BUGUN)).toMatchObject({ eskiKisi: 1, eskiGun: 1 });
  });

  it("eksik okumayı kişi ve gün olarak sayar", () => {
    const g = [kisi(1, gun("2026-10-01", { eksikOkuma: true }), gun("2026-10-02", { eksikOkuma: true })), kisi(2, gun("2026-10-01", { eksikOkuma: true }))];
    expect(puantajDurumuBul(g, g, BUGUN)).toMatchObject({ eksikKisi: 2, eksikGun: 3 });
  });

  it("bugünü ve sonrasını saymaz", () => {
    const g = [kisi(1, gun(BUGUN, { eksikOkuma: true }), gun("2026-11-01", { eksikOkuma: true }))];
    expect(puantajDurumuBul(g, [], BUGUN)).toEqual({ eskiKisi: 0, eskiGun: 0, eksikKisi: 0, eksikGun: 0 });
  });
});
