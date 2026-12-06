import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Next.js'e bağlı olmadığı için komut satırı betikleri de kullanır (scripts/yonetici-olustur.ts)

export function sifreOzeti(sifre: string): string {
  const tuz = randomBytes(16);
  const ozet = scryptSync(sifre, tuz, 64);
  return `scrypt$${tuz.toString("hex")}$${ozet.toString("hex")}`;
}

export function sifreDogrula(sifre: string, kayitli: string): boolean {
  const [tur, tuzHex, ozetHex] = kayitli.split("$");
  if (tur !== "scrypt" || !tuzHex || !ozetHex) return false;
  const beklenen = Buffer.from(ozetHex, "hex");
  const ozet = scryptSync(sifre, Buffer.from(tuzHex, "hex"), beklenen.length);
  return timingSafeEqual(ozet, beklenen);
}

export function sifreKuraliHatasi(sifre: string): string | null {
  if (sifre.length < 8) return "Şifre en az 8 karakter olmalı.";
  if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(sifre) || !/\d/.test(sifre)) return "Şifre harf ve rakam içermeli.";
  return null;
}
