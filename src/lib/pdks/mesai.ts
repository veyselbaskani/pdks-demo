import type { BordroAlani, GunSonucu } from "./hesap";

export interface GunMesaisi {
  /** Fazla mesai (M) alanı → dakika */
  alanlar: Record<number, number>;
  /** Günün toplam mesai dakikası */
  dk: number;
  /** Günün mesai ücreti (kuruş, kesirli; toplamda yuvarlanır) */
  ucret: number;
}

/**
 * Bir günün fazla mesaisi ve ücreti: bordrodaki gibi her M alanı için dakika / 60 × mesai saat ücreti × (1 + katsayı / 100).
 * Mesaisi olmayan günde null döner.
 */
export function gunMesaisi(g: Pick<GunSonucu, "alanlar">, alanlar: Map<number, BordroAlani>, mesaiSaatUcreti: number): GunMesaisi | null {
  const m: GunMesaisi = { alanlar: {}, dk: 0, ucret: 0 };
  for (const [k, dk] of Object.entries(g.alanlar)) {
    const a = alanlar.get(+k);
    if (!a || a.tur !== "M" || !(dk > 0)) continue;
    m.alanlar[+k] = dk;
    m.dk += dk;
    m.ucret += (dk / 60) * mesaiSaatUcreti * (1 + a.katsayi / 100);
  }
  return m.dk > 0 ? m : null;
}

/** Dönemde maaştan kesilen süre (dakika): gelmeme, geç kalma, erken çıkma ve eksik çalışmanın ceza dahil süresi */
export function kesilenDakika(t: { devamsizlikCeza: number; gecCeza: number; erkenCeza: number; eksikCeza: number }): number {
  return t.devamsizlikCeza + t.gecCeza + t.erkenCeza + t.eksikCeza;
}
