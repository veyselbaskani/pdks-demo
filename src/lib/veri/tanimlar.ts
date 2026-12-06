import "server-only";
import { ayarOku, db } from "@/lib/db";
import type { BordroAlani, CezaAyarlari, HesapAyarlari, PuantajTablosu, SaatYuvarlama, TatilTablosu } from "@/lib/pdks/hesap";

// ---------------------------------------------------------------------------
// Bölüm, servis, durum, görev (Çalışma Sistemleri)

export const TANIM_TURLERI = { bolum: "Bölümler", servis: "Servisler", durum: "Durum", gorev: "Görevler" } as const;
export type TanimTuru = keyof typeof TANIM_TURLERI;

export interface Tanim {
  tur: TanimTuru;
  kod: number;
  ad: string;
}

export function tanimlar(tur: TanimTuru): Tanim[] {
  return db().prepare(`SELECT * FROM tanim WHERE tur = ? ORDER BY kod`).all(tur) as Tanim[];
}

export function tanimHaritasi(tur: TanimTuru): Map<number, string> {
  return new Map(tanimlar(tur).map((t) => [t.kod, t.ad]));
}

export function tanimKaydet(tur: TanimTuru, ad: string, kod?: number): number {
  if (kod) {
    db().prepare(`UPDATE tanim SET ad = ? WHERE tur = ? AND kod = ?`).run(ad, tur, kod);
    return kod;
  }
  const yeni = ((db().prepare(`SELECT MAX(kod) m FROM tanim WHERE tur = ?`).get(tur) as { m: number | null }).m ?? 0) + 1;
  db().prepare(`INSERT INTO tanim (tur, kod, ad) VALUES (?, ?, ?)`).run(tur, yeni, ad);
  return yeni;
}

export function tanimSil(tur: TanimTuru, kod?: number) {
  if (kod === undefined) db().prepare(`DELETE FROM tanim WHERE tur = ?`).run(tur);
  else db().prepare(`DELETE FROM tanim WHERE tur = ? AND kod = ?`).run(tur, kod);
}

// ---------------------------------------------------------------------------
// Firma

export interface Firma {
  kod: number;
  ad: string;
  adres: string | null;
  tel1: string | null;
  tel2: string | null;
  fax: string | null;
  il: string | null;
  ilce: string | null;
  ssk_no: string | null;
  varsayilan: number;
}

export const firmalar = () => db().prepare(`SELECT * FROM firma ORDER BY kod`).all() as Firma[];

export function firmaKaydet(f: Omit<Firma, "kod">, kod?: number): number {
  const d = db();
  if (f.varsayilan) d.prepare(`UPDATE firma SET varsayilan = 0`).run();
  if (kod) {
    d.prepare(`UPDATE firma SET ad=?, adres=?, tel1=?, tel2=?, fax=?, il=?, ilce=?, ssk_no=?, varsayilan=? WHERE kod=?`).run(
      f.ad, f.adres, f.tel1, f.tel2, f.fax, f.il, f.ilce, f.ssk_no, f.varsayilan, kod,
    );
    return kod;
  }
  const yeni = ((d.prepare(`SELECT MAX(kod) m FROM firma`).get() as { m: number | null }).m ?? 0) + 1;
  d.prepare(`INSERT INTO firma (kod, ad, adres, tel1, tel2, fax, il, ilce, ssk_no, varsayilan) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
    yeni, f.ad, f.adres, f.tel1, f.tel2, f.fax, f.il, f.ilce, f.ssk_no, f.varsayilan,
  );
  return yeni;
}

export function firmaSil(kod?: number) {
  if (kod === undefined) db().prepare(`DELETE FROM firma`).run();
  else db().prepare(`DELETE FROM firma WHERE kod = ?`).run(kod);
}

/** Raporlarda başlık için firma adı */
export function firmaAdi(): string {
  const f = (db().prepare(`SELECT ad FROM firma WHERE ad NOT LIKE '...%' ORDER BY varsayilan DESC, kod LIMIT 1`).get() as { ad: string } | undefined)?.ad;
  return f ?? ayarOku("firma_adi") ?? "";
}

// ---------------------------------------------------------------------------
// Bordro alanları

interface BordroAlaniKaydi {
  kod: number;
  ad: string;
  kisa_ad: string;
  tur: "N" | "M" | "B";
  katsayi: number;
  calisma_alani: number;
}

export const BORDRO_TURLERI = { N: "Normal Çalışma (N)", M: "Fazla Mesai (M)", B: "Bilgi (B)" } as const;

export const bordroAlaniKayitlari = () => db().prepare(`SELECT * FROM bordro_alani ORDER BY kod`).all() as BordroAlaniKaydi[];

export function bordroAlanlari(): Map<number, BordroAlani> {
  return new Map(bordroAlaniKayitlari().map((r) => [r.kod, { kod: r.kod, ad: r.ad, kisaAd: r.kisa_ad, tur: r.tur, katsayi: r.katsayi }]));
}

export function bordroAlaniKaydet(r: Omit<BordroAlaniKaydi, "kod">, kod?: number): number {
  const d = db();
  if (kod) {
    d.prepare(`UPDATE bordro_alani SET ad=?, kisa_ad=?, tur=?, katsayi=?, calisma_alani=? WHERE kod=?`).run(r.ad, r.kisa_ad, r.tur, r.katsayi, r.calisma_alani, kod);
    return kod;
  }
  const yeni = ((d.prepare(`SELECT MAX(kod) m FROM bordro_alani`).get() as { m: number | null }).m ?? 0) + 1;
  d.prepare(`INSERT INTO bordro_alani (kod, ad, kisa_ad, tur, katsayi, calisma_alani) VALUES (?,?,?,?,?,?)`).run(yeni, r.ad, r.kisa_ad, r.tur, r.katsayi, r.calisma_alani);
  return yeni;
}

export function bordroAlaniSil(kod: number) {
  db().prepare(`DELETE FROM bordro_alani WHERE kod = ?`).run(kod);
}

// ---------------------------------------------------------------------------
// Ek kazanç ve kesinti türleri

export interface KazancKesintiTuru {
  kod: number;
  ad: string;
  isaret: "+" | "-";
}

export const kazancKesintiTurleri = () => db().prepare(`SELECT * FROM kazanc_kesinti_turu ORDER BY kod`).all() as KazancKesintiTuru[];

export function kazancKesintiTuruKaydet(ad: string, isaret: "+" | "-", kod?: number): number {
  const d = db();
  if (kod) {
    d.prepare(`UPDATE kazanc_kesinti_turu SET ad=?, isaret=? WHERE kod=?`).run(ad, isaret, kod);
    return kod;
  }
  const yeni = ((d.prepare(`SELECT MAX(kod) m FROM kazanc_kesinti_turu`).get() as { m: number | null }).m ?? 0) + 1;
  d.prepare(`INSERT INTO kazanc_kesinti_turu (kod, ad, isaret) VALUES (?,?,?)`).run(yeni, ad, isaret);
  return yeni;
}

export function kazancKesintiTuruSil(kod?: number) {
  if (kod === undefined) db().prepare(`DELETE FROM kazanc_kesinti_turu`).run();
  else db().prepare(`DELETE FROM kazanc_kesinti_turu WHERE kod = ?`).run(kod);
}

// ---------------------------------------------------------------------------
// Çalışma grupları

export interface AltGrup {
  ad: string;
  giris: number | null;
  cikis: number | null;
  gunDonum: number | null;
}

export interface CalismaGrubu {
  kod: number;
  ad: string;
  altGruplar: AltGrup[];
  gunlukSure: number;
  donemSure: number;
  terminalKod: string | null;
}

export function calismaGruplari(): CalismaGrubu[] {
  return (db().prepare(`SELECT * FROM calisma_grubu ORDER BY kod`).all() as Record<string, unknown>[]).map((r) => ({
    kod: r.kod as number,
    ad: r.ad as string,
    altGruplar: JSON.parse(r.alt_gruplar as string),
    gunlukSure: r.gunluk_sure as number,
    donemSure: r.donem_sure as number,
    terminalKod: r.terminal_kod as string | null,
  }));
}

export function calismaGrubuKaydet(g: Omit<CalismaGrubu, "kod">, kod?: number): number {
  const d = db();
  const v = [g.ad, JSON.stringify(g.altGruplar), g.gunlukSure, g.donemSure, g.terminalKod];
  if (kod) {
    d.prepare(`UPDATE calisma_grubu SET ad=?, alt_gruplar=?, gunluk_sure=?, donem_sure=?, terminal_kod=? WHERE kod=?`).run(...v, kod);
    return kod;
  }
  const yeni = ((d.prepare(`SELECT MAX(kod) m FROM calisma_grubu`).get() as { m: number | null }).m ?? 0) + 1;
  d.prepare(`INSERT INTO calisma_grubu (kod, ad, alt_gruplar, gunluk_sure, donem_sure, terminal_kod) VALUES (?,?,?,?,?,?)`).run(yeni, ...v);
  return yeni;
}

export function calismaGrubuSil(kod?: number) {
  if (kod === undefined) db().prepare(`DELETE FROM calisma_grubu`).run();
  else db().prepare(`DELETE FROM calisma_grubu WHERE kod = ?`).run(kod);
}

// ---------------------------------------------------------------------------
// Günlük çalışma saatleri (puantaj tabloları)

export function puantajTablolari(): PuantajTablosu[] {
  return (db().prepare(`SELECT * FROM puantaj_tablosu ORDER BY kod`).all() as Record<string, unknown>[]).map((r) => ({
    kod: r.kod as number,
    ad: r.ad as string,
    giris: r.giris as number | null,
    gecGelmeTol: r.gec_gelme_tol as number | null,
    erkenGelmeTol: r.erken_gelme_tol as number | null,
    cikis: r.cikis as number | null,
    erkenCikmaTol: r.erken_cikma_tol as number | null,
    gecCikmaTol: r.gec_cikma_tol as number | null,
    gunDonum: r.gun_donum as number | null,
    gunBitis: r.gun_bitis as number | null,
    calisilmasiGereken: r.calisilmasi_gereken as number,
    devamsizlikCeza: r.devamsizlik_ceza as number,
    gecCeza: r.gec_ceza as number,
    eksikCeza: r.eksik_ceza as number,
    erkenCeza: r.erken_ceza as number,
    dilimler: JSON.parse(r.dilimler as string),
    molalar: JSON.parse(r.molalar as string),
  }));
}

export function puantajTablosuKaydet(t: Omit<PuantajTablosu, "kod">, kod?: number): number {
  const d = db();
  const v = [
    t.ad, t.giris, t.gecGelmeTol, t.erkenGelmeTol, t.cikis, t.erkenCikmaTol, t.gecCikmaTol, t.gunDonum, t.gunBitis,
    t.calisilmasiGereken, t.devamsizlikCeza, t.gecCeza, t.eksikCeza, t.erkenCeza, JSON.stringify(t.dilimler), JSON.stringify(t.molalar),
  ];
  const alanlar = `ad, giris, gec_gelme_tol, erken_gelme_tol, cikis, erken_cikma_tol, gec_cikma_tol, gun_donum, gun_bitis,
    calisilmasi_gereken, devamsizlik_ceza, gec_ceza, eksik_ceza, erken_ceza, dilimler, molalar`;
  if (kod) {
    d.prepare(`UPDATE puantaj_tablosu SET ${alanlar.split(",").map((a) => `${a.trim()} = ?`).join(", ")} WHERE kod = ?`).run(...v, kod);
    return kod;
  }
  const yeni = ((d.prepare(`SELECT MAX(kod) m FROM puantaj_tablosu`).get() as { m: number | null }).m ?? 0) + 1;
  d.prepare(`INSERT INTO puantaj_tablosu (kod, ${alanlar}) VALUES (?${",?".repeat(16)})`).run(yeni, ...v);
  return yeni;
}

export function puantajTablosuSil(kod?: number) {
  if (kod === undefined) db().prepare(`DELETE FROM puantaj_tablosu`).run();
  else db().prepare(`DELETE FROM puantaj_tablosu WHERE kod = ?`).run(kod);
}

// ---------------------------------------------------------------------------
// Tatil tabloları

export const TATIL_HESAP_TURLERI: Record<number, string> = {
  1: "Çalışmasını görme ve yalnız tatilden doğan hakkını ver",
  2: "Tatilden doğan hakkını ve çalışmasını plana uygun olarak ver",
  3: "Tatilden doğan hakkını görme ve yalnızca çalışmasını ver",
  4: "Eğer çalışmış ise plana uygun olarak tatilini de ver",
};

export function tatilTablolari(): TatilTablosu[] {
  return (db().prepare(`SELECT * FROM tatil_tablosu ORDER BY kod`).all() as Record<string, unknown>[]).map((r) => ({
    kod: r.kod as number,
    ad: r.ad as string,
    hakedilen: r.hakedilen as number,
    bordroAlani: r.bordro_alani as number | null,
    sskGun: r.ssk_gun as number,
    hesapTuru: r.hesap_turu as number,
  }));
}

export function tatilTablosuKaydet(t: Omit<TatilTablosu, "kod">, kod?: number): number {
  const d = db();
  const v = [t.ad, t.hakedilen, t.bordroAlani, t.sskGun, t.hesapTuru];
  if (kod) {
    d.prepare(`UPDATE tatil_tablosu SET ad=?, hakedilen=?, bordro_alani=?, ssk_gun=?, hesap_turu=? WHERE kod=?`).run(...v, kod);
    return kod;
  }
  const yeni = ((d.prepare(`SELECT MAX(kod) m FROM tatil_tablosu`).get() as { m: number | null }).m ?? 0) + 1;
  d.prepare(`INSERT INTO tatil_tablosu (kod, ad, hakedilen, bordro_alani, ssk_gun, hesap_turu) VALUES (?,?,?,?,?,?)`).run(yeni, ...v);
  return yeni;
}

export function tatilTablosuSil(kod?: number) {
  if (kod === undefined) db().prepare(`DELETE FROM tatil_tablosu`).run();
  else db().prepare(`DELETE FROM tatil_tablosu WHERE kod = ?`).run(kod);
}

// ---------------------------------------------------------------------------
// Dönemler

export interface Donem {
  kod: number;
  ad: string;
  grup: number | null;
  baslangic: string;
  bitis: string;
  eksik_sure: number | null;
  eksik_ssk: number | null;
  eksik_alan: number | null;
  fazla_sure: number | null;
  fazla_ssk: number | null;
  fazla_alan: number | null;
}

export function donemler(bas?: string, son?: string): Donem[] {
  if (bas && son) return db().prepare(`SELECT * FROM donem WHERE baslangic >= ? AND bitis <= ? ORDER BY baslangic DESC`).all(bas, son) as Donem[];
  return db().prepare(`SELECT * FROM donem ORDER BY baslangic DESC`).all() as Donem[];
}

export function donemGetir(kod: number): Donem | undefined {
  return db().prepare(`SELECT * FROM donem WHERE kod = ?`).get(kod) as Donem | undefined;
}

export function donemKaydet(v: Omit<Donem, "kod">, kod?: number): number {
  const d = db();
  const a = [v.ad, v.grup, v.baslangic, v.bitis, v.eksik_sure, v.eksik_ssk, v.eksik_alan, v.fazla_sure, v.fazla_ssk, v.fazla_alan];
  if (kod) {
    d.prepare(`UPDATE donem SET ad=?, grup=?, baslangic=?, bitis=?, eksik_sure=?, eksik_ssk=?, eksik_alan=?, fazla_sure=?, fazla_ssk=?, fazla_alan=? WHERE kod=?`).run(...a, kod);
    return kod;
  }
  const yeni = ((d.prepare(`SELECT MAX(kod) m FROM donem`).get() as { m: number | null }).m ?? 0) + 1;
  d.prepare(`INSERT INTO donem (kod, ad, grup, baslangic, bitis, eksik_sure, eksik_ssk, eksik_alan, fazla_sure, fazla_ssk, fazla_alan) VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(yeni, ...a);
  return yeni;
}

export function donemSil(kod?: number) {
  if (kod === undefined) db().prepare(`DELETE FROM donem`).run();
  else db().prepare(`DELETE FROM donem WHERE kod = ?`).run(kod);
}

// ---------------------------------------------------------------------------
// Özel geçiş kartları ve saat yuvarlamaları

export interface OzelKart {
  kart_no: string;
  tur: "izin" | "gecis";
  bordro_alani: number | null;
  mazeret: string | null;
  maks_sure: number | null;
  ucretli: number;
  tam_gun: number;
  oto_cikis: number;
  bolum: number | null;
  tolerans: number | null;
}

export const ozelKartlar = () => db().prepare(`SELECT * FROM ozel_kart ORDER BY kart_no`).all() as OzelKart[];

export function ozelKartKaydet(k: OzelKart, eskiNo?: string) {
  const d = db();
  d.transaction(() => {
    if (eskiNo) d.prepare(`DELETE FROM ozel_kart WHERE kart_no = ?`).run(eskiNo);
    d.prepare(`INSERT OR REPLACE INTO ozel_kart (kart_no, tur, bordro_alani, mazeret, maks_sure, ucretli, tam_gun, oto_cikis, bolum, tolerans) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
      k.kart_no, k.tur, k.bordro_alani, k.mazeret, k.maks_sure, k.ucretli, k.tam_gun, k.oto_cikis, k.bolum, k.tolerans,
    );
  })();
}

export function ozelKartSil(no?: string) {
  if (no === undefined) db().prepare(`DELETE FROM ozel_kart`).run();
  else db().prepare(`DELETE FROM ozel_kart WHERE kart_no = ?`).run(no);
}

export function saatYuvarlamalari(): (SaatYuvarlama & { id: number })[] {
  return db().prepare(`SELECT * FROM saat_yuvarlama ORDER BY tur, bas`).all() as (SaatYuvarlama & { id: number })[];
}

export function saatYuvarlamaKaydet(v: SaatYuvarlama, id?: number): number {
  if (v.bit < v.bas) throw new Error("Aralığın bitişi başlangıçtan önce olamaz.");
  const d = db();
  if (id) {
    d.prepare(`UPDATE saat_yuvarlama SET bas=?, bit=?, yeni=?, tur=? WHERE id=?`).run(v.bas, v.bit, v.yeni, v.tur, id);
    return id;
  }
  return Number(d.prepare(`INSERT INTO saat_yuvarlama (bas, bit, yeni, tur) VALUES (?,?,?,?)`).run(v.bas, v.bit, v.yeni, v.tur).lastInsertRowid);
}

export function saatYuvarlamaSil(id?: number) {
  if (id) db().prepare(`DELETE FROM saat_yuvarlama WHERE id=?`).run(id);
  else db().prepare(`DELETE FROM saat_yuvarlama`).run();
}

// ---------------------------------------------------------------------------
// Hesaplama ayarları

export function hesapAyarlari(): HesapAyarlari {
  return {
    mesaiYuvarlama: Number(ayarOku("mesai_yuvarlama") ?? 10),
    tekrarTolerans: Number(ayarOku("tekrar_tolerans") ?? 5),
  };
}

export function cezaAyarlari(): CezaAyarlari {
  const s = (k: string) => {
    const v = ayarOku(k);
    return v ? Number(v) : null;
  };
  return {
    // "ceza_alani": tek alanlı eski kayıt, Alan 1 sayılır
    kesintiAlanlari: [s("ceza_alani_1") ?? s("ceza_alani"), s("ceza_alani_2"), s("ceza_alani_3")],
    devamsizlikAlani: s("devamsizlik_alani"),
    eklemeAlani: s("ceza_ekleme_alani"),
  };
}

/** Ücret yuvarlaması: kuruş adımı ve yönü */
export function ucretYuvarla(kurus: number): number {
  const adim = Number(ayarOku("ucret_yuvarlama") ?? 1);
  const yon = ayarOku("ucret_yuvarlama_yon") ?? "+";
  if (adim <= 1) return Math.round(kurus);
  return (yon === "+" ? Math.ceil(kurus / adim) : Math.floor(kurus / adim)) * adim;
}
