/**
 * Açık demo sürümü. Uygulama kurgusal örnek veriyle açılır; hesabı ya da sunucuyu etkileyen işlemler kapalıdır.
 * PDKS_DEMO=0 verilirse demo davranışları devre dışı kalır (boş veritabanıyla normal kurulum).
 */
export const DEMO = process.env.PDKS_DEMO !== "0";
export const DEMO_KULLANICI = "demo";
export const DEMO_SIFRE = "demo2026";

/** Demo sürümünde kapalı işlemler: kullanıcıya gösterilen hata ile reddedilir */
export function demodaKapali(ne: string): void {
  if (DEMO) throw new Error(`Demo sürümünde ${ne} kapalıdır.`);
}
