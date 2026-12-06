/**
 * Yeni puantaj motorunu DigiAccess'in kendi hesapladığı sonuçlarla karşılaştırır.
 * DigiAccess veritabanı bu bilgisayarda yoksa atlanır.
 */
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { gunHesapla, type BordroAlani, type PuantajTablosu, type TatilTablosu } from "../pdks/hesap";
import { GdbOkuyucu } from "./gdb";
import { bordroAlanlari, puantajTablolari, tatilTablolari } from "./donustur";

const YOL =
  process.env.DIGIACCESS_GDB ??
  ["C:/DigiAccess", "C:/Github/DigiAccess"].map((k) => `${k}/DigiAccess300/Data/DATABASE.GDB`).find((y) => fs.existsSync(y)) ??
  "";

describe.skipIf(!fs.existsSync(YOL))("DigiAccess ile birebir hesap", () => {
  it("2026 günlük puantaj sonuçları DigiAccess ile aynı", () => {
    const g = new GdbOkuyucu(fs.readFileSync(YOL));
    const pt = new Map<number, PuantajTablosu>(puantajTablolari(g).map((t) => [t.kod, t]));
    const tt = new Map<number, TatilTablosu>(tatilTablolari(g).map((t) => [t.kod, t]));
    const alanlar = new Map<number, BordroAlani>(bordroAlanlari(g).map((a) => [a.kod, a]));
    const plana = new Map(g.tablo("PLANA").map((r) => [String(r.TARIH), Number(r.MTKOD)]));
    const plang = new Map(g.tablo("PLANG").map((r) => [String(r.TARIH), Number(r.TTKOD)]));
    const dk = (s: unknown) => {
      if (!s) return null;
      const [a, b] = String(s).split(":").map(Number);
      return a * 60 + b;
    };
    const kayitlar = g.tablo("PUANTAJ").filter((r) => String(r.TARIH) >= "2026-01-01");
    let ayni = 0;
    const farklar: string[] = [];
    for (const r of kayitlar) {
      const tarih = String(r.TARIH);
      const giris = dk(r.GIRIS);
      let cikis = dk(r.CIKIS);
      // Gece yarısını geçen çıkış (DigiAccess'te aynı satırda daha küçük saat)
      if (giris !== null && cikis !== null && cikis < giris && giris - cikis > 600) cikis += 1440;
      const okumalar = [giris, cikis].filter((x): x is number => x !== null);
      const s = gunHesapla(
        { tarih, mesai: pt.get(plana.get(tarih)!) ?? null, tatil: tt.get(plang.get(tarih)!) ?? null, izinler: [], okumalar },
        alanlar,
        { mesaiYuvarlama: 10, tekrarTolerans: 1 },
      );
      const beklenen = [1, 2, 3, 4, 5].map((i) => Number(r[`DAKIKA${i}`] ?? 0));
      const bulunan = [1, 2, 3, 4, 5].map((i) => s.alanlar[i] ?? 0);
      const eB = [r.GECD, r.ERKEND, r.EKSIKD, r.DEVAMSIZLIKD, r.GECCEZAD, r.ERCEZAD, r.EKCEZAD, r.DEVCEZAD].map((x) => Number(x ?? 0));
      const eS = [s.gec, s.erken, s.eksik, s.devamsizlik, s.gecCeza, s.erkenCeza, s.eksikCeza, s.devamsizlikCeza];
      const gB = Number(r.GUN1 ?? 0);
      const gS = s.gunler[1] ?? 0;
      if (beklenen.join() === bulunan.join() && eB.join() === eS.join() && gB === gS) ayni++;
      else if (farklar.length < 15)
        farklar.push(`${r.PKNO} ${tarih} ${r.GIRIS ?? "--"}-${r.CIKIS ?? "--"} DA=[${beklenen}|${eB}|g${gB}] yeni=[${bulunan}|${eS}|g${gS}]`);
    }
    const oran = ayni / kayitlar.length;
    console.log(`DigiAccess ile aynı: ${ayni}/${kayitlar.length} (%${(oran * 100).toFixed(2)})`);
    farklar.forEach((f) => console.log(f));
    expect(oran).toBeGreaterThan(0.995);
  });
});
