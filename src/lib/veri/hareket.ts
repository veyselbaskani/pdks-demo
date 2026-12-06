import "server-only";
import { db, kayitEkle } from "@/lib/db";
import { hareketDosyasiOku, kartNoDuzelt, type HamHareket } from "@/lib/pdks/hareketDosyasi";
import { kilitliMi } from "./kilit";
import { gunZamanlari } from "@/lib/pdks/topluGun";
import { gunEkle } from "@/lib/pdks/zaman";

export interface AktarimSonucu {
  aktarimId: number;
  toplam: number;
  eklenen: number;
  tekrar: number;
  tanimsiz: number;
  hatali: number;
  gecersizTarih: number;
  kapaliDonem: number;
  tanimsizKartlar: string[];
  hataliSatirlar: { satir: string; sebep: string }[];
}

/**
 * Ham okumaları kaydeder. Aynı kartın aynı dakikasında okuma zaten varsa (iptal edilmiş olsa da) tekrar sayılır:
 * cihaz saniyeyle (19:02:04), Bilgi Aktar dosyaları saniyesiz (19:02:00) yazar; iptal edilmiş okuma geri gelmemeli.
 */
export function hareketleriKaydet(
  hareketler: HamHareket[],
  kaynak: "dosya" | "ajan" | "cihaz",
  dosya: string | null,
  kullaniciId: number | null,
  hataliSatirlar: string[] = [],
): AktarimSonucu {
  const d = db();
  const kartlar = new Set((d.prepare(`SELECT kart_no FROM personel`).all() as { kart_no: string }[]).map((r) => r.kart_no));
  const ekle = d.prepare(`INSERT OR IGNORE INTO hareket (kart_no, zaman, cihaz_no, kaynak, aktarim_id) VALUES (?, ?, ?, 'cihaz', ?)`);
  const ayniDakika = d.prepare(`SELECT 1 FROM hareket WHERE kart_no = ? AND zaman >= ? AND zaman < ? LIMIT 1`);
  const s: AktarimSonucu = {
    aktarimId: 0,
    toplam: hareketler.length,
    eklenen: 0,
    tekrar: 0,
    tanimsiz: 0,
    hatali: hataliSatirlar.length,
    gecersizTarih: 0,
    kapaliDonem: 0,
    tanimsizKartlar: [],
    hataliSatirlar: hataliSatirlar.slice(0, 200).map((satir) => ({ satir, sebep: "Okunamayan satır" })),
  };
  const tanimsiz = new Set<string>();
  const simdi = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  d.transaction(() => {
    s.aktarimId = Number(d.prepare(`INSERT INTO aktarim (kaynak, dosya, kullanici_id) VALUES (?, ?, ?)`).run(kaynak, dosya, kullaniciId).lastInsertRowid);
    const kapali = new Map<string, boolean>();
    for (const h of hareketler) {
      if (h.zaman < "2000-01-01" || h.zaman.slice(0, 10) > simdi) {
        s.gecersizTarih++;
        if (s.hataliSatirlar.length < 200) s.hataliSatirlar.push({ satir: `${h.cihazNo},${h.kartNo},${h.zaman}`, sebep: "Geçersiz tarih ve saat" });
        continue;
      }
      const ay = h.zaman.slice(0, 7);
      if (!kapali.has(ay)) kapali.set(ay, kilitliMi(h.zaman));
      if (kapali.get(ay)) {
        s.kapaliDonem++;
        continue;
      }
      const dk = h.zaman.slice(0, 16);
      if (!ayniDakika.get(h.kartNo, dk, `${dk}~`) && ekle.run(h.kartNo, h.zaman, h.cihazNo, s.aktarimId).changes) {
        s.eklenen++;
        if (!kartlar.has(h.kartNo)) tanimsiz.add(h.kartNo);
      } else s.tekrar++;
    }
    s.tanimsiz = tanimsiz.size;
    s.tanimsizKartlar = [...tanimsiz].sort();
    for (const k of s.tanimsizKartlar) if (s.hataliSatirlar.length < 200) s.hataliSatirlar.push({ satir: k, sebep: "Tanımsız kart" });
    d.prepare(`UPDATE aktarim SET toplam=?, eklenen=?, tekrar=?, tanimsiz=?, hatali=?, hatalar=? WHERE id=?`).run(
      s.toplam, s.eklenen, s.tekrar, s.tanimsiz, s.hatali + s.gecersizTarih, JSON.stringify(s.hataliSatirlar), s.aktarimId,
    );
  })();
  if (s.eklenen) {
    elleDuzeltmeleriUzlastir();
    digiAccessGunleriniUzlastir();
  }
  return s;
}

export function dosyaAktar(metin: string, dosya: string, kaynak: "dosya" | "ajan" | "cihaz", kullaniciId: number | null) {
  const { hareketler, hatali } = hareketDosyasiOku(metin);
  return hareketleriKaydet(hareketler, kaynak, dosya, kullaniciId, hatali);
}

export const DIGIACCESS_ELLE = "DigiAccess'te elle girilmiş";
export const DIGIACCESS_CIHAZ = "DigiAccess";

/**
 * DigiAccess'in işlediği günlerde DigiAccess'in giriş-çıkış çiftleri esastır: o gün DigiAccess'in
 * kullanmadığı cihaz okumaları (ör. sonradan elle düzeltilen çıkış, ara okumalar) iz bırakılarak devre dışı kalır.
 */
export function digiAccessGunleriniUzlastir(): number {
  return db()
    .prepare(
      `UPDATE hareket SET silindi = 1, aciklama = 'DigiAccess''te kullanılmamış okuma'
       WHERE silindi = 0 AND kaynak = 'cihaz' AND aciklama IS NULL
         AND EXISTS (SELECT 1 FROM hareket g WHERE g.kart_no = hareket.kart_no AND g.silindi = 0
                       AND g.zaman >= date(hareket.zaman) AND g.zaman < date(hareket.zaman, '+1 day')
                       AND g.aciklama IN ('DigiAccess', 'DigiAccess''te elle girilmiş'))`,
    )
    .run().changes;
}

/** DigiAccess'te elle düzeltilmiş saat, 30 dk yakınındaki cihaz okumasının yerine geçer (cihaz okuması iz bırakarak iptal edilir) */
export function elleDuzeltmeleriUzlastir(): number {
  return db()
    .prepare(
      `UPDATE hareket SET silindi = 1, aciklama = 'DigiAccess''te elle düzeltilmiş'
       WHERE id IN (
         SELECT (SELECT c.id FROM hareket c
                 WHERE c.kart_no = e.kart_no AND c.kaynak = 'cihaz' AND c.silindi = 0 AND c.zaman != e.zaman
                   AND c.zaman BETWEEN datetime(e.zaman, '-30 minutes') AND datetime(e.zaman, '+30 minutes')
                 ORDER BY abs(strftime('%s', c.zaman) - strftime('%s', e.zaman)) LIMIT 1)
         FROM hareket e WHERE e.kaynak = 'elle' AND e.silindi = 0 AND e.aciklama = ?
       )`,
    )
    .run(DIGIACCESS_ELLE).changes;
}

/** Kartların aralıktaki geçerli okumaları: kart → zaman listesi */
export function okumalar(kartlar: string[], bas: string, son: string): Map<string, string[]> {
  const m = new Map<string, string[]>(kartlar.map((k) => [k, []]));
  if (!kartlar.length) return m;
  const r = db()
    .prepare(
      `SELECT kart_no, zaman FROM hareket WHERE silindi = 0 AND zaman >= ? AND zaman < ?
       ${kartlar.length < 500 ? `AND kart_no IN (${kartlar.map(() => "?").join(",")})` : ""} ORDER BY zaman`,
    )
    .all(bas, son, ...(kartlar.length < 500 ? kartlar : [])) as { kart_no: string; zaman: string }[];
  for (const s of r) m.get(s.kart_no)?.push(s.zaman);
  return m;
}

function kilitKontrol(zaman: string) {
  if (kilitliMi(zaman)) throw new Error(`${zaman.slice(0, 7)} dönemi kapatılmış; önce dönemi açın.`);
}

/** Elle okuma ekler (DigiAccess'te tür "E") */
export function elleEkle(kartNo: string, zaman: string, aciklama: string, kullaniciId: number | null) {
  kilitKontrol(zaman);
  const kart = kartNoDuzelt(kartNo);
  const z = zaman.length === 16 ? `${zaman}:00` : zaman;
  const d = db();
  // Aynı dakikada geçerli okuma varsa (ör. cihazdan 08:00:23) ikinci kez eklenmez
  if (d.prepare(`SELECT 1 FROM hareket WHERE kart_no = ? AND zaman >= ? AND zaman < ? AND silindi = 0`).get(kart, z.slice(0, 16), `${z.slice(0, 16)}~`)) return;
  const v = d.prepare(`SELECT id, silindi FROM hareket WHERE kart_no = ? AND zaman = ?`).get(kart, z) as { id: number; silindi: number } | undefined;
  if (v) d.prepare(`UPDATE hareket SET silindi = 0, kaynak = 'elle', aciklama = ?, kullanici_id = ? WHERE id = ?`).run(aciklama, kullaniciId, v.id);
  else d.prepare(`INSERT INTO hareket (kart_no, zaman, kaynak, aciklama, kullanici_id) VALUES (?, ?, 'elle', ?, ?)`).run(kart, z, aciklama, kullaniciId);
}

/**
 * Okumaları iz bırakarak iptal eder. Ekranlar saati dakikayla gösterir (cihaz saniyeyle yazar: 19:02:04),
 * bu yüzden aynı dakikadaki okuma eşleşir. Hiçbir okuma bulunamazsa hata verir; sessizce geçmez.
 */
export function okumaSil(zamanlar: { kart: string; zaman: string }[], aciklama: string, kullaniciId: number): number {
  const d = db();
  let n = 0;
  d.transaction(() => {
    for (const { kart, zaman } of zamanlar) {
      kilitKontrol(zaman);
      n += d
        .prepare(`UPDATE hareket SET silindi = 1, aciklama = ?, kullanici_id = ? WHERE kart_no = ? AND substr(zaman, 1, 16) = substr(?, 1, 16) AND silindi = 0`)
        .run(aciklama, kullaniciId, kartNoDuzelt(kart), zaman).changes;
    }
    if (zamanlar.length && !n) throw new Error("Silinecek okuma bulunamadı (liste güncel değil olabilir, sayfayı yenileyin).");
  })();
  kayitEkle("Giriş-çıkış silindi", `${n} okuma: ${zamanlar.slice(0, 5).map((z) => `${z.kart} ${z.zaman}`).join(", ")}`, kullaniciId, "giris-cikis");
  return n;
}

/**
 * Toplu giriş-çıkış ekleme (DigiAccess "Giriş Çıkış Ekleme"). Tolerans verilirse her kişiye
 * ± tolerans dakika içinde rastgele saat yazılır.
 */
/** DigiAccess "Tümünü Sil": kapatılmamış dönemlerdeki bütün okumaları iz bırakarak siler */
export function tumOkumalariSil(kullaniciId: number): number {
  const n = db()
    .prepare(
      `UPDATE hareket SET silindi = 1, aciklama = 'Tümünü Sil', kullanici_id = ?
       WHERE silindi = 0 AND substr(zaman, 1, 7) NOT IN (SELECT ay FROM kilitli_donem)`,
    )
    .run(kullaniciId).changes;
  kayitEkle("Bütün giriş-çıkışlar silindi", `${n} okuma (kapalı dönemler hariç)`, kullaniciId, "giris-cikis");
  return n;
}

export function topluGirisCikis(
  kartlar: string[],
  giris: string | null,
  cikis: string | null,
  girisTol: number,
  cikisTol: number,
  kullaniciId: number,
): number {
  const sapma = (z: string, tol: number) => {
    if (!tol) return z;
    const d = new Date(`${z.replace(" ", "T")}Z`);
    d.setUTCMinutes(d.getUTCMinutes() + Math.round((Math.random() * 2 - 1) * tol));
    return d.toISOString().slice(0, 16).replace("T", " ");
  };
  let n = 0;
  db().transaction(() => {
    for (const k of kartlar) {
      if (giris) {
        elleEkle(k, sapma(giris, girisTol), "Toplu giriş-çıkış ekleme", kullaniciId);
        n++;
      }
      if (cikis) {
        elleEkle(k, sapma(cikis, cikisTol), "Toplu giriş-çıkış ekleme", kullaniciId);
        n++;
      }
    }
  })();
  kayitEkle("Giriş-çıkış eklendi", `${kartlar.length} personel, giriş ${giris ?? "-"}, çıkış ${cikis ?? "-"}`, kullaniciId, "giris-cikis");
  return n;
}

/**
 * Bir personele seçilen günlerin her birine aynı giriş ve çıkış saatini yazar (Toplu Gün Ekleme; DigiAccess'e ek).
 * O gün zaten okuması olan günler atlanır; kapalı döneme düşen gün varsa hiçbir şey yazılmaz.
 */
export function topluGunEkle(kartNo: string, gunler: string[], girisSaati: string, cikisSaati: string, kullaniciId: number): { eklenen: string[]; atlanan: string[] } {
  const kart = kartNoDuzelt(kartNo);
  const d = db();
  const okumaVar = d.prepare(`SELECT 1 FROM hareket WHERE kart_no = ? AND silindi = 0 AND zaman >= ? AND zaman < ?`);
  const eklenen: string[] = [];
  const atlanan: string[] = [];
  d.transaction(() => {
    for (const t of [...new Set(gunler)].sort()) {
      const z = gunZamanlari(t, girisSaati, cikisSaati);
      kilitKontrol(z.giris);
      kilitKontrol(z.cikis);
      if (okumaVar.get(kart, `${t} 00:00`, `${gunEkle(t, 1)} 00:00`)) {
        atlanan.push(t);
        continue;
      }
      elleEkle(kart, z.giris, "Toplu gün ekleme", kullaniciId);
      elleEkle(kart, z.cikis, "Toplu gün ekleme", kullaniciId);
      eklenen.push(t);
    }
  })();
  return { eklenen, atlanan };
}

/** Bir giriş-çıkış çiftini değiştirir (DigiAccess "Giriş Çıkış Düzeltme") */
export function ciftDuzelt(kart: string, eski: (string | null)[], yeniGiris: string | null, yeniCikis: string | null, kullaniciId: number) {
  // Değişmeyen saat (aynı dakika) olduğu gibi kalır; yalnız değişen okuma iptal edilip yerine "E" eklenir
  const dk = (z: string | null) => (z ? z.slice(0, 16) : null);
  const eskiler = eski.filter((x): x is string => !!x);
  const yeniler = [yeniGiris, yeniCikis].filter((x): x is string => !!x);
  db().transaction(() => {
    const silinecek = eskiler.filter((e) => !yeniler.some((y) => dk(y) === dk(e)));
    if (silinecek.length) okumaSil(silinecek.map((zaman) => ({ kart, zaman })), "Giriş-çıkış düzeltildi", kullaniciId);
    for (const y of yeniler) if (!eskiler.some((e) => dk(e) === dk(y))) elleEkle(kart, y, "Giriş-çıkış düzeltme", kullaniciId);
  })();
}

export function sonAktarimlar(limit = 20) {
  return db()
    .prepare(`SELECT a.*, k.ad_soyad AS kullanici FROM aktarim a LEFT JOIN kullanici k ON k.id = a.kullanici_id ORDER BY a.id DESC LIMIT ?`)
    .all(limit) as {
    id: number;
    zaman: string;
    kaynak: string;
    dosya: string | null;
    toplam: number;
    eklenen: number;
    tekrar: number;
    tanimsiz: number;
    hatali: number;
    hatalar: string | null;
    kullanici: string | null;
  }[];
}
