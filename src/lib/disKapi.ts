/**
 * Dışarıdan erişim kapısı. İnternetten (Tailscale Funnel, https://….ts.net) gelen istek, programın kendi
 * kullanıcı girişinden önce ayrı bir e-posta + şifre ile açılan kapıdan geçer. Ofis içi erişim (localhost,
 * yerel ağ, Tailscale özel ağı) ve cihaz ajanı bu kapıya takılmaz.
 *
 * Proxy de kullandığı için `server-only` modüllerine bağlı değildir; ayarları veritabanından salt okunur okur.
 * Ayarlar (ayar tablosu): dis_kapi_eposta, dis_kapi_sifre_ozeti (scrypt), dis_kapi_anahtar (çerez imzası).
 */
import Database from "better-sqlite3";
import { createHmac, timingSafeEqual } from "node:crypto";
import path from "node:path";

export const KAPI_CEREZI = "pdks_kapi";
export const KAPI_SURESI_SAAT = 12;

/** İsteğin internetten (Tailscale Funnel) gelip gelmediği */
export function disErisimMi(basliklar: Headers): boolean {
  // Yalnız deneme sunucusunda: her isteği dışarıdan gelmiş say (Funnel açmadan kapıyı denemek için)
  if (process.env.PDKS_DIS_ERISIM_TESTI === "1") return true;
  if (basliklar.has("tailscale-funnel-request")) return true;
  return disAdres(basliklar) !== null;
}

/** İstek ….ts.net adresine geldiyse o adres (yönlendirmeler https ile bu adrese yapılır), değilse null */
export function disAdres(basliklar: Headers): string | null {
  const host = (basliklar.get("x-forwarded-host") ?? basliklar.get("host") ?? "").split(",")[0].trim().toLowerCase();
  return host.replace(/:\d+$/, "").endsWith(".ts.net") ? host : null;
}

export interface KapiAyari {
  eposta: string;
  sifreOzeti: string;
  anahtar: string;
}

let onbellek: { zaman: number; ayar: KapiAyari | null } | null = null;

/** Kapı ayarları; ayarlanmamışsa null (dışarıdan erişim kapalı). 5 sn önbellekli. */
export function kapiAyari(): KapiAyari | null {
  if (onbellek && Date.now() - onbellek.zaman < 5000) return onbellek.ayar;
  let ayar: KapiAyari | null = null;
  try {
    const yol = process.env.PDKS_VERITABANI ?? path.join(process.cwd(), "veri", "pdks.db");
    const d = new Database(yol, { readonly: true, fileMustExist: true });
    try {
      const oku = (k: string) => (d.prepare(`SELECT deger FROM ayar WHERE anahtar = ?`).get(k) as { deger: string } | undefined)?.deger || null;
      const eposta = oku("dis_kapi_eposta");
      const sifreOzeti = oku("dis_kapi_sifre_ozeti");
      const anahtar = oku("dis_kapi_anahtar");
      if (eposta && sifreOzeti && anahtar) ayar = { eposta, sifreOzeti, anahtar };
    } finally {
      d.close();
    }
  } catch {
    ayar = null;
  }
  onbellek = { zaman: Date.now(), ayar };
  return ayar;
}

export function kapiOnbelleginiTemizle() {
  onbellek = null;
}

const imza = (veri: string, anahtar: string) => createHmac("sha256", anahtar).update(veri).digest("base64url");

/** "bitişZamanı.imza" biçiminde çerez değeri */
export function kapiCereziUret(anahtar: string, simdi = Date.now()): string {
  const bitis = String(simdi + KAPI_SURESI_SAAT * 3600_000);
  return `${bitis}.${imza(bitis, anahtar)}`;
}

export function kapiCereziGecerli(deger: string | undefined, anahtar: string, simdi = Date.now()): boolean {
  if (!deger) return false;
  const [bitis, gelen] = deger.split(".");
  if (!bitis || !gelen || !(Number(bitis) > simdi)) return false;
  const a = Buffer.from(imza(bitis, anahtar));
  const b = Buffer.from(gelen);
  return a.length === b.length && timingSafeEqual(a, b);
}
