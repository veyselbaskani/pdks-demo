import "server-only";
import { db } from "@/lib/db";
import { kartNoDuzelt } from "@/lib/pdks/hareketDosyasi";

/** Personel kartındaki tüm alanlar (DigiAccess "Personel Bilgi Girişi" formu) */
export const PERSONEL_ALANLARI = [
  "kart_no", "sicil_no", "ad", "soyad", "grup", "alt_grup", "bolum", "servis", "durum", "gorev", "firma",
  "ise_giris", "isten_cikis", "cikis_sebebi", "maas", "eski_maas", "saat_ucreti", "mesai_saat_ucreti", "yol_ucreti", "yemek_ucreti",
  "tc_kimlik", "nufus_il", "nufus_ilce", "dogum_tarihi", "dogum_yeri", "baba_adi", "ana_adi", "medeni_hal", "uyruk", "cinsiyet",
  "kan_grubu", "cilt_no", "sayfa_no", "kayit_no", "kutuk_sira_no", "nc_verildigi_yer", "nc_verilis_tarihi", "nc_verilis_nedeni",
  "es_durumu", "vergi_no", "sgk_no", "askerlik", "egitim", "yabanci_dil", "uzmanlik", "ehliyet_sinif", "ehliyet_il_ilce",
  "ehliyet_belge_no", "ehliyet_tarih", "kullandigi_cihaz", "banka_hesap", "elbise_no", "ayakkabi_no", "kullandigi_izin", "izin_duzeltme",
  "cocuk_sayisi", "ev_tel", "cep_tel", "adres",
] as const;
export type PersonelAlani = (typeof PERSONEL_ALANLARI)[number];

export type Personel = { id: number } & Record<PersonelAlani, string | number | null> & {
  kart_no: string;
  ad: string;
  soyad: string;
  maas: number;
  saat_ucreti: number;
  mesai_saat_ucreti: number;
  yol_ucreti: number;
  yemek_ucreti: number;
  grup: number | null;
  alt_grup: number;
  ise_giris: string | null;
  isten_cikis: string | null;
};

export type PersonelSatiri = Personel & {
  grup_ad: string | null;
  bolum_ad: string | null;
  servis_ad: string | null;
  durum_ad: string | null;
  gorev_ad: string | null;
  firma_ad: string | null;
  donem_sure: number | null;
};

export interface PersonelFiltresi {
  ara?: string;
  aramaAlani?: "ad" | "soyad" | "kart";
  calisma?: "aktif" | "ayrilan" | "hepsi";
  kartBas?: string;
  kartBit?: string;
  grup?: number;
  bolum?: number;
  servis?: number;
  durum?: number;
  gorev?: number;
  firma?: number;
  idler?: number[];
  siralama?: "kart" | "ad" | "soyad" | "ise_giris" | "sicil";
  /** Belirli tarihte çalışanlar (işe giriş ≤ son, işten çıkış ≥ bas) */
  bas?: string;
  son?: string;
}

const LISTE = `
  SELECT p.*, g.ad AS grup_ad, b.ad AS bolum_ad, s.ad AS servis_ad, d.ad AS durum_ad, gr.ad AS gorev_ad, f.ad AS firma_ad, g.donem_sure
  FROM personel p
  LEFT JOIN calisma_grubu g ON g.kod = p.grup
  LEFT JOIN tanim b ON b.tur = 'bolum' AND b.kod = p.bolum
  LEFT JOIN tanim s ON s.tur = 'servis' AND s.kod = p.servis
  LEFT JOIN tanim d ON d.tur = 'durum' AND d.kod = p.durum
  LEFT JOIN tanim gr ON gr.tur = 'gorev' AND gr.kod = p.gorev
  LEFT JOIN firma f ON f.kod = p.firma`;

const SIRA = {
  kart: "p.kart_no",
  ad: "p.ad COLLATE NOCASE, p.soyad COLLATE NOCASE",
  soyad: "p.soyad COLLATE NOCASE, p.ad COLLATE NOCASE",
  ise_giris: "p.ise_giris, p.kart_no",
  sicil: "p.sicil_no, p.kart_no",
};

export function personelListesi(f: PersonelFiltresi = {}): PersonelSatiri[] {
  const k: string[] = [];
  const p: unknown[] = [];
  const calisma = f.calisma ?? "aktif";
  if (calisma === "aktif") k.push("(p.isten_cikis IS NULL OR p.isten_cikis > date('now','localtime'))");
  if (calisma === "ayrilan") k.push("p.isten_cikis IS NOT NULL AND p.isten_cikis <= date('now','localtime')");
  if (f.ara) {
    const a = `%${f.ara}%`;
    if (f.aramaAlani === "ad") k.push("p.ad LIKE ?");
    else if (f.aramaAlani === "soyad") k.push("p.soyad LIKE ?");
    else if (f.aramaAlani === "kart") k.push("p.kart_no LIKE ?");
    else {
      k.push("(p.ad || ' ' || p.soyad LIKE ? OR p.kart_no LIKE ? OR p.sicil_no LIKE ?)");
      p.push(a, a);
    }
    p.push(a);
  }
  if (f.kartBas) {
    k.push("p.kart_no >= ?");
    p.push(kartNoDuzelt(f.kartBas));
  }
  if (f.kartBit) {
    k.push("p.kart_no <= ?");
    p.push(kartNoDuzelt(f.kartBit));
  }
  for (const a of ["grup", "bolum", "servis", "durum", "gorev", "firma"] as const) {
    if (f[a]) {
      k.push(`p.${a} = ?`);
      p.push(f[a]);
    }
  }
  if (f.idler) k.push(`p.id IN (${f.idler.map(Number).join(",") || "0"})`);
  if (f.son) {
    k.push("(p.ise_giris IS NULL OR p.ise_giris <= ?)");
    p.push(f.son);
  }
  if (f.bas) {
    k.push("(p.isten_cikis IS NULL OR p.isten_cikis >= ?)");
    p.push(f.bas);
  }
  const sql = `${LISTE} ${k.length ? `WHERE ${k.join(" AND ")}` : ""} ORDER BY ${SIRA[f.siralama ?? "kart"]}`;
  return db().prepare(sql).all(...p) as PersonelSatiri[];
}

export function personelGetir(id: number): PersonelSatiri | undefined {
  return db().prepare(`${LISTE} WHERE p.id = ?`).get(id) as PersonelSatiri | undefined;
}

export function personelKartla(kart: string): Personel | undefined {
  return db().prepare(`SELECT * FROM personel WHERE kart_no = ?`).get(kartNoDuzelt(kart)) as Personel | undefined;
}

export function personelKaydet(v: Partial<Record<PersonelAlani, string | number | null>> & { kart_no: string; ad: string }, id?: number): number {
  const veri = { ...v, kart_no: kartNoDuzelt(String(v.kart_no)) };
  const alanlar = PERSONEL_ALANLARI.filter((a) => a in veri);
  const deg = alanlar.map((a) => (veri as Record<string, unknown>)[a] ?? null);
  if (id) {
    db().prepare(`UPDATE personel SET ${alanlar.map((a) => `${a} = ?`).join(", ")} WHERE id = ?`).run(...deg, id);
    return id;
  }
  return Number(db().prepare(`INSERT INTO personel (${alanlar.join(", ")}) VALUES (${alanlar.map(() => "?").join(", ")})`).run(...deg).lastInsertRowid);
}

export function personelSil(id: number) {
  db().prepare(`DELETE FROM personel WHERE id = ?`).run(id);
}

export function resimKaydet(id: number, veri: Buffer | null) {
  db().prepare(`UPDATE personel SET resim = ? WHERE id = ?`).run(veri, id);
}

export function resimGetir(id: number): Buffer | null {
  return (db().prepare(`SELECT resim FROM personel WHERE id = ?`).get(id) as { resim: Buffer | null } | undefined)?.resim ?? null;
}

export function adSoyad(p: { ad: string; soyad: string }): string {
  return `${p.ad} ${p.soyad}`.trim();
}

/** Ekranda DigiAccess gibi 5 haneli gösterim (cihaz 6 hane gönderir) */
export function kartGoster(k: string): string {
  return k.length === 6 && k.startsWith("0") ? k.slice(1) : k;
}

export function tanimsizKartlar(): { kart_no: string; sayi: number; ilk: string; son: string }[] {
  return db()
    .prepare(
      `SELECT h.kart_no, COUNT(*) AS sayi, MIN(h.zaman) AS ilk, MAX(h.zaman) AS son
       FROM hareket h LEFT JOIN personel p ON p.kart_no = h.kart_no
       WHERE p.id IS NULL AND h.silindi = 0 GROUP BY h.kart_no ORDER BY son DESC`,
    )
    .all() as { kart_no: string; sayi: number; ilk: string; son: string }[];
}

/**
 * Tanımsız kartları geçici adla ("KART 00109") personel olarak açar; adı ve diğer bilgiler sonra kartta düzeltilir.
 * Grup ve bölüm çalışanların en çok kullandığıdır; işe giriş tarihi kartın ilk okumasıdır. Zaten tanımlı kart atlanır.
 */
export function tanimsizKartlariEkle(kartlar: string[]): { kart_no: string; id: number }[] {
  const d = db();
  const enCok = (alan: "grup" | "bolum") =>
    (d.prepare(`SELECT ${alan} AS v FROM personel WHERE isten_cikis IS NULL AND ${alan} IS NOT NULL GROUP BY ${alan} ORDER BY COUNT(*) DESC LIMIT 1`).get() as { v: number } | undefined)?.v ?? null;
  const grup = enCok("grup");
  const bolum = enCok("bolum");
  const ilkOkuma = d.prepare(`SELECT MIN(zaman) AS z FROM hareket WHERE kart_no = ? AND silindi = 0`);
  const eklenen: { kart_no: string; id: number }[] = [];
  d.transaction(() => {
    for (const k of new Set(kartlar.map(kartNoDuzelt))) {
      if (personelKartla(k)) continue;
      const ilk = (ilkOkuma.get(k) as { z: string | null } | undefined)?.z;
      const id = personelKaydet({ kart_no: k, ad: `KART ${kartGoster(k)}`, soyad: "", grup, alt_grup: 1, bolum, ise_giris: ilk ? ilk.slice(0, 10) : null });
      eklenen.push({ kart_no: k, id });
    }
  })();
  return eklenen;
}

/** Maaş zammı: filtreye uyan, belirtilen tarihten önce işe girmiş personelin maaşını yüzde artırır */
export function maasZammi(idler: number[], oran: number): { id: number; eski: number; yeni: number }[] {
  const d = db();
  const sonuc: { id: number; eski: number; yeni: number }[] = [];
  d.transaction(() => {
    for (const id of idler) {
      const p = d.prepare(`SELECT maas, saat_ucreti FROM personel WHERE id = ?`).get(id) as { maas: number; saat_ucreti: number } | undefined;
      if (!p) continue;
      const yeni = Math.round(p.maas * (1 + oran / 100));
      const yeniSaat = p.saat_ucreti ? Math.round(p.saat_ucreti * (1 + oran / 100)) : 0;
      d.prepare(`UPDATE personel SET eski_maas = maas, maas = ?, saat_ucreti = ? WHERE id = ?`).run(yeni, yeniSaat, id);
      sonuc.push({ id, eski: p.maas, yeni });
    }
  })();
  return sonuc;
}
