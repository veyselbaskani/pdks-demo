import { saatDk, type GunSonucu } from "./hesap";
import { gunEkle } from "./zaman";

type EksikGun = Pick<GunSonucu, "tarih" | "devamsizGun" | "eksikOkuma" | "gec" | "erken" | "eksik">;

export interface EksikGunParcalari {
  /** Gelmediği günler ("07", "21"; dönem ayı aşınca "30.09") */
  gelmedi: string[];
  /** Okuması eksik günler */
  okuma: string[];
  /** Gelip eksik çalıştığı günler: "14 (00:24)" */
  saat: string[];
  /** Eksik saat günlerinin toplam dakikası */
  saatToplam: number;
}

/** Dönem bir ayı aşıyorsa yalnız gün numarası yanıltır, ay da yazılır */
function gunYazici(gunler: EksikGun[]) {
  const tekAy = new Set(gunler.map((g) => g.tarih.slice(0, 7))).size <= 1;
  return (t: string) => (tekAy ? t.slice(8, 10) : `${t.slice(8, 10)}.${t.slice(5, 7)}`);
}

/** Eksik günleri üç ayrı listeye ayırır; üçü karıştırılmaz (Eksik Günler raporu ve bordrodaki metin) */
export function eksikGunParcalari(gunler: EksikGun[]): EksikGunParcalari {
  const gun = gunYazici(gunler);
  const gelmedi = gunler.filter((g) => g.devamsizGun > 0 && !g.eksikOkuma).map((g) => gun(g.tarih));
  const okuma = gunler.filter((g) => g.eksikOkuma).map((g) => gun(g.tarih));
  const saatGunleri = gunler.filter((g) => !g.eksikOkuma && !g.devamsizGun && g.gec + g.erken + g.eksik > 0);
  const saat = saatGunleri.map((g) => `${gun(g.tarih)} (${saatDk(g.gec + g.erken + g.eksik)})`);
  const saatToplam = saatGunleri.reduce((t, g) => t + g.gec + g.erken + g.eksik, 0);
  return { gelmedi, okuma, saat, saatToplam };
}

/** Sıralı tarihlerde ardışık günleri birleştirir: 01, 02, 03, 08 → "01-03, 08" */
function araliklar(tarihler: string[], gun: (t: string) => string): string {
  const gruplar: [string, string][] = [];
  for (const t of tarihler) {
    const son = gruplar.at(-1);
    if (son && gunEkle(son[1], 1) === t) son[1] = t;
    else gruplar.push([t, t]);
  }
  return gruplar.map(([a, b]) => (a === b ? gun(a) : `${gun(a)}-${gun(b)}`)).join(", ");
}

/** Bordroda gösterilecek gün listesi: "Gelmedi: 07-08, 21 · Okuma eksik: 01 · Eksik saat: 14 (00:24)". Üçü karıştırılmaz. */
export function eksikGunMetni(gunler: EksikGun[]): string {
  const gun = gunYazici(gunler);
  const gelmedi = araliklar(gunler.filter((g) => g.devamsizGun > 0 && !g.eksikOkuma).map((g) => g.tarih), gun);
  const okuma = araliklar(gunler.filter((g) => g.eksikOkuma).map((g) => g.tarih), gun);
  const { saat } = eksikGunParcalari(gunler);
  return [
    gelmedi ? `Gelmedi: ${gelmedi}` : "",
    okuma ? `Okuma eksik: ${okuma}` : "",
    saat.length ? `Eksik saat: ${saat.join(", ")}` : "",
  ].filter(Boolean).join(" · ");
}

/** Maaşlı personelde maaş ile normal çalışma ücreti arasındaki fark (kuruş); eksik yoksa 0 */
export function maastanEksik(maas: number, normalUcret: number): number {
  return maas > 0 ? Math.max(0, maas - normalUcret) : 0;
}
