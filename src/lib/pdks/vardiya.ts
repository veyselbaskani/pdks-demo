import {
  MEVZUAT,
  SAAT,
  type GeceIstisnaSektor,
  gerekliAraDinlenmesi,
} from "./mevzuat";

/** 1 = Pazartesi … 7 = Pazar */
export type Gun = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const GUN_ADLARI: Record<Gun, string> = {
  1: "Pazartesi",
  2: "Salı",
  3: "Çarşamba",
  4: "Perşembe",
  5: "Cuma",
  6: "Cumartesi",
  7: "Pazar",
};

export const GUN_KISA: Record<Gun, string> = {
  1: "Pzt",
  2: "Sal",
  3: "Çar",
  4: "Per",
  5: "Cum",
  6: "Cmt",
  7: "Paz",
};

/** Bir günün çalışma aralığı. Bitiş başlangıçtan küçük/eşitse ertesi güne sarkar. */
export interface VardiyaGunu {
  gun: Gun;
  /** "HH:MM" */
  baslangic: string;
  /** "HH:MM" */
  bitis: string;
  /** Ara dinlenmesi (dakika) */
  mola: number;
  /** Gelmek zorunlu değil (ör. mesaili cumartesi): gelinmezse devamsız sayılmaz */
  istegeBagli?: boolean;
}

export interface Vardiya {
  kod: string;
  ad: string;
  aciklama?: string;
  gunler: VardiyaGunu[];
  /** Sözleşmedeki haftalık süre (dakika). Verilmezse 45 saat. */
  haftalikSozlesme?: number;
  /** m.69/3 istisnası için sektör ve işçinin yazılı onayı */
  sektor?: GeceIstisnaSektor;
  geceYaziliOnay?: boolean;
}

/** Postalar halinde çalışma: postalar sırayla döner. */
export interface PostaSistemi {
  kod: string;
  ad: string;
  aciklama?: string;
  postalar: Vardiya[];
  /** m.69: gece/gündüz postaları en fazla 2 haftada bir değişir */
  rotasyonHafta: 1 | 2;
}

export type Seviye = "ihlal" | "uyari" | "bilgi";

export interface Bulgu {
  seviye: Seviye;
  /** Kanun maddesi, ör. "m.63" */
  madde: string;
  mesaj: string;
  gun?: Gun;
}

// ---------------------------------------------------------------------------
// Süre hesapları

export function saatDakika(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) throw new Error(`Geçersiz saat: ${hhmm}`);
  const s = Number(m[1]);
  const d = Number(m[2]);
  if (s > 24 || d > 59 || (s === 24 && d > 0)) throw new Error(`Geçersiz saat: ${hhmm}`);
  return s * SAAT + d;
}

export function dakikaSaat(dk: number): string {
  const n = ((dk % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}

/** Dakikayı "7,5 sa" gibi okunur hale getirir */
export function saatYaz(dk: number): string {
  const s = dk / SAAT;
  return `${Number.isInteger(s) ? s : s.toFixed(2).replace(/0$/, "").replace(".", ",")} sa`;
}

/** Günün başından itibaren [başlangıç, bitiş) dakika aralığı */
export function aralik(g: VardiyaGunu): [number, number] {
  const b = saatDakika(g.baslangic);
  let s = saatDakika(g.bitis);
  if (s <= b) s += 24 * SAAT;
  return [b, s];
}

export function brutSure(g: VardiyaGunu): number {
  const [b, s] = aralik(g);
  return s - b;
}

export function netSure(g: VardiyaGunu): number {
  return brutSure(g) - g.mola;
}

function kesisim(a: [number, number], b: [number, number]): number {
  return Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
}

/** Aralığın m.69 gece dönemine (20:00–06:00) düşen kısmı, dakika */
export function geceSuresi(g: VardiyaGunu): number {
  const a = aralik(g);
  const gB = MEVZUAT.geceBaslangic;
  const gS = MEVZUAT.geceBitis + 24 * SAAT;
  // Önceki gecenin sonu, bu gece, sonraki gece
  return (
    kesisim(a, [gB - 24 * SAAT, gS - 24 * SAAT]) +
    kesisim(a, [gB, gS]) +
    kesisim(a, [gB + 24 * SAAT, gS + 24 * SAAT])
  );
}

/**
 * Çalışmanın yarıdan fazlası gece dönemine düşüyorsa gece postası sayılır
 * ve tüm süresi m.69'daki 7,5 saat sınırına tabidir (Yargıtay uygulaması).
 */
export function geceVardiyasiMi(g: VardiyaGunu): boolean {
  return geceSuresi(g) * 2 > brutSure(g);
}

export function haftalikNet(v: Vardiya): number {
  return v.gunler.reduce((t, g) => t + netSure(g), 0);
}

/** Haftalık çalışma aralıkları, haftanın başından (Pzt 00:00) itibaren mutlak dakika */
function haftalikAraliklar(v: Vardiya): [number, number][] {
  return v.gunler
    .map((g): [number, number] => {
      const [b, s] = aralik(g);
      const o = (g.gun - 1) * 24 * SAAT;
      return [o + b, o + s];
    })
    .sort((x, y) => x[0] - y[0]);
}

/** Ardışık iki çalışma arasındaki en uzun kesintisiz dinlenme (hafta döngüsel) */
export function enUzunDinlenme(v: Vardiya): number {
  const a = haftalikAraliklar(v);
  if (a.length === 0) return 7 * 24 * SAAT;
  const HAFTA = 7 * 24 * SAAT;
  let enUzun = 0;
  for (let i = 0; i < a.length; i++) {
    const sonraki = i + 1 < a.length ? a[i + 1][0] : a[0][0] + HAFTA;
    enUzun = Math.max(enUzun, sonraki - a[i][1]);
  }
  return enUzun;
}

/** Ardışık iki çalışma arasındaki en kısa dinlenme (hafta döngüsel) */
export function enKisaDinlenme(v: Vardiya): number {
  const a = haftalikAraliklar(v);
  if (a.length < 2) return 7 * 24 * SAAT - (a[0] ? a[0][1] - a[0][0] : 0);
  const HAFTA = 7 * 24 * SAAT;
  let enKisa = Infinity;
  for (let i = 0; i < a.length; i++) {
    const sonraki = i + 1 < a.length ? a[i + 1][0] : a[0][0] + HAFTA;
    enKisa = Math.min(enKisa, sonraki - a[i][1]);
  }
  return enKisa;
}

// ---------------------------------------------------------------------------
// Mevzuata uygunluk

export function vardiyaDogrula(v: Vardiya): Bulgu[] {
  const bulgular: Bulgu[] = [];
  const gunSet = new Set<Gun>();

  for (const g of v.gunler) {
    if (gunSet.has(g.gun)) {
      bulgular.push({ seviye: "ihlal", madde: "-", gun: g.gun, mesaj: "Aynı gün iki kez tanımlanmış." });
    }
    gunSet.add(g.gun);

    const net = netSure(g);
    const ad = GUN_ADLARI[g.gun];

    if (net > MEVZUAT.gunlukAzami) {
      bulgular.push({
        seviye: "ihlal",
        madde: "m.63",
        gun: g.gun,
        mesaj: `${ad}: günlük net çalışma ${saatYaz(net)}, en fazla 11 saat olabilir.`,
      });
    }

    const gerekli = gerekliAraDinlenmesi(net);
    if (g.mola < gerekli) {
      bulgular.push({
        seviye: "ihlal",
        madde: "m.68",
        gun: g.gun,
        mesaj: `${ad}: ${saatYaz(net)} çalışmada en az ${gerekli} dk ara dinlenmesi gerekir, ${g.mola} dk tanımlı.`,
      });
    }

    if (geceVardiyasiMi(g) && net > MEVZUAT.geceAzami) {
      const istisna = v.sektor !== undefined;
      bulgular.push({
        seviye: istisna && v.geceYaziliOnay ? "uyari" : "ihlal",
        madde: "m.69",
        gun: g.gun,
        mesaj: istisna
          ? v.geceYaziliOnay
            ? `${ad}: gece çalışması ${saatYaz(net)}. Sektör istisnası ve işçinin yazılı onayı ile mümkün; onay belgesi saklanmalı.`
            : `${ad}: gece çalışması ${saatYaz(net)}. Sektör istisnası var ama işçinin yazılı onayı işaretlenmemiş.`
          : `${ad}: gece çalışması ${saatYaz(net)}, en fazla 7,5 saat olabilir.`,
      });
    }
  }

  if (gunSet.size === 7 || enUzunDinlenme(v) < MEVZUAT.haftaTatili) {
    bulgular.push({
      seviye: "ihlal",
      madde: "m.46",
      mesaj: `7 günlük dönemde kesintisiz 24 saat hafta tatili yok (en uzun dinlenme ${saatYaz(enUzunDinlenme(v))}).`,
    });
  }

  const kisa = enKisaDinlenme(v);
  if (v.gunler.length > 1 && kisa < MEVZUAT.postaDegisimDinlenmesi) {
    bulgular.push({
      seviye: "uyari",
      madde: "m.69",
      mesaj: `İki çalışma arasında ${saatYaz(kisa)} dinlenme var; en az 11 saat önerilir.`,
    });
  }

  const haftalik = haftalikNet(v);
  const sozlesme = v.haftalikSozlesme ?? MEVZUAT.haftalikAzami;

  if (haftalik > MEVZUAT.haftalikAzami) {
    const fazla = haftalik - MEVZUAT.haftalikAzami;
    const yillik = fazla * 52;
    bulgular.push({
      seviye: yillik > MEVZUAT.yillikFazlaCalismaAzami ? "ihlal" : "uyari",
      madde: "m.41",
      mesaj:
        `Haftalık ${saatYaz(haftalik)}: her hafta ${saatYaz(fazla)} fazla çalışma (%50 zamlı). ` +
        (yillik > MEVZUAT.yillikFazlaCalismaAzami
          ? `Yıl boyu uygulanırsa ${saatYaz(yillik)} eder, yasal sınır 270 saat.`
          : `Yıllık 270 saat sınırı ve işçinin yazılı onayı gerekir. Denkleştirme yapılıyorsa 2 aylık ortalama 45 saati geçmemeli.`),
    });
  } else if (haftalik > sozlesme) {
    bulgular.push({
      seviye: "bilgi",
      madde: "m.41",
      mesaj: `Sözleşme süresi ${saatYaz(sozlesme)}; aşan ${saatYaz(haftalik - sozlesme)} fazla sürelerle çalışmadır (%25 zamlı).`,
    });
  }

  return bulgular;
}

/** Posta sistemi: her posta ayrı ayrı + posta geçişleri */
export function postaSistemiDogrula(s: PostaSistemi): Bulgu[] {
  const bulgular: Bulgu[] = [];
  for (const p of s.postalar) {
    for (const b of vardiyaDogrula(p)) bulgular.push({ ...b, mesaj: `[${p.ad}] ${b.mesaj}` });
  }

  const HAFTA = 7 * 24 * SAAT;
  const n = s.postalar.length;
  for (let i = 0; i < n; i++) {
    const once = s.postalar[i];
    const sonra = s.postalar[(i + 1) % n];
    const a = haftalikAraliklar(once);
    const b = haftalikAraliklar(sonra);
    if (!a.length || !b.length) continue;
    // Önceki postanın son haftasının son çalışması → sonraki postanın ilk haftasının ilk çalışması
    const dinlenme = b[0][0] + HAFTA - a[a.length - 1][1];
    if (dinlenme < MEVZUAT.postaDegisimDinlenmesi) {
      bulgular.push({
        seviye: "ihlal",
        madde: "m.69",
        mesaj: `${once.ad} → ${sonra.ad} geçişinde ${saatYaz(dinlenme)} dinlenme var; en az 11 saat kesintisiz olmalı.`,
      });
    }
    const onceGece = once.gunler.some(geceVardiyasiMi);
    const sonraGece = sonra.gunler.some(geceVardiyasiMi);
    if (onceGece && sonraGece) {
      bulgular.push({
        seviye: "uyari",
        madde: "m.69",
        mesaj: `${once.ad} ardından yine gece postası (${sonra.ad}) geliyor; gece çalışan işçi sonraki dönemde gündüz postasına alınmalı.`,
      });
    }
  }
  return bulgular;
}

export function uygunMu(bulgular: Bulgu[]): boolean {
  return !bulgular.some((b) => b.seviye === "ihlal");
}
