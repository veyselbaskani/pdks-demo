import "server-only";
import { filtreOku } from "@/components/Filtre";
import { ayAdi, ayinGunleri, buAy, bugun, gunEkle, tarihYaz } from "@/lib/pdks/zaman";
import { girisCikisFiltrele, girisCikislar } from "@/lib/veri/girisCikis";
import { kartGoster } from "@/lib/veri/personel";
import { donemGetir, donemler } from "@/lib/veri/tanimlar";
import { bordroRaporu, bordroSecenekleriOku, eksikGunlerRaporu, mesaiRaporu } from "./bordro";
import {
  calismaSuresiRaporu,
  ekKazancKesintiRaporu,
  izinBakiyesiRaporu,
  izinliPersonelRaporu,
  personelGenelBordroRaporu,
  personelListesiRaporu,
  personelSayisiRaporu,
  type Sp,
} from "./genel";
import { logoTransferRaporu } from "./logo";
import { puantajRaporu, puantajSecenekleri } from "./puantajSonuclari";
import type { Rapor } from "./tur";

const p1 = (sp: Sp, k: string) => {
  const v = sp[k];
  return (Array.isArray(v) ? v[0] : v) || undefined;
};

/**
 * Bordro, Pusula, Eksik Günler ve bunların Excel'i için dönem: seçili dönem varsa tarihler dönemden gelir;
 * dönem yok ama tarih verildiyse o aralık; hiçbiri yoksa son biten dönem (bordro ay bitince hazırlanır).
 */
export function bordroDonemi(sp: Sp) {
  const dl = donemler();
  const kod = Number(p1(sp, "donem"));
  const tarihVar = p1(sp, "bas") !== undefined || p1(sp, "son") !== undefined;
  const donem = kod ? donemGetir(kod) : tarihVar ? undefined : (dl.find((d) => d.bitis < bugun()) ?? dl[0]);
  const ay = buAy();
  const bas = donem?.baslangic ?? p1(sp, "bas") ?? `${ay}-01`;
  const son = donem?.bitis ?? p1(sp, "son") ?? ayinGunleri(ay).at(-1)!;
  // Kendiliğinden verilen başlık ("Genel Maaş Bordrosu - EKİM 2026") dönemle birlikte değişir; elle yazılan başlık korunur
  const otomatik = `Genel Maaş Bordrosu - ${ayAdi(bas.slice(0, 7)).toLocaleUpperCase("tr-TR")}`;
  const yazilan = p1(sp, "baslik");
  return { donem, bas, son, baslik: yazilan && !yazilan.startsWith("Genel Maaş Bordrosu - ") ? yazilan : otomatik };
}

export function girisCikisRaporu(sp: Sp): Rapor {
  const f = filtreOku(sp);
  const bas = p1(sp, "bas") ?? gunEkle(bugun(), -6);
  const son = p1(sp, "son") ?? bugun();
  const l = girisCikisFiltrele(girisCikislar(bas, son, { ...f, calisma: f.calisma ?? "hepsi", ara: p1(sp, "ad") }), sp);
  const s = (z: string | null) => (z ? z.slice(11, 16) : "");
  return {
    baslik: "Giriş ve Çıkışlar",
    altBaslik: `${tarihYaz(bas)} - ${tarihYaz(son)}`,
    sutunlar: ["Kart No", "Adı", "Soyadı", "Giriş Tarihi", "Giriş Saati", "Giriş", "Çıkış Tarihi", "Çıkış Saati", "Çıkış", "Grubu", "Bölümü"].map((ad) => ({ ad })),
    satirlar: l.map((c) => [kartGoster(c.personel.kart_no), c.personel.ad, c.personel.soyad, tarihYaz(c.giris), s(c.giris), c.girisTur, tarihYaz(c.cikis), s(c.cikis), c.cikisTur, c.personel.grup_ad, c.personel.bolum_ad]),
  };
}

/** Excel'e aktarılabilen raporlar: ad → sorgu parametrelerinden rapor */
export const RAPORLAR: Record<string, (sp: Sp) => Rapor> = {
  puantaj: (sp) => {
    const f = filtreOku(sp);
    return puantajRaporu(puantajSecenekleri(sp, { ...f, calisma: f.calisma ?? "hepsi" }));
  },
  bordro: (sp) => {
    const f = filtreOku(sp);
    const d = bordroDonemi(sp);
    return bordroRaporu(bordroSecenekleriOku(sp, d.bas, d.son, d.baslik, { ...f, calisma: f.calisma ?? "hepsi" }));
  },
  "eksik-gunler": (sp) => {
    const f = filtreOku(sp);
    const d = bordroDonemi(sp);
    return eksikGunlerRaporu(d.bas, d.son, { ...f, calisma: f.calisma ?? "hepsi" });
  },
  mesai: (sp) => {
    const f = filtreOku(sp);
    const d = bordroDonemi(sp);
    return mesaiRaporu(d.bas, d.son, { ...f, calisma: f.calisma ?? "hepsi" }, p1(sp, "dokum") === "gun");
  },
  "giris-cikis": girisCikisRaporu,
  "personel-listesi": personelListesiRaporu,
  "ek-kazanc-kesinti": ekKazancKesintiRaporu,
  "izinli-personel": izinliPersonelRaporu,
  "izin-bakiyesi": izinBakiyesiRaporu,
  "personel-sayisi": personelSayisiRaporu,
  "calisma-suresi": calismaSuresiRaporu,
  "personel-genel-bordro": personelGenelBordroRaporu,
  logo: logoTransferRaporu,
};
