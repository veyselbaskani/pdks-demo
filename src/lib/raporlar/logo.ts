import "server-only";
import { filtreOku } from "@/components/Filtre";
import { ayarOku } from "@/lib/db";
import { saatDk } from "@/lib/pdks/hesap";
import { tarihYaz } from "@/lib/pdks/zaman";
import { donemBordrosu } from "@/lib/veri/puantaj";
import { bordroAlanlari } from "@/lib/veri/tanimlar";
import { tarihAraligi, type Sp } from "./genel";
import type { Rapor } from "./tur";

export function logoEslesme(): Record<string, string> {
  try {
    return JSON.parse(ayarOku("logo_eslesme") ?? "{}");
  } catch {
    return {};
  }
}

/** Logo Windows bordro puantaj aktarım tablosu: her personel için eşleştirilen alanların saatleri */
export function logoTransferRaporu(sp: Sp): Rapor {
  const { bas, son } = tarihAraligi(sp);
  const f = filtreOku(sp);
  const e = logoEslesme();
  const ondalik = (ayarOku("logo_saat_bicimi") ?? "klasik") === "ondalik";
  const alanlar = [...bordroAlanlari().values()].filter((a) => e[a.kod]);
  const yaz = (dk: number) => (ondalik ? (Math.round((dk / 60) * 100) / 100).toLocaleString("tr-TR") : saatDk(dk));
  return {
    baslik: "Logo Bordro Transfer",
    altBaslik: `${tarihYaz(bas)} - ${tarihYaz(son)}`,
    sutunlar: [{ ad: "Sicil No" }, { ad: "Kart No" }, { ad: "TC Kimlik No" }, { ad: "Adı" }, { ad: "Soyadı" }, { ad: "Gün", sag: true }, ...alanlar.map((a) => ({ ad: e[a.kod], sag: true }))],
    satirlar: donemBordrosu(bas, son, { ...f, calisma: f.calisma ?? "hepsi" }).map((b) => [
      b.personel.sicil_no as string | null,
      b.personel.kart_no,
      b.personel.tc_kimlik as string | null,
      b.personel.ad,
      b.personel.soyad,
      b.toplam.calisilanGun,
      ...alanlar.map((a) => yaz(b.toplam.alanlar[a.kod] ?? 0)),
    ]),
  };
}
