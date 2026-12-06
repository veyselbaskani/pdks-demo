import "server-only";
import { saatDk } from "@/lib/pdks/hesap";
import { tarihYaz } from "@/lib/pdks/zaman";
import { girisCikislar } from "@/lib/veri/girisCikis";
import { avanslar, izinler, tlYaz, yillikIzinBakiyeleri } from "@/lib/veri/islemler";
import { adSoyad, kartGoster, type PersonelSatiri } from "@/lib/veri/personel";
import { donemBordrosu, puantajSonuclari } from "@/lib/veri/puantaj";
import { bordroAlanlari } from "@/lib/veri/tanimlar";
import type { Hucre, Rapor } from "./tur";

const GUN = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const gunAdi = (t: string) => GUN[(new Date(`${t}T12:00:00`).getDay() + 6) % 7];
const s0 = (d: number | null | undefined) => (d === null || d === undefined ? "" : saatDk(d));

/** Ayrıntılı Kişisel Bordro: günlük puantaj satırları ve dönem ücret özeti */
export function kisiselBordro(bas: string, son: string, idler?: number[]): { rapor: Rapor; ozet: { ad: string; deger: string }[] }[] {
  const alanlar = [...bordroAlanlari().values()];
  const sonuclar = new Map(puantajSonuclari(bas, son, { idler }).map((h) => [h.personel.id, h]));
  return donemBordrosu(bas, son, { idler, calisma: "hepsi" }).map((b) => {
    const gunler = sonuclar.get(b.personel.id)?.gunler ?? [];
    const top = b.toplam;
    const rapor: Rapor = {
      baslik: `${kartGoster(b.personel.kart_no)} ${adSoyad(b.personel)}`,
      altBaslik: `${b.personel.bolum_ad ?? ""} · ${tarihYaz(bas)} - ${tarihYaz(son)}`,
      sutunlar: [
        { ad: "Tarih" }, { ad: "Gün" }, { ad: "Giriş" }, { ad: "Çıkış" },
        ...alanlar.map((a) => ({ ad: a.kisaAd, sag: true })),
        { ad: "Geç", sag: true }, { ad: "Erken", sag: true }, { ad: "Eksik", sag: true }, { ad: "Durum" },
      ],
      satirlar: gunler.map((g) => [
        tarihYaz(g.tarih), gunAdi(g.tarih), s0(g.giris), s0(g.cikis),
        ...alanlar.map((a) => (g.alanlar[a.kod] ? saatDk(g.alanlar[a.kod]) : "")),
        g.gec ? saatDk(g.gec) : "", g.erken ? saatDk(g.erken) : "", g.eksik ? saatDk(g.eksik) : "", g.durum,
      ]),
      toplam: ["Toplam", "", "", "", ...alanlar.map((a) => saatDk(top.alanlar[a.kod] ?? 0)), saatDk(top.gec), saatDk(top.erken), saatDk(top.eksik), `${top.calisilanGun} gün`],
    };
    const u = b.ucret;
    const ozet = [
      { ad: "Maaşı", deger: tlYaz(b.personel.maas) },
      { ad: "Saat Ücreti", deger: tlYaz(u.saatUcreti) },
      { ad: "Normal Çalışma", deger: `${saatDk(u.normalSaat)} → ${tlYaz(u.normalUcret)}` },
      { ad: "Fazla Mesai", deger: `${saatDk(u.mesaiSaat)} → ${tlYaz(u.mesaiUcret)}` },
      ...(u.yol || u.yemek ? [{ ad: "Yol + Yemek", deger: tlYaz(u.yol + u.yemek) }] : []),
      ...(u.ekKazanc || u.ekKesinti ? [{ ad: "Ek Kazanç / Kesinti", deger: `${tlYaz(u.ekKazanc)} / -${tlYaz(u.ekKesinti)}` }] : []),
      { ad: "N.Ç. Hakediş / Ödenen / Kalan", deger: `${tlYaz(u.maasHakedis)} / ${tlYaz(u.maasOdenen)} / ${tlYaz(u.maasKalan)}` },
      { ad: "F.M. Ödenen / Kalan", deger: `${tlYaz(u.mesaiOdenen)} / ${tlYaz(u.mesaiKalan)}` },
      ...(u.devir ? [{ ad: "Devir", deger: tlYaz(u.devir) }] : []),
      { ad: "Ödenecek", deger: tlYaz(u.odenecek) },
    ];
    return { rapor, ozet };
  });
}

export function kisiselGirisCikis(p: PersonelSatiri, bas: string, son: string): Rapor {
  const l = girisCikislar(bas, son, { idler: [p.id], calisma: "hepsi" });
  const s = (z: string | null) => (z ? z.slice(11, 16) : "");
  return {
    baslik: "Kişisel Giriş Çıkış Raporu",
    altBaslik: `${kartGoster(p.kart_no)} ${adSoyad(p)} · ${tarihYaz(bas)} - ${tarihYaz(son)}`,
    sutunlar: [{ ad: "Tarih" }, { ad: "Gün" }, { ad: "Giriş Tarihi" }, { ad: "Giriş Saati" }, { ad: "" }, { ad: "Çıkış Tarihi" }, { ad: "Çıkış Saati" }, { ad: "" }],
    satirlar: l.map((c) => [tarihYaz(c.tarih), gunAdi(c.tarih), tarihYaz(c.giris), s(c.giris), c.girisTur, tarihYaz(c.cikis), s(c.cikis), c.cikisTur]),
    dipnot: "E: elle girilmiş kayıt",
  };
}

export function kisiselIzinKarti(p: PersonelSatiri, bas?: string, son?: string): Rapor {
  const l = izinler({ personelId: p.id, bas, son }).reverse();
  const top = l.reduce((a, i) => a + i.sure, 0);
  const b = yillikIzinBakiyeleri([p]).get(p.id);
  return {
    baslik: "Kişisel İzin Kartı",
    altBaslik: `${kartGoster(p.kart_no)} ${adSoyad(p)} · İşe giriş: ${tarihYaz(p.ise_giris)} · Kullandığı izin: ${p.kullandigi_izin ?? 0} gün${b ? ` · Yıllık izin kalan: ${String(b.kalan).replace(".", ",")} gün` : ""}`,
    sutunlar: [{ ad: "Tarih" }, { ad: "Gün" }, { ad: "Baş." }, { ad: "Bit." }, { ad: "Süre", sag: true }, { ad: "Tipi" }, { ad: "Mazeret" }, { ad: "Bordro Alanı" }],
    satirlar: l.map((i) => [tarihYaz(i.tarih), gunAdi(i.tarih), s0(i.bas), s0(i.bit), saatDk(i.sure), `${i.saatlik ? "Saatlik" : "Tam gün"}, ${i.ucretli ? "Ücretli" : "Ücretsiz"}`, i.mazeret, i.alan_ad ?? ""]),
    toplam: [`${l.length} gün`, "", "", "", saatDk(top), "", "", ""],
  };
}

export function kisiselEkKazanc(p: PersonelSatiri, bas?: string, son?: string): Rapor {
  const l = avanslar({ personelId: p.id, bas, son }).reverse();
  let kz = 0;
  let ks = 0;
  const satirlar: Hucre[][] = l.map((a) => {
    const eksi = a.isaret === "-";
    if (eksi) ks += a.tutar;
    else kz += a.tutar;
    return [tarihYaz(a.islem_tarihi), tarihYaz(a.verilis_tarihi), a.tur_ad ?? "", eksi ? "" : tlYaz(a.tutar), eksi ? tlYaz(a.tutar) : "", a.aciklama];
  });
  return {
    baslik: "Kişisel Ek Kazanç ve Kesinti Kartı",
    altBaslik: `${kartGoster(p.kart_no)} ${adSoyad(p)}`,
    sutunlar: [{ ad: "İşlem Tar." }, { ad: "Veriliş Tar." }, { ad: "Türü" }, { ad: "Kazanç", sag: true }, { ad: "Kesinti", sag: true }, { ad: "Açıklama" }],
    satirlar,
    toplam: ["Toplam", "", "", tlYaz(kz), tlYaz(ks), `Net: ${tlYaz(kz - ks)}`],
  };
}
