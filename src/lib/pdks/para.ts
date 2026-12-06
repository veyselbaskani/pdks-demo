// Para biçimi: veritabanında kuruş (tam sayı), ekranda Türkçe "65.000,00"

export function tlYaz(kurus: number | null | undefined): string {
  return ((kurus ?? 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Türkçe yazılmış tutarı kuruşa çevirir: "65.000,00", "65000", "31.000" (otuz bir bin), "1.234.567", "216,67".
 * Virgül yoksa nokta binlik ayracıdır (3'erli gruplar); "31.5" gibi tek noktalı ve 3 hane olmayan yazım ondalık sayılır.
 * Boş → 0; okunamayan yazım hata verir (sessizce 0 kaydedilmez).
 */
export function tlOku(metin: string | null | undefined): number {
  if (!metin || !metin.trim()) return 0;
  let t = metin.trim().replace(/\s|₺|TL/gi, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = Number(t);
  if (!Number.isFinite(n) || t === "") throw new Error(`Tutar okunamadı: "${metin}". Örnek: 65.000,00`);
  return Math.round(n * 100);
}
