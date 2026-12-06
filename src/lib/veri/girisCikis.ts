import "server-only";
import { db } from "@/lib/db";
import { dakikaTarih, tarihDakika } from "@/lib/pdks/zaman";
import { adSoyad, type PersonelFiltresi, type PersonelSatiri } from "./personel";
import { puantajHesapla } from "./puantaj";

export interface GirisCikisCifti {
  personel: PersonelSatiri;
  /** Puantaj günü */
  tarih: string;
  giris: string | null; // "YYYY-MM-DD HH:MM:SS"
  girisTur: string; // "E" elle, "" cihaz
  cikis: string | null;
  cikisTur: string;
}

function zamanYaz(tarih: string, dk: number): string {
  const m = tarihDakika(tarih) + dk;
  const t = dakikaTarih(m);
  const r = ((m % 1440) + 1440) % 1440;
  return `${t} ${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}:00`;
}

/**
 * Personellerin giriş-çıkış çiftleri (DigiAccess GIRCIK görünümü). Okumalar puantajdaki gibi
 * gün dönüm saatine göre günlere dağıtılır ve sırayla çiftlenir.
 */
export function girisCikislar(bas: string, son: string, filtre: PersonelFiltresi = {}): GirisCikisCifti[] {
  const sonuc = puantajHesapla(bas, son, filtre);
  const kartlar = sonuc.map((s) => s.personel.kart_no);
  const tur = new Map<string, string>();
  if (kartlar.length) {
    const r = db()
      .prepare(`SELECT kart_no, zaman, kaynak FROM hareket WHERE silindi = 0 AND zaman >= date(?, '-1 day') AND zaman < date(?, '+2 day') AND kaynak = 'elle'`)
      .all(bas, son) as { kart_no: string; zaman: string; kaynak: string }[];
    for (const x of r) tur.set(`${x.kart_no}|${x.zaman.slice(0, 16)}`, "E");
  }
  const l: GirisCikisCifti[] = [];
  for (const { personel: p, gunler } of sonuc) {
    for (const g of gunler) {
      const ok = g.okumalar;
      const t = (z: string | null) => (z ? (tur.get(`${p.kart_no}|${z.slice(0, 16)}`) ?? "") : "");
      for (let i = 0; i < ok.length; i += 2) {
        let giris: string | null = zamanYaz(g.tarih, ok[i]);
        let cikis = i + 1 < ok.length ? zamanYaz(g.tarih, ok[i + 1]) : null;
        // Tek okumalı gün: puantaj okumayı çıkış saydıysa giriş eksiktir
        if (!cikis && ok.length === 1 && g.giris === null && g.cikis !== null) {
          cikis = giris;
          giris = null;
        }
        l.push({ personel: p, tarih: g.tarih, giris, girisTur: t(giris), cikis, cikisTur: t(cikis) });
      }
    }
  }
  return l;
}

/** Giriş-çıkış ekranındaki kart basma, saat ve sıralama seçenekleri */
export function girisCikisFiltrele(l: GirisCikisCifti[], sp: Record<string, string | string[] | undefined>) {
  const param = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v) || undefined;
  };
  const saat = (z: string | null) => (z ? z.slice(11, 16) : "");
  const basma = param("basma") ?? "tumu";
  const gSaat = param("gsaat");
  const cSaat = param("csaat");
  const gYon = param("gyon") ?? "sonra";
  const cYon = param("cyon") ?? "once";
  const sira = param("gcsira") ?? "tarih";
  const r = l.filter((c) => {
    if (basma === "giris" && c.giris) return false;
    if (basma === "cikis" && c.cikis) return false;
    if (basma === "herhangi" && c.giris && c.cikis) return false;
    if (gSaat && (!c.giris || (gYon === "sonra" ? saat(c.giris) < gSaat : saat(c.giris) > gSaat))) return false;
    if (cSaat && (!c.cikis || (cYon === "once" ? saat(c.cikis) > cSaat : saat(c.cikis) < cSaat))) return false;
    return true;
  });
  r.sort((a, b) => {
    const t = (a.giris ?? a.tarih).localeCompare(b.giris ?? b.tarih);
    if (sira === "kart") return a.personel.kart_no.localeCompare(b.personel.kart_no) || t;
    if (sira === "ad") return adSoyad(a.personel).localeCompare(adSoyad(b.personel), "tr") || t;
    if (sira === "bolum") return (a.personel.bolum_ad ?? "").localeCompare(b.personel.bolum_ad ?? "", "tr") || t;
    return t || a.personel.kart_no.localeCompare(b.personel.kart_no);
  });
  return r;
}

