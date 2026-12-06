/** İş Kanunu m.53: kıdem yılına göre yıllık izin günü; 18 yaş ve altı, 50 yaş ve üstü en az 20 gün */
export function yillikIzinHakki(kidem: number, yas: number | null): number {
  if (kidem < 1) return 0;
  const hak = kidem <= 5 ? 14 : kidem < 15 ? 20 : 26;
  return yas !== null && (yas <= 18 || yas >= 50) ? Math.max(hak, 20) : hak;
}

function yasi(dogum: string | null, tarih: string): number | null {
  if (!dogum || !/^\d{4}-\d{2}-\d{2}/.test(dogum)) return null;
  const y = Number(tarih.slice(0, 4)) - Number(dogum.slice(0, 4));
  return tarih.slice(5, 10) < dogum.slice(5, 10) ? y - 1 : y;
}

export interface IzinKullanimi {
  tarih: string;
  saatlik: number;
  sure: number;
  gunlukSure: number | null;
}

/** Kullanılan gün: aynı gün iki kez sayılmaz; saatlik izin günün oranı kadardır */
export function kullanilanGun(kayitlar: IzinKullanimi[]): number {
  const gunler = new Map<string, number>();
  for (const k of kayitlar) {
    const oran = k.saatlik ? k.sure / (k.gunlukSure || 450) : 1;
    gunler.set(k.tarih, Math.min(1, (gunler.get(k.tarih) ?? 0) + oran));
  }
  return Math.round([...gunler.values()].reduce((a, b) => a + b, 0) * 100) / 100;
}

export interface IzinBakiyesi {
  kidem: number;
  hakedilen: number;
  kullanilan: number;
  duzeltme: number;
  kalan: number;
  /** Çalışmaya devam edenin bir sonraki hak ediş tarihi ve günü */
  sonrakiTarih: string | null;
  sonrakiGun: number;
}

/** İşe giriş tarihi yoksa hesaplanamaz (null). Hak ediş, her iş yılı dolduğunda ve işten çıkışa kadar işler. */
export function izinBakiyesi(
  p: { iseGiris: string | null; istenCikis: string | null; dogum: string | null; duzeltme: number },
  kullanilan: number,
  bugun: string,
): IzinBakiyesi | null {
  if (!p.iseGiris || !/^\d{4}-\d{2}-\d{2}/.test(p.iseGiris)) return null;
  const yil = (n: number) => `${Number(p.iseGiris!.slice(0, 4)) + n}${p.iseGiris!.slice(4, 10)}`;
  const ayrildi = !!p.istenCikis && p.istenCikis <= bugun;
  const sinir = ayrildi ? p.istenCikis! : bugun;
  let kidem = 0;
  let hakedilen = 0;
  while (yil(kidem + 1) <= sinir) {
    kidem++;
    hakedilen += yillikIzinHakki(kidem, yasi(p.dogum, yil(kidem)));
  }
  return {
    kidem,
    hakedilen,
    kullanilan,
    duzeltme: p.duzeltme,
    kalan: Math.round((hakedilen - kullanilan + p.duzeltme) * 100) / 100,
    sonrakiTarih: ayrildi ? null : yil(kidem + 1),
    sonrakiGun: ayrildi ? 0 : yillikIzinHakki(kidem + 1, yasi(p.dogum, yil(kidem + 1))),
  };
}
