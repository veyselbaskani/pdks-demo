/** Tarih/saat yardımcıları. Saatler yerel (Türkiye, yaz saati yok) kabul edilir ve UTC gibi hesaplanır. */

export function tarihDakika(tarih: string): number {
  const [y, a, g] = tarih.split("-").map(Number);
  return Date.UTC(y, a - 1, g) / 60000;
}

/** "YYYY-MM-DD HH:MM[:SS]" → epoch dakikası */
export function zamanDakika(zaman: string): number {
  const [t, s = "00:00"] = zaman.split(/[ T]/);
  const [sa, dk] = s.split(":").map(Number);
  return tarihDakika(t) + sa * 60 + dk;
}

export function dakikaTarih(dk: number): string {
  return new Date(dk * 60000).toISOString().slice(0, 10);
}

export function dakikaZaman(dk: number): string {
  const d = new Date(dk * 60000).toISOString();
  return `${d.slice(0, 10)} ${d.slice(11, 16)}`;
}

export function dakikaSaatDakika(dk: number): string {
  return new Date(dk * 60000).toISOString().slice(11, 16);
}

export function gunEkle(tarih: string, n: number): string {
  return dakikaTarih(tarihDakika(tarih) + n * 1440);
}

/** 1 = Pazartesi … 7 = Pazar */
export function haftaGunu(tarih: string): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const g = new Date(tarihDakika(tarih) * 60000).getUTCDay();
  return (g === 0 ? 7 : g) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

export function ayinGunleri(ay: string): string[] {
  const [y, a] = ay.split("-").map(Number);
  const n = new Date(Date.UTC(y, a, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${ay}-${String(i + 1).padStart(2, "0")}`);
}

export function bugun(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function buAy(): string {
  return bugun().slice(0, 7);
}

export function ayEkle(ay: string, n: number): string {
  const [y, a] = ay.split("-").map(Number);
  const d = new Date(Date.UTC(y, a - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export function ayAdi(ay: string): string {
  const [y, a] = ay.split("-").map(Number);
  return `${AYLAR[a - 1]} ${y}`;
}

const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/** "2026-10-01" → "Per" (DigiAccess listelerinde tarihin yanına yazılan gün) */
export function gunKisaAdi(tarih: string | null | undefined): string {
  return tarih ? GUN_KISA[haftaGunu(tarih.slice(0, 10)) - 1] : "";
}

/** Cumartesi veya Pazar */
export function haftaSonuMu(tarih: string | null | undefined): boolean {
  return !!tarih && haftaGunu(tarih.slice(0, 10)) >= 6;
}

export function tarihYaz(tarih: string | null | undefined): string {
  if (!tarih) return "";
  const [y, a, g] = tarih.slice(0, 10).split("-");
  return `${g}.${a}.${y}`;
}

/** Dakikayı "8:30" biçiminde yazar */
export function sureYaz(dk: number): string {
  if (!dk) return "–";
  const isaret = dk < 0 ? "-" : "";
  const m = Math.abs(Math.round(dk));
  return `${isaret}${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}
