/** DigiAccess tablolarını yeni sistemin yapılarına çevirir (aktarım ve doğrulama ortak kullanır). */
import type { BordroAlani, Dilim, Mola, PuantajTablosu, TatilTablosu } from "../pdks/hesap";
import type { GdbOkuyucu, Satir } from "./gdb";

const sayi = (x: unknown): number | null => (typeof x === "number" && x >= 0 ? x : null);
const s = (x: unknown) => (typeof x === "string" ? x.trim() : "");

export function puantajTablosu(r: Satir): PuantajTablosu {
  const dilimler: Dilim[] = [];
  for (let i = 1; i <= 6; i++) {
    const alan = sayi(r[`CSEBA${i}`]);
    const bas = sayi(r[`BASLAMAS${i}`]);
    const bit = sayi(r[`BITISS${i}`]);
    if (!alan || bas === null || bit === null) continue;
    dilimler.push({ alan, bas, bit, min: sayi(r[`MINSURE${i}`]) ?? 0, mak: sayi(r[`MAKSURE${i}`]) ?? 0 });
  }
  const molalar: Mola[] = [];
  for (let i = 1; i <= 8; i++) {
    const bas = sayi(r[`MBAS${i}`]);
    const bit = sayi(r[`MBIT${i}`]);
    if (bas === null || bit === null || bit <= bas) continue;
    molalar.push({ ad: s(r[`MAD${i}`]) || "Mola", bas, bit });
  }
  return {
    kod: Number(r.KOD),
    ad: s(r.AD),
    giris: sayi(r.IGIRISS),
    gecGelmeTol: sayi(r.GGTOL),
    erkenGelmeTol: sayi(r.EGTOL),
    cikis: sayi(r.DCIKISS),
    erkenCikmaTol: sayi(r.ECTOL),
    gecCikmaTol: sayi(r.GCTOL),
    gunDonum: sayi(r.GDSAAT),
    gunBitis: sayi(r.GUNBIT),
    calisilmasiGereken: sayi(r.DEVAMSIZLIK) ?? 0,
    devamsizlikCeza: sayi(r.DEVCEZA) ?? 0,
    gecCeza: sayi(r.GECCEZA) ?? 0,
    eksikCeza: sayi(r.EKSIKCEZA) ?? 0,
    erkenCeza: sayi(r.ERCEZA) ?? 0,
    dilimler,
    molalar,
  };
}

export const puantajTablolari = (g: GdbOkuyucu) => g.tablo("PUANBILGI").map(puantajTablosu);

export function tatilTablolari(g: GdbOkuyucu): TatilTablosu[] {
  return g.tablo("TATIL").map((r) => ({
    kod: Number(r.KOD),
    ad: s(r.AD),
    hakedilen: sayi(r.HSURE) ?? 0,
    bordroAlani: sayi(r.HSBALAN),
    sskGun: sayi(r.SSKSURE) ?? 0,
    hesapTuru: Number(s(r.HTUR) || 2),
  }));
}

export function bordroAlanlari(g: GdbOkuyucu): BordroAlani[] {
  return g.tablo("BORDRO").map((r) => ({
    kod: Number(r.KOD),
    ad: s(r.AD),
    kisaAd: s(r.KAD) || s(r.AD),
    tur: (["N", "M", "B"].includes(s(r.BKOD)) ? s(r.BKOD) : "N") as "N" | "M" | "B",
    katsayi: sayi(r.CARPAN) ?? 0,
  }));
}
