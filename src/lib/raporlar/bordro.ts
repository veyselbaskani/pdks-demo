import "server-only";
import { saatDk, type DonemToplami, type UcretSonucu } from "@/lib/pdks/hesap";
import { gunKisaAdi, tarihYaz } from "@/lib/pdks/zaman";
import { tlYaz } from "@/lib/veri/islemler";
import { adSoyad, kartGoster, type PersonelFiltresi } from "@/lib/veri/personel";
import { donemBordrosu, type BordroSatiri } from "@/lib/veri/puantaj";
import { bordroAlanlari, kazancKesintiTurleri } from "@/lib/veri/tanimlar";
import { maastanEksik } from "@/lib/pdks/eksikGunler";
import { gunMesaisi, kesilenDakika } from "@/lib/pdks/mesai";
import { alanKategorisi } from "@/lib/pdks/kategori";
import type { Hucre, Rapor, Sutun } from "./tur";

export const SABIT_ALANLAR = { kart: "Kart No", sicil: "Sicil Numarası", ad: "Ad Soyad", maas: "Maaşı", giris: "İşe Giriş Tarihi", cikis: "İşten Çıkış Tarihi" } as const;
export const ODEME_ALANLARI = {
  nc: "Normal Çalışma Hakedişi",
  nco: "Normal Çalışma Ödenen",
  nck: "Normal Çalışma Kalan",
  fm: "Fazla Mesai Hakedişi",
  fmo: "Fazla Mesai Ödenen",
  fmk: "Fazla Mesai Kalan",
  eksik: "Maaştan Eksik",
  gunler: "Eksik Günler",
  net: "Toplam Net Tutar",
  ssk: "SSK Numarası",
  banka: "Banka Hesap Numarası",
  imza: "İmza",
} as const;

/**
 * DigiAccess Genel Maaş Bordrosu'nda bordro alanlarından sonra gelen satırlar (sıra ve kısa adlar DigiAccess'teki gibi).
 * `gsu`: o satırda seçilebilecek Gün / Saat / Ücret. Ücret = süre × saat ücreti, eksi işaretle gösterilir.
 */
export const KESINTI_ALANLARI = {
  devamsizlik: { ad: "Devamsızlık", kisaAd: "Dvms.", gsu: "GSU" },
  gec: { ad: "Geç Kalma", kisaAd: "Geç Kal.", gsu: "GSU" },
  eksik: { ad: "Eksik Süre", kisaAd: "Eksik", gsu: "GSU" },
  erken: { ad: "Erken Çıkma", kisaAd: "Erken", gsu: "GSU" },
  devamsizlikCeza: { ad: "Devamsızlık Cezası", kisaAd: "Dev. C.", gsu: "SU" },
  gecCeza: { ad: "Geç Kalma Cezası", kisaAd: "Geç C.", gsu: "SU" },
  eksikCeza: { ad: "Eksik Süre Cezası", kisaAd: "Eks. C.", gsu: "SU" },
  erkenCeza: { ad: "Erken Çıkma Cezası", kisaAd: "Er. C.", gsu: "SU" },
  toplamEksik: { ad: "Eksik Süre Toplamı", kisaAd: "E.S.T", gsu: "S" },
} as const;
export type KesintiAlani = keyof typeof KESINTI_ALANLARI;

/** Bir kesinti satırının gün, süre (dk) ve ücreti (kuruş, pozitif) */
function kesintiDegeri(k: KesintiAlani, t: DonemToplami, u: UcretSonucu): { g: number; s: number; u: number } {
  const ks = u.kesintiler;
  switch (k) {
    case "devamsizlik": return { g: t.devamsizGun, s: t.devamsizlik, u: ks.devamsizlik };
    case "gec": return { g: t.gecGun, s: t.gec, u: ks.gec };
    case "eksik": return { g: t.eksikGun, s: t.eksik, u: ks.eksik };
    case "erken": return { g: t.erkenGun, s: t.erken, u: ks.erken };
    case "devamsizlikCeza": return { g: 0, s: t.devamsizlikCeza, u: ks.devamsizlikCeza };
    case "gecCeza": return { g: 0, s: t.gecCeza, u: ks.gecCeza };
    case "eksikCeza": return { g: 0, s: t.eksikCeza, u: ks.eksikCeza };
    case "erkenCeza": return { g: 0, s: t.erkenCeza, u: ks.erkenCeza };
    default: return { g: 0, s: t.gec + t.erken + t.eksik, u: 0 };
  }
}

export interface BordroSecenekleri {
  bas: string;
  son: string;
  baslik: string;
  filtre: PersonelFiltresi;
  sabit: (keyof typeof SABIT_ALANLAR)[];
  /** bordro alanı kodu → gösterilecekler ("G" gün, "S" saat, "U" ücret) */
  alanlar: Record<number, string>;
  /** kesinti satırı → gösterilecekler ("G" gün, "S" saat, "U" ücret) */
  kesintiler: Partial<Record<KesintiAlani, string>>;
  ekstra: number[];
  odemeler: (keyof typeof ODEME_ALANLARI)[];
  maliyet: boolean;
}

/**
 * DigiAccess'teki kayıtlı bordro ayarlarına (Options.ini [GenelBordro]) karşılık gelen varsayılanlar.
 * Kullanıcı isteğiyle (2026-11) "Eksik Günler" ve "İmza" varsayılan olarak kapalı: eksik günler ayrı
 * "Eksik Günler" raporunda; ikisi de Ödemeler listesinden işaretlenerek bordroya yine eklenebilir.
 * Kesinti satırları Options.ini'deki U7 (Geç Kalma), U8 (Eksik Süre), U13 (Erken Çıkma Cezası) işaretlerinden gelir
 * (5 bordro alanından sonra 6 = Devamsızlık, 7 = Geç Kalma, ... DigiAccess'teki sırayla).
 */
export const VARSAYILAN_BORDRO: Omit<BordroSecenekleri, "bas" | "son" | "baslik" | "filtre"> = {
  sabit: ["kart", "ad", "maas"],
  alanlar: { 1: "GSU", 2: "SU", 3: "SU", 5: "U" },
  kesintiler: { gec: "U", eksik: "U", erkenCeza: "U" },
  ekstra: [],
  odemeler: ["nc", "fm", "eksik", "net"],
  maliyet: false,
};

export function bordroSecenekleriOku(sp: Record<string, string | string[] | undefined>, bas: string, son: string, baslik: string, filtre: PersonelFiltresi): BordroSecenekleri {
  const hepsi = (k: string) => {
    const v = sp[k];
    return v === undefined ? undefined : Array.isArray(v) ? v : [v];
  };
  const ayarli = sp.ayarli === "1";
  const alanlar: Record<number, string> = {};
  const kesintiler: BordroSecenekleri["kesintiler"] = {};
  if (ayarli) {
    for (const [k, v] of Object.entries(sp)) {
      const m = /^ba_(\d+)_([GSU])$/.exec(k);
      if (m && v) alanlar[+m[1]] = (alanlar[+m[1]] ?? "") + m[2];
      const n = /^ks_(\w+)_([GSU])$/.exec(k);
      if (n && v && n[1] in KESINTI_ALANLARI) {
        const a = n[1] as KesintiAlani;
        kesintiler[a] = (kesintiler[a] ?? "") + n[2];
      }
    }
  }
  return {
    bas,
    son,
    baslik,
    filtre,
    sabit: ayarli ? ((hepsi("sabit") ?? []) as BordroSecenekleri["sabit"]) : VARSAYILAN_BORDRO.sabit,
    alanlar: ayarli ? alanlar : VARSAYILAN_BORDRO.alanlar,
    kesintiler: ayarli ? kesintiler : VARSAYILAN_BORDRO.kesintiler,
    ekstra: ayarli ? (hepsi("ekstra") ?? []).map(Number) : VARSAYILAN_BORDRO.ekstra,
    odemeler: ayarli ? ((hepsi("odeme") ?? []) as BordroSecenekleri["odemeler"]) : VARSAYILAN_BORDRO.odemeler,
    maliyet: sp.maliyet === "1",
  };
}

export function bordroRaporu(s: BordroSecenekleri): Rapor & { satirVerisi: BordroSatiri[] } {
  const veri = donemBordrosu(s.bas, s.son, s.filtre);
  const ba = [...bordroAlanlari().values()];
  const turler = new Map(kazancKesintiTurleri().map((t) => [t.kod, t]));
  const sutunlar: Sutun[] = [];
  if (s.maliyet) sutunlar.push({ ad: "Bölüm" });
  for (const k of s.sabit) sutunlar.push({ ad: SABIT_ALANLAR[k], sag: k === "maas" });
  for (const a of ba) {
    const g = s.alanlar[a.kod] ?? "";
    const kategori = alanKategorisi(a);
    if (g.includes("G")) sutunlar.push({ ad: `${a.kisaAd} Gün`, sag: true, kategori, bossaBaskidaGizle: true });
    if (g.includes("S")) sutunlar.push({ ad: `${a.kisaAd} Saat`, sag: true, kategori, bossaBaskidaGizle: true });
    if (g.includes("U")) sutunlar.push({ ad: `${a.kisaAd} Ücret`, sag: true, kategori, bossaBaskidaGizle: true });
  }
  const kesintiSirasi = (Object.keys(KESINTI_ALANLARI) as KesintiAlani[]).filter((k) => s.kesintiler[k]);
  for (const k of kesintiSirasi) {
    const g = s.kesintiler[k] ?? "";
    const { kisaAd, gsu } = KESINTI_ALANLARI[k];
    for (const x of ["G", "S", "U"] as const) {
      if (g.includes(x) && gsu.includes(x)) sutunlar.push({ ad: `${kisaAd} ${x === "G" ? "Gün" : x === "S" ? "Saat" : "Ücret"}`, sag: true });
    }
  }
  for (const e of s.ekstra) sutunlar.push({ ad: turler.get(e)?.ad ?? `Tür ${e}`, sag: true, bossaBaskidaGizle: true });
  // İmza her zaman boştur, net tutar her zaman görünmeli: ikisi de baskıda gizlenmez
  for (const o of s.odemeler) {
    sutunlar.push({ ad: ODEME_ALANLARI[o], sag: !["ssk", "banka", "imza", "gunler"].includes(o), kaydir: o === "gunler", imza: o === "imza", vurgu: o === "net", bossaBaskidaGizle: !["imza", "net"].includes(o) });
  }

  const topla: number[] = [];
  const satirlar: Hucre[][] = veri.map(({ personel: p, toplam: t, ucret: u, avansTurleri, eksikGunler }) => {
    const r: Hucre[] = [];
    const sayi = (x: number) => {
      topla[r.length] = (topla[r.length] ?? 0) + x;
      return x;
    };
    if (s.maliyet) r.push(p.bolum_ad ?? "(bölümsüz)");
    for (const k of s.sabit) {
      if (k === "kart") r.push(kartGoster(p.kart_no));
      else if (k === "sicil") r.push(p.sicil_no as string | null);
      else if (k === "ad") r.push(adSoyad(p));
      else if (k === "maas") r.push(tlYaz(sayi(p.maas)));
      else if (k === "giris") r.push(tarihYaz(p.ise_giris));
      else r.push(tarihYaz(p.isten_cikis));
    }
    for (const a of ba) {
      const g = s.alanlar[a.kod] ?? "";
      if (g.includes("G")) r.push(sayi(t.gunler[a.kod] ?? 0) || "");
      if (g.includes("S")) {
        const d = sayi(t.alanlar[a.kod] ?? 0);
        r.push(d ? saatDk(d) : "");
      }
      if (g.includes("U")) r.push(tlYaz(sayi(u.alanUcret[a.kod] ?? 0)));
    }
    for (const k of kesintiSirasi) {
      const g = s.kesintiler[k] ?? "";
      const { gsu } = KESINTI_ALANLARI[k];
      const d = kesintiDegeri(k, t, u);
      if (g.includes("G") && gsu.includes("G")) r.push(sayi(d.g) || "");
      if (g.includes("S") && gsu.includes("S")) r.push(sayi(d.s) ? saatDk(d.s) : "");
      // DigiAccess kesinti ücretlerini eksi gösterir (UCRETLER.DEVU = −süre × saat ücreti)
      if (g.includes("U") && gsu.includes("U")) r.push(d.u ? tlYaz(sayi(-d.u)) : "");
    }
    for (const e of s.ekstra) r.push(tlYaz(sayi(avansTurleri[e] ?? 0)));
    for (const o of s.odemeler) {
      const v = { nc: u.maasHakedis, nco: u.maasOdenen, nck: u.maasKalan, fm: u.mesaiUcret, fmo: u.mesaiOdenen, fmk: u.mesaiKalan, eksik: maastanEksik(p.maas, u.normalUcret), net: u.odenecek } as Record<string, number>;
      if (o in v) r.push(tlYaz(sayi(v[o])));
      else if (o === "ssk") r.push(p.sgk_no as string | null);
      else if (o === "banka") r.push(p.banka_hesap as string | null);
      else if (o === "gunler") r.push(eksikGunler);
      else r.push("");
    }
    return r;
  });
  if (s.maliyet) {
    const sira = satirlar.map((r, i) => ({ r, v: veri[i] })).sort((a, b) => String(a.r[0]).localeCompare(String(b.r[0]), "tr"));
    satirlar.splice(0, satirlar.length, ...sira.map((x) => x.r));
    veri.splice(0, veri.length, ...sira.map((x) => x.v));
  }
  const toplam: Hucre[] = sutunlar.map((c, i) => {
    if (i === 0) return "Toplam";
    const t = topla[i];
    if (t === undefined) return "";
    if (c.ad.endsWith("Saat")) return saatDk(t);
    if (c.ad.endsWith("Gün")) return t;
    return tlYaz(t);
  });
  return {
    baslik: s.baslik,
    altBaslik: `${tarihYaz(s.bas)} – ${tarihYaz(s.son)}`,
    sutunlar,
    satirlar,
    toplam,
    grupSutunu: s.maliyet ? 0 : undefined,
    dipnot: "Ücretler bordro alanlarının saat ücreti × katsayısı ile hesaplanır; vergi ve SGK kesintileri dahil değildir. Maaştan Eksik = Maaş − Normal Çalışma Ücreti (gelmeme, geç kalma, erken çıkma, ücretsiz izin dahil).",
    imza: ["Hazırlayan", "Kontrol eden", "Onaylayan"],
    tekSayfa: true,
    satirVerisi: veri,
  };
}

/** Eksik Günler raporu: bordrodan ayrılmış gelmediği / okuması eksik / eksik saatli günler. Eksiği olmayan personel listelenmez. */
export function eksikGunlerRaporu(bas: string, son: string, filtre: PersonelFiltresi): Rapor {
  const veri = donemBordrosu(bas, son, filtre).filter(({ eksikParcalar: e }) => e.gelmedi.length + e.okuma.length + e.saat.length > 0);
  const sutunlar: Sutun[] = [
    { ad: "Kart No" },
    { ad: "Ad Soyad" },
    { ad: "Gelmedi Gün", sag: true, vurgu: true },
    { ad: "Gelmediği Günler", kaydir: true },
    { ad: "Okuma Eksik Gün", sag: true },
    { ad: "Okuması Eksik Günler", kaydir: true },
    { ad: "Eksik Saat", sag: true },
    { ad: "Eksik Saatli Günler", kaydir: true },
    { ad: "Kesilen Süre", sag: true },
    { ad: "Kesilen Tutar", sag: true, vurgu: true },
  ];
  const t = { gelmedi: 0, okuma: 0, saat: 0, kesilen: 0, eksik: 0 };
  const satirlar: Hucre[][] = veri.map(({ personel: p, toplam, ucret: u, eksikParcalar: e }) => {
    // Kesilen = cezalı eksik süre × saat ücreti (bordroda normal çalışmadan düşülen tutar)
    const kesilen = kesilenDakika(toplam);
    const eksik = Math.round((kesilen / 60) * u.saatUcretiTam);
    t.kesilen += kesilen;
    t.gelmedi += e.gelmedi.length;
    t.okuma += e.okuma.length;
    t.saat += e.saatToplam;
    t.eksik += eksik;
    return [
      kartGoster(p.kart_no),
      adSoyad(p),
      e.gelmedi.length || "",
      e.gelmedi.join(", "),
      e.okuma.length || "",
      e.okuma.join(", "),
      e.saatToplam ? saatDk(e.saatToplam) : "",
      e.saat.join(", "),
      kesilen ? saatDk(kesilen) : "",
      tlYaz(eksik),
    ];
  });
  return {
    baslik: "Eksik Günler",
    altBaslik: `${tarihYaz(bas)} – ${tarihYaz(son)}`,
    sutunlar,
    satirlar,
    toplam: ["Toplam", "", t.gelmedi, "", t.okuma, "", saatDk(t.saat), "", saatDk(t.kesilen), tlYaz(t.eksik)],
    dipnot:
      "Kesilen Süre: gelmediği günler ile geç kalma, erken çıkma ve eksik çalışmanın puantaj tablosundaki ceza dahil süresi. Kesilen Tutar = Kesilen Süre × saat ücreti (maaş ÷ dönem süresi); bordroda normal çalışmadan düşülen tutardır. " +
      "Okuması eksik günler gelmedi sayılmaz; bu günlerin süresi eksik hesaplanır, Giriş-Çıkışlar ekranından düzeltilmelidir.",
  };
}

/**
 * Mesai raporu: her personelin fazla mesai yaptığı günler, o günkü giriş-çıkış saatleri, mesai alanlarına düşen süre ve ücret.
 * Varsayılan özet: personel başına tek satır (baskıda az sayfa); gunGun ile her gün ayrı satır. Kişi toplamı bordrodaki
 * Fazla Mesai Hakedişi ile aynıdır. Mesaisi olmayan personel listelenmez.
 */
export function mesaiRaporu(bas: string, son: string, filtre: PersonelFiltresi, gunGun = false): Rapor {
  const alanMap = bordroAlanlari();
  const sure = (dk: number | undefined) => (dk ? saatDk(dk) : "");
  const saat = (dk: number | null) => (dk === null ? "" : saatDk(dk % 1440));
  // Dönem bir ayı aşıyorsa gün numarasının yanına ay da yazılır
  const tekAy = bas.slice(0, 7) === son.slice(0, 7);
  const gunNo = (t: string) => (tekAy ? t.slice(8, 10) : `${t.slice(8, 10)}.${t.slice(5, 7)}`);

  const kisiler = donemBordrosu(bas, son, filtre)
    .map(({ personel: p, ucret: u, toplam, gunler }) => ({
      p,
      u,
      toplam,
      gunluk: gunler.map((g) => ({ g, m: gunMesaisi(g, alanMap, u.mesaiSaatUcretiTam)! })).filter((x) => x.m !== null),
    }))
    .filter((k) => k.gunluk.length || k.u.mesaiSaat);
  // Dönemde hiç kullanılmayan mesai alanı (ör. %100) sütun olarak gösterilmez; sayfa daralır
  const mAlanlar = [...alanMap.values()].filter((a) => a.tur === "M" && kisiler.some((k) => (k.toplam.alanlar[a.kod] ?? 0) > 0));
  const alanSutunlari: Sutun[] = mAlanlar.map((a) => ({ ad: a.kisaAd || a.ad, sag: true, kategori: alanKategorisi(a) }));
  const t = { gun: 0, dk: 0, ucret: 0, alanlar: {} as Record<number, number> };
  for (const k of kisiler) {
    t.gun += k.gunluk.length;
    t.dk += k.u.mesaiSaat;
    t.ucret += k.u.mesaiUcret;
    for (const a of mAlanlar) t.alanlar[a.kod] = (t.alanlar[a.kod] ?? 0) + (k.toplam.alanlar[a.kod] ?? 0);
  }
  const alanToplam = mAlanlar.map((a) => sure(t.alanlar[a.kod]));
  const ortak = {
    baslik: "Mesai Raporu",
    altBaslik: `${tarihYaz(bas)} – ${tarihYaz(son)}`,
    dipnot:
      "Saatler o günün ilk ve son okumasıdır. Mesai ücreti = süre × mesai saat ücreti × (1 + alan katsayısı); mesai saat ücreti kartta yoksa maaş ÷ dönem süresi kullanılır. Kişi toplamı bordrodaki Fazla Mesai Hakedişi ile aynıdır.",
  };

  if (!gunGun) {
    // Özet: personel başına tek satır, mesai günleri "03 Cmt 08:00–14:05 (4:40)" biçiminde yan yana
    return {
      ...ortak,
      sutunlar: [
        { ad: "Kart No" },
        { ad: "Ad Soyad" },
        { ad: "Gün", sag: true },
        { ad: "Mesai Günleri (gün, saatler, süre)", kaydir: true },
        ...alanSutunlari,
        { ad: "Toplam Süre", sag: true },
        { ad: "Mesai Ücreti", sag: true, vurgu: true },
      ],
      satirlar: kisiler.map(({ p, u, toplam, gunluk }) => [
        kartGoster(p.kart_no),
        adSoyad(p),
        gunluk.length,
        gunluk.map(({ g, m }) => `${gunNo(g.tarih)} ${gunKisaAdi(g.tarih)} ${saat(g.giris)}–${saat(g.cikis)} (${saatDk(m.dk)})`).join(", "),
        ...mAlanlar.map((a) => sure(toplam.alanlar[a.kod])),
        saatDk(u.mesaiSaat),
        tlYaz(u.mesaiUcret),
      ]),
      toplam: ["Toplam", `${kisiler.length} personel`, t.gun, "", ...alanToplam, saatDk(t.dk), tlYaz(t.ucret)],
    };
  }

  // Gün gün: personel başlığı altında her mesai günü bir satır, sonda kişi toplamı
  const satirlar: Hucre[][] = [];
  for (const { p, u, toplam, gunluk } of kisiler) {
    const kisi = `${kartGoster(p.kart_no)} ${adSoyad(p)}`;
    for (const { g, m } of gunluk) {
      satirlar.push([kisi, tarihYaz(g.tarih), gunKisaAdi(g.tarih), saat(g.giris), saat(g.cikis), ...mAlanlar.map((a) => sure(m.alanlar[a.kod])), saatDk(m.dk), tlYaz(Math.round(m.ucret))]);
    }
    // Kişi toplamı bordrodan: ceza kesintisi mesai alanına işlendiyse günlerin toplamından az olabilir
    satirlar.push([kisi, "Toplam", `${gunluk.length} gün`, "", "", ...mAlanlar.map((a) => sure(toplam.alanlar[a.kod])), saatDk(u.mesaiSaat), tlYaz(u.mesaiUcret)]);
  }
  return {
    ...ortak,
    sutunlar: [{ ad: "Personel" }, { ad: "Tarih" }, { ad: "Gün" }, { ad: "Giriş" }, { ad: "Çıkış" }, ...alanSutunlari, { ad: "Mesai Süresi", sag: true }, { ad: "Mesai Ücreti", sag: true, vurgu: true }],
    satirlar,
    grupSutunu: 0,
    toplam: ["", `${kisiler.length} personel`, `${t.gun} gün`, "", "", ...alanToplam, saatDk(t.dk), tlYaz(t.ucret)],
  };
}
