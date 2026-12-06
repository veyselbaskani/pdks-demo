import "server-only";
import { ayarOku, db } from "@/lib/db";

export interface Cihaz {
  no: number;
  ad: string;
  makine_no: number;
  baglanti: "tcp" | "seri" | "usb";
  ip: string | null;
  port: number;
  parola: number;
  com_port: number | null;
  yon: "karisik" | "giris" | "cikis";
  aciklama: string | null;
  son_aktarim: string | null;
  durum: string | null;
}

export const BAGLANTI_TIPLERI = { tcp: "TCP/IP", seri: "Seri Port (RS232/485)", usb: "USB" } as const;
export const GC_DURUMLARI = { karisik: "Giriş-Çıkış", giris: "Yalnız Giriş", cikis: "Yalnız Çıkış" } as const;

/** Ajanın yapabildiği işlemler (BilgiAktar düğmeleri) */
export const KOMUTLAR = {
  aktar: "Bilgileri Aktar",
  test: "Bağlantı Test",
  saat_ayarla: "Tarih/Saat Ayarla",
  personel_kayitlari: "Personel Kayıtları",
  yetkilileri_sil: "Yetkilileri Sil",
  yedekleri_sil: "Yedekleri Sil",
} as const;
export type Komut = keyof typeof KOMUTLAR;

export const cihazlar = () => db().prepare(`SELECT * FROM cihaz ORDER BY no`).all() as Cihaz[];
export const cihazGetir = (no: number) => db().prepare(`SELECT * FROM cihaz WHERE no = ?`).get(no) as Cihaz | undefined;

export function cihazKaydet(c: Omit<Cihaz, "son_aktarim" | "durum">, eskiNo?: number) {
  const d = db();
  if (eskiNo !== undefined && eskiNo !== c.no && cihazGetir(c.no)) throw new Error(`${c.no} numaralı cihaz zaten var.`);
  if (eskiNo === undefined && cihazGetir(c.no)) throw new Error(`${c.no} numaralı cihaz zaten var.`);
  if (c.baglanti === "tcp" && !c.ip) throw new Error("IP adresini girin.");
  if (eskiNo !== undefined) {
    d.prepare(`UPDATE cihaz SET no=?, ad=?, makine_no=?, baglanti=?, ip=?, port=?, parola=?, com_port=?, yon=?, aciklama=? WHERE no=?`).run(
      c.no, c.ad, c.makine_no, c.baglanti, c.ip, c.port, c.parola, c.com_port, c.yon, c.aciklama, eskiNo,
    );
  } else {
    d.prepare(`INSERT INTO cihaz (no, ad, makine_no, baglanti, ip, port, parola, com_port, yon, aciklama) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
      c.no, c.ad, c.makine_no, c.baglanti, c.ip, c.port, c.parola, c.com_port, c.yon, c.aciklama,
    );
  }
}

export function cihazSil(no: number) {
  db().prepare(`DELETE FROM cihaz WHERE no = ?`).run(no);
}

export interface AjanKomutu {
  id: number;
  zaman: string;
  komut: Komut;
  cihaz_no: number | null;
  parametre: string | null;
  durum: "bekliyor" | "calisiyor" | "tamam" | "hata";
  sonuc: string | null;
  bitis: string | null;
  kullanici: string | null;
}

export function komutEkle(komut: Komut, cihazNo: number | null, parametre: Record<string, unknown> | null, kullaniciId: number | null): number {
  return Number(
    db()
      .prepare(`INSERT INTO ajan_komut (komut, cihaz_no, parametre, kullanici_id) VALUES (?, ?, ?, ?)`)
      .run(komut, cihazNo, parametre ? JSON.stringify(parametre) : null, kullaniciId).lastInsertRowid,
  );
}

export function komutlar(limit = 30): AjanKomutu[] {
  return db()
    .prepare(`SELECT a.*, k.ad_soyad AS kullanici FROM ajan_komut a LEFT JOIN kullanici k ON k.id = a.kullanici_id ORDER BY a.id DESC LIMIT ?`)
    .all(limit) as AjanKomutu[];
}

export function komutGetir(id: number): AjanKomutu | undefined {
  return db().prepare(`SELECT a.*, NULL AS kullanici FROM ajan_komut a WHERE a.id = ?`).get(id) as AjanKomutu | undefined;
}

/**
 * Ajana sıradaki komutu verir ve "çalışıyor" yapar. 10 dakikadır "çalışıyor"da kalan
 * komut (ajan kapanmış olabilir) hata sayılır.
 */
export function siradakiKomut(): (AjanKomutu & { cihaz: Cihaz | null }) | null {
  const d = db();
  d.prepare(`UPDATE ajan_komut SET durum='hata', sonuc='Ajan yanıt vermedi', bitis=datetime('now','localtime') WHERE durum='calisiyor' AND zaman < datetime('now','localtime','-10 minutes')`).run();
  const k = d.transaction(() => {
    const r = d.prepare(`SELECT * FROM ajan_komut WHERE durum='bekliyor' ORDER BY id LIMIT 1`).get() as AjanKomutu | undefined;
    if (r) d.prepare(`UPDATE ajan_komut SET durum='calisiyor' WHERE id=?`).run(r.id);
    return r;
  })();
  if (!k) return null;
  return { ...k, cihaz: k.cihaz_no ? (cihazGetir(k.cihaz_no) ?? null) : null };
}

export function komutSonucu(id: number, basarili: boolean, sonuc: string) {
  const d = db();
  d.prepare(`UPDATE ajan_komut SET durum=?, sonuc=?, bitis=datetime('now','localtime') WHERE id=?`).run(basarili ? "tamam" : "hata", sonuc.slice(0, 20000), id);
  const k = komutGetir(id);
  if (k?.cihaz_no) {
    d.prepare(`UPDATE cihaz SET durum=? WHERE no=?`).run(basarili ? "Bağlantı başarılı" : sonuc.slice(0, 200), k.cihaz_no);
    if (basarili && k.komut === "aktar") d.prepare(`UPDATE cihaz SET son_aktarim=datetime('now','localtime') WHERE no=?`).run(k.cihaz_no);
  }
}

export const bekleyenKomutVar = () => !!db().prepare(`SELECT 1 FROM ajan_komut WHERE durum IN ('bekliyor','calisiyor') LIMIT 1`).get();

/** Ajanın kendiliğinden aktarım aralığı (dakika, 0 = kapalı) */
export const otomatikAktarimDakika = () => Number(ayarOku("otomatik_aktarim_dk") ?? 0);
