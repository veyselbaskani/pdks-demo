import type { Kategori } from "@/lib/pdks/kategori";

export type Hucre = string | number | null;

export interface Sutun {
  ad: string;
  sag?: boolean;
  /** Uzun metin: hücre tek satıra zorlanmaz, baskıda sayfayı taşırmaz */
  kaydir?: boolean;
  /** Bütün satırlarda boş ya da sıfırsa baskıda gizlenir; ekran ve Excel değişmez */
  bossaBaskidaGizle?: boolean;
  /** Ücret kategorisi: sütun başlığı ve hücreler kategorinin rengini alır (%50 kehribar, %100 kırmızı …) */
  kategori?: Kategori;
  /** Boş imza sütunu: baskıda imza atılacak genişlik ve satır yüksekliği verilir */
  imza?: boolean;
  /** Öne çıkan sütun (ör. Toplam Net Tutar): kalın yazılır */
  vurgu?: boolean;
}

/** Ekranda gösterilen, yazdırılan ve Excel'e aktarılan rapor */
export interface Rapor {
  baslik: string;
  altBaslik?: string;
  sutunlar: Sutun[];
  satirlar: Hucre[][];
  toplam?: Hucre[];
  /** Satırların gruplandığı sütun (ara başlık) */
  grupSutunu?: number;
  dipnot?: string;
  /** Baskının altındaki imza yerleri (ör. Hazırlayan, Onaylayan) */
  imza?: string[];
  /** Baskıda taşarsa tek sayfaya sığması için sınırlı küçültülür */
  tekSayfa?: boolean;
}
