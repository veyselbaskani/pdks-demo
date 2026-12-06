/**
 * Mali müşavirin gönderdiği maaş bordrosu (Excel) → bankaya yatan net maaşlar.
 *
 * Dosya tek tip değildir; başlık satırı ve sütunlar adlarından bulunur:
 *   - "Adı Soyadı" (zorunlu), "TCKN" / "TC Kimlik No", "Kart No" (programın şablonunda), "N.Ödenen" / "Net Ödenen" / "Bankaya Yatan"
 *   - Ay: üst satırlardaki "EYLÜL / 2026" yazısından ya da sayfa adından ("2026-EYLÜL AYI MAAŞ BORDROSU")
 * Bordrodaki ara satırlar ("Normal Gün (30G): …", "Net Kazanç: …") ve "Toplamlar" satırı atlanır.
 *
 * Veritabanı içe aktarmaz; satırları personelle eşleştirme kuralları da buradadır (testler: bankaBordrosu.test.ts).
 */
import { tlOku } from "./para";

export type Hucre = string | number | null | undefined;

export interface BankaSatiri {
  /** Excel satır numarası (1'den) — uyarılarda gösterilir */
  satirNo: number;
  ad: string;
  tckn: string | null;
  kart: string | null;
  /** Bankaya yatan net tutar (kuruş) */
  net: number;
}

export interface BankaDosyasi {
  /** "2026-09" (bulunamazsa null; kullanıcı seçer) */
  ay: string | null;
  satirlar: BankaSatiri[];
  /** Okunamayan satırlar vb. */
  uyarilar: string[];
}

const AYLAR = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];

/** Karşılaştırma için: Türkçe büyük harf, noktalama yerine boşluk, tek boşluk */
export function normal(s: Hucre): string {
  return String(s ?? "")
    .toLocaleUpperCase("tr-TR")
    .replace(/[^A-ZÇĞİÖŞÜ0-9]+/g, " ")
    .trim();
}

/** Metindeki "EYLÜL / 2026", "2026-EYLÜL", "09/2026" gibi ay yazısını "2026-09" yapar */
export function ayBul(metin: Hucre): string | null {
  const t = String(metin ?? "").toLocaleUpperCase("tr-TR");
  const adlar = AYLAR.join("|");
  let m = new RegExp(`(${adlar})\\s*[/\\-.]?\\s*(20\\d{2})`).exec(t);
  if (m) return `${m[2]}-${String(AYLAR.indexOf(m[1]) + 1).padStart(2, "0")}`;
  m = new RegExp(`(20\\d{2})\\s*[/\\-.]?\\s*(${adlar})`).exec(t);
  if (m) return `${m[1]}-${String(AYLAR.indexOf(m[2]) + 1).padStart(2, "0")}`;
  m = /\b(0?[1-9]|1[0-2])\s*[/.\-]\s*(20\d{2})\b/.exec(t);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  return null;
}

const AD_BASLIK = ["ADI SOYADI", "AD SOYAD", "ADI SOYAD", "AD SOYADI", "PERSONEL", "PERSONEL ADI"];
const TC_BASLIK = ["TCKN", "TC KİMLİK NO", "T C KİMLİK NO", "TC NO", "TC", "KİMLİK NO"];
const KART_BASLIK = ["KART NO", "KART"];
const NET_BASLIK = ["N ÖDENEN", "NET ÖDENEN", "BANKAYA YATAN", "BANKA", "NET ÖDENECEK", "NET MAAŞ", "NET"];

function sutunBul(satir: Hucre[], adlar: string[]): number {
  const n = satir.map(normal);
  for (const a of adlar) {
    const i = n.indexOf(a);
    if (i >= 0) return i;
  }
  return -1;
}

function tutar(h: Hucre): number | null {
  if (typeof h === "number") return Number.isFinite(h) ? Math.round(h * 100) : null;
  if (typeof h !== "string" || !/^\s*-?[\d.,\s]+(TL|₺)?\s*$/i.test(h)) return null;
  try {
    return tlOku(h);
  } catch {
    return null;
  }
}

function tcknYaz(h: Hucre): string | null {
  const t = String(h ?? "").replace(/\D/g, "");
  return t.length === 11 ? t : null;
}

/** Hücre ızgarasını (satırlar × sütunlar, 0'dan) okur */
export function bankaDosyasiOku(izgara: Hucre[][], sayfaAdi = ""): BankaDosyasi {
  const uyarilar: string[] = [];
  const basSatir = izgara.findIndex((s) => sutunBul(s, AD_BASLIK) >= 0 && sutunBul(s, NET_BASLIK) >= 0);
  if (basSatir < 0)
    throw new Error('Dosyada "Adı Soyadı" ve "N.Ödenen" (veya "Net Ödenen") başlıklı sütunlar bulunamadı. Şablonu indirip ona göre doldurun.');
  const b = izgara[basSatir];
  const cAd = sutunBul(b, AD_BASLIK);
  const cTc = sutunBul(b, TC_BASLIK);
  const cKart = sutunBul(b, KART_BASLIK);
  const cNet = sutunBul(b, NET_BASLIK);

  let ay: string | null = null;
  for (const s of izgara.slice(0, basSatir)) {
    for (const h of s) {
      ay ??= ayBul(h);
    }
  }
  ay ??= ayBul(sayfaAdi);

  const satirlar: BankaSatiri[] = [];
  for (let i = basSatir + 1; i < izgara.length; i++) {
    const s = izgara[i] ?? [];
    const ad = String(s[cAd] ?? "").trim().replace(/\s+/g, " ");
    if (!ad || /^TOPLAM/i.test(normal(ad))) continue;
    // Bordronun ara bilgi satırları: ad hücresinde ":" ve sütunlar aynı metinle dolu
    if (ad.includes(":")) continue;
    const net = tutar(s[cNet]);
    if (net === null) {
      if (s[cNet] != null && s[cNet] !== "") uyarilar.push(`${i + 1}. satır (${ad}): tutar okunamadı, atlandı.`);
      continue;
    }
    if (net < 0) {
      uyarilar.push(`${i + 1}. satır (${ad}): tutar eksi, atlandı.`);
      continue;
    }
    satirlar.push({
      satirNo: i + 1,
      ad,
      tckn: cTc >= 0 ? tcknYaz(s[cTc]) : null,
      kart: cKart >= 0 && s[cKart] != null && String(s[cKart]).trim() ? String(s[cKart]).replace(/\D/g, "") || null : null,
      net,
    });
  }
  if (!satirlar.length) throw new Error("Dosyada tutarı okunabilen personel satırı bulunamadı.");
  return { ay, satirlar, uyarilar };
}

// ---------------------------------------------------------------------------
// Personelle eşleştirme

export interface EslesmePersoneli {
  id: number;
  kart: string;
  ad: string;
  soyad: string;
  tckn: string | null;
  aktif: boolean;
}

export type EslesmeNedeni = "hatirlanan" | "tckn" | "kart" | "ad" | "oneri";

export interface Eslesme {
  personelId: number | null;
  neden: EslesmeNedeni | null;
}

/** Bu satırın eşleşme anahtarı: TCKN varsa o, yoksa resmî adı */
export function eslesmeAnahtari(s: Pick<BankaSatiri, "tckn" | "ad">): string {
  return s.tckn ? `tc:${s.tckn}` : `ad:${normal(s.ad)}`;
}

/**
 * Sıra: daha önce seçilmiş eşleşme → TCKN → kart no → ad soyad birebir → öneri (adı tek bir personelle tutan).
 * Bir personel yalnızca bir satıra verilir. "oneri" kesin değildir; ekranda kontrol edilmesi istenir.
 */
export function eslestir(satirlar: BankaSatiri[], personeller: EslesmePersoneli[], hatirlanan: Map<string, number>): Eslesme[] {
  const kullanilan = new Set<number>();
  const sonuc: Eslesme[] = satirlar.map(() => ({ personelId: null, neden: null }));
  const ver = (i: number, id: number | undefined, neden: EslesmeNedeni) => {
    if (id === undefined || kullanilan.has(id) || sonuc[i].personelId !== null) return;
    sonuc[i] = { personelId: id, neden };
    kullanilan.add(id);
  };
  const tekse = (l: EslesmePersoneli[]) => {
    const serbest = l.filter((p) => !kullanilan.has(p.id));
    if (serbest.length === 1) return serbest[0].id;
    const aktif = serbest.filter((p) => p.aktif);
    return aktif.length === 1 ? aktif[0].id : undefined;
  };
  const varMi = new Set(personeller.map((p) => p.id));
  satirlar.forEach((s, i) => {
    const h = hatirlanan.get(eslesmeAnahtari(s));
    if (h !== undefined && varMi.has(h)) ver(i, h, "hatirlanan");
  });
  satirlar.forEach((s, i) => s.tckn && ver(i, tekse(personeller.filter((p) => p.tckn === s.tckn)), "tckn"));
  satirlar.forEach((s, i) => s.kart && ver(i, tekse(personeller.filter((p) => Number(p.kart) === Number(s.kart))), "kart"));
  satirlar.forEach((s, i) => ver(i, tekse(personeller.filter((p) => normal(`${p.ad} ${p.soyad}`) === normal(s.ad))), "ad"));
  satirlar.forEach((s, i) => {
    const ilk = normal(s.ad).split(" ")[0];
    if (ilk.length < 3) return;
    ver(i, tekse(personeller.filter((p) => normal(p.ad).split(" ")[0] === ilk)), "oneri");
  });
  return sonuc;
}
