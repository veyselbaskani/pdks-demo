import "server-only";
import { alanKategorisi } from "@/lib/pdks/kategori";
import { saatDk, type GunSonucu } from "@/lib/pdks/hesap";
import { buAy, bugun, tarihYaz } from "@/lib/pdks/zaman";
import type { PersonelFiltresi, PersonelSatiri } from "@/lib/veri/personel";
import { kartGoster } from "@/lib/veri/personel";
import { puantajSonuclari } from "@/lib/veri/puantaj";
import { bordroAlanlari } from "@/lib/veri/tanimlar";
import type { Rapor } from "./tur";

export const PUANTAJ_DURUMLARI = {
  tumu: "Tümü",
  devamsiz: "Devamsız Olanlar",
  gec: "Geç Kalanlar",
  erken: "Erken Çıkanlar",
  eksik_sure: "Eksik Süresi Olanlar",
  eksik_calisan: "Eksik Çalışanlar",
  mesai: "Mesaiye Kalanlar",
  mesaiye_gelmeyen: "Mesaiye Gelmeyenler",
  calisan: "Çalışan Personeller",
} as const;
export type PuantajDurumu = keyof typeof PUANTAJ_DURUMLARI;

/** DigiAccess rapor başlıkları (Options.ini [Captions]) */
const BASLIK: Record<PuantajDurumu, string> = {
  tumu: "Günlük Çalışma Bilgileri",
  devamsiz: "Devamsızlık Raporu",
  gec: "Geç Kalanlar Raporu",
  erken: "Erken Çıkanlar Raporu",
  eksik_sure: "Eksik Süresi Olanlar Raporu",
  eksik_calisan: "Eksik Çalışanlar Raporu",
  mesai: "Fazla Mesaiye Kalanlar",
  mesaiye_gelmeyen: "Mesaiye Gelmeyenler",
  calisan: "Çalışan Personel",
};

export interface PuantajSecenekleri {
  bas: string;
  son: string;
  durum: PuantajDurumu;
  ad?: string;
  soyad?: string;
  siralama: "tarih" | "kart" | "ad" | "bolum";
  filtre: PersonelFiltresi;
}

export function puantajSecenekleri(sp: Record<string, string | string[] | undefined>, filtre: PersonelFiltresi): PuantajSecenekleri {
  const p = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  return {
    bas: p("bas") ?? `${buAy()}-01`,
    son: p("son") ?? bugun(),
    durum: (p("pdurum") as PuantajDurumu) ?? "tumu",
    ad: p("ad"),
    soyad: p("soyad"),
    siralama: (p("psira") as PuantajSecenekleri["siralama"]) ?? "tarih",
    filtre,
  };
}

export function durumaUyar(g: GunSonucu, d: PuantajDurumu, mesaiAlanlari: Set<number>): boolean {
  const mesai = Object.entries(g.alanlar).some(([a, dk]) => mesaiAlanlari.has(+a) && dk > 0);
  switch (d) {
    case "devamsiz": return g.devamsizlik > 0;
    case "gec": return g.gec > 0;
    case "erken": return g.erken > 0;
    case "eksik_sure": return g.eksik > 0;
    case "eksik_calisan": return g.okumalar.length > 0 && g.gec + g.erken + g.eksik > 0;
    case "mesai": return mesai;
    case "mesaiye_gelmeyen": return !!g.tatilTablo && g.okumalar.length === 0;
    case "calisan": return g.okumalar.length > 0;
    default: return true;
  }
}

export interface PuantajSatiri {
  p: PersonelSatiri;
  g: GunSonucu;
}

export function puantajSatirlari(s: PuantajSecenekleri): PuantajSatiri[] {
  const alanlar = bordroAlanlari();
  const mesai = new Set([...alanlar.values()].filter((a) => a.tur === "M").map((a) => a.kod));
  const tr = (x: string) => x.toLocaleLowerCase("tr-TR");
  const l = puantajSonuclari(s.bas, s.son, { ...s.filtre, calisma: s.filtre.calisma ?? "hepsi" })
    .filter(({ personel: p }) => (!s.ad || tr(p.ad).includes(tr(s.ad))) && (!s.soyad || tr(p.soyad).includes(tr(s.soyad))))
    .flatMap(({ personel: p, gunler }) => gunler.filter((g) => durumaUyar(g, s.durum, mesai)).map((g) => ({ p, g })));
  const ad = (x: PuantajSatiri) => `${x.p.ad} ${x.p.soyad}`;
  l.sort((a, b) => {
    if (s.siralama === "kart") return a.p.kart_no.localeCompare(b.p.kart_no) || a.g.tarih.localeCompare(b.g.tarih);
    if (s.siralama === "ad") return ad(a).localeCompare(ad(b), "tr") || a.g.tarih.localeCompare(b.g.tarih);
    if (s.siralama === "bolum") return (a.p.bolum_ad ?? "").localeCompare(b.p.bolum_ad ?? "", "tr") || ad(a).localeCompare(ad(b), "tr") || a.g.tarih.localeCompare(b.g.tarih);
    return a.g.tarih.localeCompare(b.g.tarih) || a.p.kart_no.localeCompare(b.p.kart_no);
  });
  return l;
}

/** Excel ve yazdırma için tablo hâli */
export function puantajRaporu(s: PuantajSecenekleri): Rapor {
  const alanlar = [...bordroAlanlari().values()];
  const satirlar = puantajSatirlari(s);
  const top: Record<string, number> = {};
  for (const { g } of satirlar) {
    for (const a of alanlar) top[a.kod] = (top[a.kod] ?? 0) + (g.alanlar[a.kod] ?? 0);
    for (const k of ["gec", "erken", "eksik", "devamsizlik"] as const) top[k] = (top[k] ?? 0) + g[k];
  }
  const s0 = (d: number | null) => (d === null ? "" : saatDk(d));
  return {
    baslik: BASLIK[s.durum],
    altBaslik: `${tarihYaz(s.bas)} – ${tarihYaz(s.son)}`,
    sutunlar: [
      { ad: "Kart No" }, { ad: "Adı" }, { ad: "Soyadı" }, { ad: "Tarih" }, { ad: "Giriş" }, { ad: "Çıkış" },
      ...alanlar.map((a) => ({ ad: a.kisaAd, sag: true, kategori: alanKategorisi(a) })),
      { ad: "Geç", sag: true }, { ad: "Erken", sag: true }, { ad: "Eksik", sag: true }, { ad: "Devamsız", sag: true }, { ad: "Durum" },
    ],
    satirlar: satirlar.map(({ p, g }) => [
      kartGoster(p.kart_no), p.ad, p.soyad, tarihYaz(g.tarih), s0(g.giris), s0(g.cikis),
      ...alanlar.map((a) => (g.alanlar[a.kod] ? saatDk(g.alanlar[a.kod]) : "")),
      g.gec ? saatDk(g.gec) : "", g.erken ? saatDk(g.erken) : "", g.eksik ? saatDk(g.eksik) : "", g.devamsizlik ? saatDk(g.devamsizlik) : "", g.durum,
    ]),
    toplam: ["", "", "", "Toplam", "", "", ...alanlar.map((a) => saatDk(top[a.kod] ?? 0)), saatDk(top.gec ?? 0), saatDk(top.erken ?? 0), saatDk(top.eksik ?? 0), saatDk(top.devamsizlik ?? 0), ""],
  };
}
