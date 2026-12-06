import { gunEkle, haftaGunu } from "./zaman";

/** Toplu gün eklemede bir günün bilinen durumu (puantajdan) */
export interface GunBilgisi {
  /** O gün zaten okuma var: eklenmez (üst üste kayıt günü bozar) */
  okuma?: boolean;
  /** Tatil tablosunun adı (ör. "Resmi Tatil.", "Hafta Tatili Pazar") */
  tatil?: string;
  /** İzin / rapor türü */
  izin?: string;
}

export interface PlanGunu {
  tarih: string;
  /** 1 = Pazartesi … 7 = Pazar */
  haftaGunu: number;
  /** Varsayılan olarak işaretli mi */
  secili: boolean;
  /** İşaretlenemez (okuması var) */
  kapali: boolean;
  /** Kullanıcıya gösterilecek not */
  not?: string;
}

/**
 * Tarih aralığındaki günleri ve varsayılan seçimi çıkarır. Seçilen haftanın günleri işaretli gelir; şunlar
 * işaretsiz gelir ama kullanıcı isterse işaretleyebilir: izinli günler ve hafta içine düşen tatiller (bayram,
 * resmi tatil). Hafta sonu tatil tabloları (her Cumartesi/Pazar) seçimi etkilemez. Okuması olan gün kapalıdır.
 */
export function topluGunPlani(bas: string, son: string, haftaGunleri: number[], bilgi: Record<string, GunBilgisi>, enFazla = 62): PlanGunu[] {
  const l: PlanGunu[] = [];
  if (!bas || !son || bas > son) return l;
  for (let t = bas; t <= son && l.length < enFazla; t = gunEkle(t, 1)) {
    const hg = haftaGunu(t);
    const b = bilgi[t] ?? {};
    const ozelTatil = b.tatil && hg <= 5 ? b.tatil : undefined;
    const not = b.okuma ? "okuma var" : (b.izin ?? ozelTatil);
    l.push({ tarih: t, haftaGunu: hg, kapali: !!b.okuma, secili: !b.okuma && !b.izin && !ozelTatil && haftaGunleri.includes(hg), not });
  }
  return l;
}

/** Çıkış saati girişten küçük ya da eşitse (gece vardiyası) çıkış ertesi güne yazılır */
export function gunZamanlari(tarih: string, giris: string, cikis: string): { giris: string; cikis: string } {
  return { giris: `${tarih} ${giris}`, cikis: `${cikis <= giris ? gunEkle(tarih, 1) : tarih} ${cikis}` };
}
