import "server-only";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, kayitEkle } from "@/lib/db";

export type Rol = "yonetici" | "kullanici" | "izleyici";

export const ROL_ADI: Record<Rol, string> = {
  yonetici: "Yönetici",
  kullanici: "Kullanıcı",
  izleyici: "Sadece görüntüleme",
};

/** DigiAccess "Kullanıcı Bilgileri" formundaki yetkiler */
export const YETKILER = {
  sgba: "Saatten Gelen Bilgilerin Aktarılması",
  perbilgi: "Personel Bilgisi (Ekleme/Silme/Değiştirme)",
  gircik: "Giriş Çıkışlar (Ekleme/Silme/Değiştirme)",
  ekkk: "Ek Kesinti ve Kazançlar (Ekleme/Silme/Değiştirme)",
  izin: "İzinler (Ekleme/Silme/Değiştirme)",
  puantaj: "Puantaj (Günlük/Aylık)",
  rapor: "Raporlar (Yazdırma/Önizleme)",
  yplan: "Yıllık Plan",
  grup: "Çalışma Grupları (Ekleme/Silme/Değiştirme)",
  csistemi: "Çalışma Sistemleri (Bölüm/Servis/Görev...)",
  bordro: "Bordro Alanları (Ekleme/Silme/Değiştirme)",
  hesaplamat: "Hesaplama Tabloları (Mesai Tablosu/Tatiller)",
} as const;
export type Yetki = keyof typeof YETKILER;

export interface Kullanici {
  id: number;
  kullanici_adi: string;
  ad_soyad: string;
  rol: Rol;
  yetkiler: string;
}

/** Yöneticinin bütün yetkileri vardır; diğer kullanıcılar seçilen yetkilere sahiptir */
export function yetkiliMi(k: Kullanici, y: Yetki): boolean {
  if (k.rol === "yonetici") return true;
  if (k.rol === "izleyici") return false;
  try {
    return !!(JSON.parse(k.yetkiler || "{}") as Record<string, boolean>)[y];
  } catch {
    return false;
  }
}

export const OTURUM_CEREZI = "pdks_oturum";
const OTURUM_SURESI_SAAT = 12;

import { disErisimMi } from "./disKapi";
import { sifreDogrula } from "./sifre";
export { sifreDogrula, sifreKuraliHatasi, sifreOzeti } from "./sifre";

export function kullaniciVarMi(): boolean {
  return !!db().prepare(`SELECT 1 FROM kullanici LIMIT 1`).get();
}

// --- Kaba kuvvet denemelerine karşı basit sınır (sunucu belleğinde)
const denemeler = new Map<string, { sayi: number; ilk: number }>();
const DENEME_SINIRI = 5;
const DENEME_PENCERESI = 15 * 60 * 1000;

export function girisEngelliMi(anahtar: string): boolean {
  const d = denemeler.get(anahtar);
  if (!d) return false;
  if (Date.now() - d.ilk > DENEME_PENCERESI) {
    denemeler.delete(anahtar);
    return false;
  }
  return d.sayi >= DENEME_SINIRI;
}

function basarisizDeneme(anahtar: string) {
  const d = denemeler.get(anahtar);
  if (!d || Date.now() - d.ilk > DENEME_PENCERESI) denemeler.set(anahtar, { sayi: 1, ilk: Date.now() });
  else d.sayi++;
}

async function istemciIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip") ?? "yerel";
}

/** Başarılıysa oturum çerezini yazar; değilse hata mesajı döner */
export async function girisYap(kullaniciAdi: string, sifre: string): Promise<string | null> {
  const ip = await istemciIp();
  const anahtar = `${ip}|${kullaniciAdi.trim().toLocaleLowerCase("tr-TR")}`;
  if (girisEngelliMi(anahtar)) return "Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.";

  // Kullanıcı adı Türkçe büyük/küçük harf farkı gözetmeden eşleşir (ışık = IŞIK)
  const ara = kullaniciAdi.trim().toLocaleUpperCase("tr-TR");
  const k = (db().prepare(`SELECT id, kullanici_adi, sifre_ozeti, aktif FROM kullanici`).all() as { id: number; kullanici_adi: string; sifre_ozeti: string; aktif: number }[]).find(
    (u) => u.kullanici_adi.toLocaleUpperCase("tr-TR") === ara,
  );
  if (!k || !k.aktif || !sifreDogrula(sifre, k.sifre_ozeti)) {
    basarisizDeneme(anahtar);
    kayitEkle("Hatalı giriş denemesi", `${kullaniciAdi} (${ip})`, k?.id ?? null, "program");
    return "Kullanıcı adı veya şifre hatalı.";
  }
  denemeler.delete(anahtar);
  await oturumAc(k.id, ip);
  return null;
}

export async function oturumAc(kullaniciId: number, ip?: string) {
  const belirtec = randomBytes(32).toString("base64url");
  const bitis = new Date(Date.now() + OTURUM_SURESI_SAAT * 3600 * 1000);
  const d = db();
  d.prepare(`DELETE FROM oturum WHERE bitis < datetime('now')`).run();
  d.prepare(`INSERT INTO oturum (belirtec, kullanici_id, bitis, ip) VALUES (?, ?, ?, ?)`).run(
    belirtec,
    kullaniciId,
    bitis.toISOString().replace("T", " ").slice(0, 19),
    ip ?? null,
  );
  d.prepare(`UPDATE kullanici SET son_giris = datetime('now','localtime') WHERE id = ?`).run(kullaniciId);
  kayitEkle("Programa giriş", ip ?? null, kullaniciId, "program");
  const c = await cookies();
  // İnternetten (Funnel, https) gelindiyse her zaman Secure; ofis içi http erişimde PDKS_HTTPS=0 ile kapatılabilir
  const dis = disErisimMi(await headers());
  c.set(OTURUM_CEREZI, belirtec, {
    httpOnly: true,
    sameSite: "lax",
    secure: dis || (process.env.NODE_ENV === "production" && process.env.PDKS_HTTPS !== "0"),
    path: "/",
    expires: bitis,
  });
}

export async function oturumKapat() {
  const c = await cookies();
  const b = c.get(OTURUM_CEREZI)?.value;
  if (b) {
    const k = db().prepare(`SELECT kullanici_id FROM oturum WHERE belirtec = ?`).get(b) as { kullanici_id: number } | undefined;
    db().prepare(`DELETE FROM oturum WHERE belirtec = ?`).run(b);
    if (k) kayitEkle("Programdan çıkış", null, k.kullanici_id, "program");
  }
  c.delete(OTURUM_CEREZI);
}

/** Geçerli isteğin kullanıcısı (yoksa null) */
export const mevcutKullanici = cache(async (): Promise<Kullanici | null> => {
  const b = (await cookies()).get(OTURUM_CEREZI)?.value;
  if (!b) return null;
  const k = db()
    .prepare(
      `SELECT k.id, k.kullanici_adi, k.ad_soyad, k.rol, k.yetkiler
       FROM oturum o JOIN kullanici k ON k.id = o.kullanici_id
       WHERE o.belirtec = ? AND o.bitis > datetime('now') AND k.aktif = 1`,
    )
    .get(b) as Kullanici | undefined;
  return k ?? null;
});

const ROL_SIRASI: Record<Rol, number> = { izleyici: 0, kullanici: 1, yonetici: 2 };

/** Sayfa ve sunucu işlemlerinde kullanılır: oturum yoksa girişe, yetki yoksa ana sayfaya yönlendirir */
export async function yetki(enAz: Rol = "izleyici"): Promise<Kullanici> {
  const k = await mevcutKullanici();
  if (!k) redirect(kullaniciVarMi() ? "/giris" : "/kurulum");
  if (ROL_SIRASI[k.rol] < ROL_SIRASI[enAz]) redirect("/?yetki=yok");
  return k;
}

export function yazabilir(k: Kullanici): boolean {
  return k.rol !== "izleyici";
}

/** Sunucu işlemlerinde: yetki yoksa hata fırlatır */
/** Sayfa açılırken: yetkisi olmayan kullanıcı hata sayfası yerine Ana Pencere'ye "yetkiniz yok" uyarısıyla döner */
export async function sayfaYetkisi(y: Yetki): Promise<Kullanici> {
  const k = await yetki();
  if (!yetkiliMi(k, y)) redirect("/?yetki=yok");
  return k;
}

/** İşlem (Server Action) içinde: yetki yoksa işlem hata mesajıyla reddedilir */
export async function yetkiGerekli(y: Yetki): Promise<Kullanici> {
  const k = await yetki();
  if (!yetkiliMi(k, y)) {
    // Hata sayfası yerine işlemin yapıldığı ekrana uyarıyla dön (veri değişmez)
    const mesaj = `Bu işlem için yetkiniz yok: ${YETKILER[y]}`;
    let hedef = `/?hata=${encodeURIComponent(mesaj)}`;
    try {
      const ref = (await headers()).get("referer");
      if (ref) {
        const u = new URL(ref);
        u.searchParams.delete("mesaj");
        u.searchParams.set("hata", mesaj);
        hedef = `${u.pathname}${u.search}`;
      }
    } catch {}
    redirect(hedef);
  }
  return k;
}
