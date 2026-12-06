import type { BordroAlani, GunSonucu } from "./hesap";

/** Ücret kategorisi: ekranda, gün çizgisinde ve baskıda aynı renk */
export type Kategori = "normal" | "m50" | "m100" | "tatil" | "izin";

export const KATEGORI_ADI: Record<Kategori, string> = {
  normal: "Normal çalışma",
  m50: "%50 mesai",
  m100: "%100 mesai",
  tatil: "Tatil",
  izin: "İzin",
};

/** Bordro alanının kategorisi: N → normal, M katsayı ≥ 100 → %100, M katsayı 0 → tatil, diğer M → %50 */
export function alanKategorisi(a: BordroAlani | undefined): Kategori {
  if (!a || a.tur !== "M") return "normal";
  if (a.katsayi >= 100) return "m100";
  if (a.katsayi <= 0) return "tatil";
  return "m50";
}

/** Gün durumu izin mi (Türkçe büyük İ harfi de eşleşir: "Yıllık İzin") */
export function izinMi(durum: string): boolean {
  return /izin|rapor|hasta|vizite|görevli/.test(durum.toLocaleLowerCase("tr-TR"));
}

/** Günün baskın görünümü (aylık şerit için) */
export type GunTuru = Kategori | "devamsiz" | "eksik" | "bos";

export function gunTuru(g: Pick<GunSonucu, "okumalar" | "durum" | "tatilTablo" | "alanlar" | "devamsizlik" | "eksikOkuma">, alanlar: Map<number, BordroAlani>): GunTuru {
  if (izinMi(g.durum) && !g.okumalar.length) return "izin";
  if (g.eksikOkuma) return "eksik";
  if (g.devamsizlik > 0) return "devamsiz";
  const mesai = Object.entries(g.alanlar)
    .map(([k, dk]) => ({ k: alanKategorisi(alanlar.get(+k)), dk }))
    .filter((x) => x.dk > 0 && x.k !== "normal");
  if (mesai.some((x) => x.k === "m100")) return "m100";
  if (g.okumalar.length && mesai.some((x) => x.k === "m50")) return "m50";
  if (!g.okumalar.length && g.tatilTablo) return "tatil";
  if (g.okumalar.length) return "normal";
  return "bos";
}
