/**
 * Bilgi Aktar / DigiAccess hareket dosyası okuyucusu.
 * Satır biçimi: cihaz,kart,yön,YYYY/MM/DD,HH:MM:SS,tip  (ör. 001,000027,1,2025/11/08,13:00:00,1)
 * DigiAccess'in Tnf/Err dosyalarındaki "****** tarih ******" başlıkları atlanır.
 */

export interface HamHareket {
  cihazNo: string;
  kartNo: string;
  /** "YYYY-MM-DD HH:MM:SS" */
  zaman: string;
}

export interface OkumaSonucu {
  hareketler: HamHareket[];
  hatali: string[];
}

const SATIR = /^\s*(\d{1,4}),(\d{1,10}),(\d*),(\d{4})[/.-](\d{2})[/.-](\d{2}),(\d{2}):(\d{2})(?::(\d{2}))?(?:,\d*)?\s*$/;

export function kartNoDuzelt(kart: string): string {
  return kart.trim().padStart(6, "0");
}

export function hareketDosyasiOku(metin: string): OkumaSonucu {
  const hareketler: HamHareket[] = [];
  const hatali: string[] = [];
  for (const satir of metin.split(/\r?\n/)) {
    const t = satir.trim();
    if (!t || t.startsWith("*")) continue;
    const m = SATIR.exec(t);
    if (!m) {
      hatali.push(t);
      continue;
    }
    const [, cihaz, kart, , y, a, g, sa, dk, sn = "00"] = m;
    if (Number(a) < 1 || Number(a) > 12 || Number(g) < 1 || Number(g) > 31 || Number(sa) > 23 || Number(dk) > 59) {
      hatali.push(t);
      continue;
    }
    hareketler.push({
      cihazNo: cihaz.padStart(3, "0"),
      kartNo: kartNoDuzelt(kart),
      zaman: `${y}-${a}-${g} ${sa}:${dk}:${sn}`,
    });
  }
  return { hareketler, hatali };
}

/** Windows-1254 ile kaydedilmiş dosyaları da okuyabilmek için */
export function metneCevir(veri: ArrayBuffer | Uint8Array): string {
  const bayt = veri instanceof Uint8Array ? veri : new Uint8Array(veri);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bayt);
  } catch {
    return new TextDecoder("windows-1254").decode(bayt);
  }
}
