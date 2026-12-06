import "server-only";
import { redirect } from "next/navigation";
import { hataMesaji } from "./hataMesaji";
import { tlOku } from "./veri/islemler";

export function metin(fd: FormData, ad: string): string | null {
  const v = fd.get(ad);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

export function zorunlu(fd: FormData, ad: string, etiket: string): string {
  const v = metin(fd, ad);
  if (!v) throw new Error(`${etiket} boş bırakılamaz.`);
  return v;
}

export function sayi(fd: FormData, ad: string): number | null {
  const v = metin(fd, ad);
  if (v === null) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function kurus(fd: FormData, ad: string): number {
  return tlOku(metin(fd, ad));
}

export function onay(fd: FormData, ad: string): boolean {
  return fd.get(ad) === "on" || fd.get(ad) === "1";
}

/** "HH:MM" (24:00 sonrası "31:00" gibi) → dakika; boşsa null */
export function saatGirdisi(fd: FormData, ad: string): number | null {
  const v = metin(fd, ad);
  if (!v) return null;
  const m = /^(\d{1,3})[:.](\d{2})$/.exec(v);
  if (!m) {
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n)) throw new Error(`Geçersiz saat: ${v}`);
    return Math.round(n * 60);
  }
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Aynı adla gönderilen çoklu değerler (seçili personeller gibi) */
export function sayilar(fd: FormData, ad: string): number[] {
  return fd.getAll(ad).map(Number).filter((x) => Number.isFinite(x) && x > 0);
}

/** İşlem sonucunu sayfaya mesajla döndürür */
export function sonucaGit(yol: string, mesaj: { mesaj?: string; hata?: string }): never {
  const [p, q = ""] = yol.split("?");
  const u = new URLSearchParams(q);
  u.delete("mesaj");
  u.delete("hata");
  if (mesaj.mesaj) u.set("mesaj", mesaj.mesaj);
  if (mesaj.hata) u.set("hata", mesaj.hata);
  redirect(`${p}?${u.toString()}`);
}

/** Sunucu işlemini çalıştırır; hatayı kullanıcıya mesaj olarak döndürür */
export async function islem(yol: string, f: () => Promise<string | void> | string | void): Promise<never> {
  let mesaj: string | void;
  try {
    mesaj = await f();
  } catch (e) {
    // redirect() de bir hata fırlatır; onu yeniden fırlat
    if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
    sonucaGit(yol, { hata: hataMesaji(e) });
  }
  sonucaGit(yol, { mesaj: mesaj || "Kaydedildi." });
}

export type AramaParametreleri = Promise<Record<string, string | string[] | undefined>>;

export function param(sp: Record<string, string | string[] | undefined>, ad: string): string | undefined {
  const v = sp[ad];
  return Array.isArray(v) ? v[0] : v || undefined;
}

/** Mesaj parametreleri dışındaki arama parametreleriyle dönüş adresi */
export function donusAdresi(yol: string, sp: AramaParametreleri extends Promise<infer T> ? T : never): string {
  const q = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && !["mesaj", "hata"].includes(e[0])));
  return q.size ? `${yol}?${q}` : yol;
}
