import "server-only";
import { filtreOku } from "@/components/Filtre";
import { saatDk } from "@/lib/pdks/hesap";
import { ayinGunleri, buAy, bugun, tarihYaz } from "@/lib/pdks/zaman";
import { avanslar, izinler, tlYaz, yillikIzinBakiyeleri } from "@/lib/veri/islemler";
import { adSoyad, kartGoster, personelListesi, type PersonelAlani, type PersonelSatiri } from "@/lib/veri/personel";
import { donemBordrosu } from "@/lib/veri/puantaj";
import { calismaGruplari, donemler, firmalar, tanimlar } from "@/lib/veri/tanimlar";
import type { Hucre, Rapor } from "./tur";

export type Sp = Record<string, string | string[] | undefined>;
const p1 = (sp: Sp, k: string) => {
  const v = sp[k];
  return (Array.isArray(v) ? v[0] : v) || undefined;
};
const hepsi = (sp: Sp, k: string) => {
  const v = sp[k];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
};

export function tarihAraligi(sp: Sp) {
  const g = ayinGunleri(buAy());
  return { bas: p1(sp, "bas") ?? g[0], son: p1(sp, "son") ?? g.at(-1)! };
}

// ---------------------------------------------------------------------------
// Personel Listesi (TPERLISTF)

/** Rapora eklenebilecek sütunlar (DigiAccess personel listesi ızgarası) */
export const LISTE_SUTUNLARI: Record<string, { ad: string; deger: (p: PersonelSatiri) => Hucre; sag?: boolean }> = {
  sicil_no: { ad: "Sicil No", deger: (p) => p.sicil_no },
  ise_giris: { ad: "İşe Gir. Tar.", deger: (p) => tarihYaz(p.ise_giris) },
  isten_cikis: { ad: "İşten Çıkış Tarihi", deger: (p) => tarihYaz(p.isten_cikis) },
  maas: { ad: "Maaşı", deger: (p) => tlYaz(p.maas), sag: true },
  saat_ucreti: { ad: "Saat Ücreti", deger: (p) => tlYaz(p.saat_ucreti), sag: true },
  mesai_saat_ucreti: { ad: "Mes. Saat Ücrt.", deger: (p) => tlYaz(p.mesai_saat_ucreti), sag: true },
  eski_maas: { ad: "Eski Maaşı", deger: (p) => tlYaz(Number(p.eski_maas ?? 0)), sag: true },
  yol_ucreti: { ad: "Gün. Yol Ücreti", deger: (p) => tlYaz(p.yol_ucreti), sag: true },
  yemek_ucreti: { ad: "Gün. Yemek Ücr.", deger: (p) => tlYaz(p.yemek_ucreti), sag: true },
  grup_ad: { ad: "Grubu", deger: (p) => p.grup_ad },
  bolum_ad: { ad: "Bölümü", deger: (p) => p.bolum_ad },
  servis_ad: { ad: "Servisi", deger: (p) => p.servis_ad },
  gorev_ad: { ad: "Görevi", deger: (p) => p.gorev_ad },
  durum_ad: { ad: "Durumu", deger: (p) => p.durum_ad },
  firma_ad: { ad: "Firma", deger: (p) => p.firma_ad },
  ...Object.fromEntries(
    (
      [
        ["dogum_yeri", "Doğum Yeri"], ["dogum_tarihi", "Doğum Tarihi"], ["nufus_il", "İli"], ["nufus_ilce", "İlçesi"], ["cinsiyet", "Cinsiyeti"],
        ["cilt_no", "Cilt No"], ["kutuk_sira_no", "Kütük Sıra No"], ["sayfa_no", "Sayfa No"], ["nc_verilis_tarihi", "Nüf. Cüz. Ver. Tar."],
        ["nc_verilis_nedeni", "Nüf Cüz. Ver. Ned."], ["kayit_no", "Kayıt No"], ["nc_verildigi_yer", "Verildiği Yer"], ["baba_adi", "Baba Adı"],
        ["ana_adi", "Ana Adı"], ["medeni_hal", "Medeni Hali"], ["askerlik", "Askerlik Durumu"], ["kan_grubu", "Kan Grubu"], ["uyruk", "Uyruğu"],
        ["ehliyet_sinif", "Eh. Sın."], ["ehliyet_il_ilce", "Eh. Ver. Yer"], ["ehliyet_belge_no", "Ehliyet Belge No"], ["ehliyet_tarih", "Eh. Ver. Tar."],
        ["kullandigi_cihaz", "Kullandığı Cihaz"], ["ayakkabi_no", "Ayakkabı No"], ["elbise_no", "Elbise Bed. No"], ["kullandigi_izin", "Kullandığı İzin"],
        ["cocuk_sayisi", "Çoc. Sayısı"], ["egitim", "Eğitim Durumu"], ["yabanci_dil", "Yabancı Dil"], ["ev_tel", "Ev Telefonu"], ["uzmanlik", "Uzmanlık Alanı"],
        ["sgk_no", "SSK No"], ["tc_kimlik", "Ulusal Kimlik No"], ["banka_hesap", "Banka Hesap No"], ["vergi_no", "Vergi Kimlik No"],
        ["cikis_sebebi", "İşten Çıkış Sebebi"], ["cep_tel", "Cep Tel."], ["adres", "Adres"], ["es_durumu", "Eş Durumu"],
      ] as [PersonelAlani, string][]
    ).map(([a, ad]) => [a, { ad, deger: (p: PersonelSatiri) => (/tarih/.test(a) ? tarihYaz(p[a] as string | null) : p[a]) }]),
  ),
};

export const VARSAYILAN_LISTE_SUTUNLARI = ["sicil_no", "ise_giris", "bolum_ad", "gorev_ad", "cep_tel"];

export const GRUPLAMALAR = {
  "": "Hiçbiri",
  bolum_ad: "Bölüme Göre Grupla",
  grup_ad: "Gruba Göre Grupla",
  servis_ad: "Servise Göre Grupla",
  gorev_ad: "Göreve Göre Grupla",
  durum_ad: "Duruma Göre Grupla",
  firma_ad: "Firmaya Göre Grupla",
} as const;

/** Seçenekler sekmesindeki ek süzgeçler */
export const LISTE_SECENEKLERI = {
  cinsiyet: { ad: "Cinsiyeti", alan: "cinsiyet", degerler: ["Erkek", "Bayan"] },
  kan: { ad: "Kan Grubu", alan: "kan_grubu", degerler: ["0 Rh(+)", "0 Rh(-)", "A Rh(+)", "A Rh(-)", "B Rh(+)", "B Rh(-)", "AB Rh(+)", "AB Rh(-)"] },
  egitim: { ad: "Eğitim Durumu", alan: "egitim", degerler: ["İlkÖğretim", "Lise", "Önlisans", "Lisans", "Y. Lisans", "Okuyor", "Yok"] },
  askerlik: { ad: "Askerlik", alan: "askerlik", degerler: ["Yaptı", "Tecilli", "Muaf"] },
  medeni: { ad: "Medeni Hali", alan: "medeni_hal", degerler: ["Evli", "Bekar", "Dul"] },
  dil: { ad: "Yabancı Dil", alan: "yabanci_dil", degerler: ["İngilizce", "Almanca", "Fransızca", "Diğer", "Yok"] },
} as const;

function yas(dogum: string | null | undefined, gun = bugun()): number | null {
  if (!dogum) return null;
  let y = Number(gun.slice(0, 4)) - Number(dogum.slice(0, 4));
  if (gun.slice(5) < dogum.slice(5, 10)) y--;
  return y;
}

export function personelListesiRaporu(sp: Sp): Rapor {
  const f = filtreOku(sp);
  let l = personelListesi({ ...f, calisma: f.calisma ?? "aktif" });
  const tr = (s: unknown) => String(s ?? "").toLocaleLowerCase("tr");
  const ad = p1(sp, "pad");
  const soyad = p1(sp, "psoyad");
  const sicil = p1(sp, "sicil");
  const kart = p1(sp, "kart");
  if (ad) l = l.filter((p) => tr(p.ad).includes(tr(ad)));
  if (soyad) l = l.filter((p) => tr(p.soyad).includes(tr(soyad)));
  if (sicil) l = l.filter((p) => String(p.sicil_no ?? "") === sicil);
  if (kart) l = l.filter((p) => p.kart_no.endsWith(kart.padStart(5, "0")) || p.kart_no === kart);
  for (const [k, s] of Object.entries(LISTE_SECENEKLERI)) {
    const v = p1(sp, k);
    if (v) l = l.filter((p) => tr(p[s.alan as PersonelAlani]) === tr(v));
  }
  const y = Number(p1(sp, "yas"));
  if (y) l = l.filter((p) => yas(p.dogum_tarihi as string | null) === y);
  const eh = p1(sp, "ehliyet");
  if (eh === "var") l = l.filter((p) => !!p.ehliyet_sinif);
  if (eh === "yok") l = l.filter((p) => !p.ehliyet_sinif);
  const gir = p1(sp, "giris_ay");
  if (gir) l = l.filter((p) => p.ise_giris?.startsWith(gir));
  const cik = p1(sp, "cikis_ay");
  if (cik) l = l.filter((p) => p.isten_cikis?.startsWith(cik));

  const secilen = sp.ayarli === "1" ? hepsi(sp, "sutun").filter((s) => LISTE_SUTUNLARI[s]) : VARSAYILAN_LISTE_SUTUNLARI;
  const grupla = (p1(sp, "grupla") ?? "") as keyof typeof GRUPLAMALAR;
  if (grupla) l = [...l].sort((a, b) => String(a[grupla] ?? "").localeCompare(String(b[grupla] ?? ""), "tr"));
  const sutunlar = [{ ad: "Kart No" }, { ad: "Adı Soyadı" }, ...secilen.map((s) => ({ ad: LISTE_SUTUNLARI[s].ad, sag: LISTE_SUTUNLARI[s].sag }))];
  const satirlar = l.map((p) => [kartGoster(p.kart_no), adSoyad(p), ...secilen.map((s) => LISTE_SUTUNLARI[s].deger(p))]);
  if (grupla) {
    sutunlar.unshift({ ad: GRUPLAMALAR[grupla] });
    satirlar.forEach((s, i) => s.unshift(l[i][grupla] ?? "(Tanımsız)"));
  }
  return {
    baslik: p1(sp, "baslik") ?? "Personel Listesi",
    altBaslik: `${tarihYaz(bugun())} tarihli liste`,
    sutunlar,
    satirlar,
    grupSutunu: grupla ? 0 : undefined,
  };
}

// ---------------------------------------------------------------------------
// Ek Kazanç ve Kesinti Raporu (TAVANSRAF)

export function ekKazancKesintiRaporu(sp: Sp): Rapor {
  const { bas, son } = tarihAraligi(sp);
  const f = filtreOku(sp);
  const idler = personelListesi({ ...f, calisma: f.calisma ?? "hepsi" }).map((p) => p.id);
  const l = avanslar({ idler, bas, son, tur: Number(p1(sp, "tur")) || undefined }).reverse();
  let kazanc = 0;
  let kesinti = 0;
  const satirlar = l.map((a) => {
    const eksi = a.isaret === "-";
    if (eksi) kesinti += a.tutar;
    else kazanc += a.tutar;
    return [kartGoster(a.kart_no ?? ""), `${a.ad} ${a.soyad}`, a.bolum_ad ?? "", tarihYaz(a.islem_tarihi), tarihYaz(a.verilis_tarihi), a.tur_ad ?? "", eksi ? "" : tlYaz(a.tutar), eksi ? tlYaz(a.tutar) : "", a.aciklama ?? ""];
  });
  return {
    baslik: "Ek Kazanç ve Kesinti Raporu",
    altBaslik: `${tarihYaz(bas)} - ${tarihYaz(son)}`,
    sutunlar: [{ ad: "Kart No" }, { ad: "Adı Soyadı" }, { ad: "Bölümü" }, { ad: "İşlem Tar." }, { ad: "Veriliş Tar." }, { ad: "Türü" }, { ad: "Kazanç", sag: true }, { ad: "Kesinti", sag: true }, { ad: "Açıklama" }],
    satirlar,
    toplam: ["", "Toplam", "", "", "", "", tlYaz(kazanc), tlYaz(kesinti), `Net: ${tlYaz(kazanc - kesinti)}`],
  };
}

// ---------------------------------------------------------------------------
// İzinli Personel Raporu (TPERIZINF)

const gunYaz = (g: number) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(g);

export function izinBakiyesiRaporu(sp: Sp): Rapor {
  const f = filtreOku(sp);
  const liste = personelListesi({ ...f, calisma: f.calisma ?? "aktif" });
  const bakiye = yillikIzinBakiyeleri(liste);
  const hesaplanan = liste.map((p) => bakiye.get(p.id)).filter((b) => !!b);
  return {
    baslik: "Yıllık İzin Bakiyesi",
    altBaslik: `${tarihYaz(bugun())} itibarıyla`,
    sutunlar: [
      { ad: "Kart No" }, { ad: "Adı Soyadı" }, { ad: "Bölümü" }, { ad: "İşe Giriş" }, { ad: "Kıdem (yıl)", sag: true },
      { ad: "Hak Edilen", sag: true }, { ad: "Kullanılan", sag: true }, { ad: "Düzeltme", sag: true }, { ad: "Kalan", sag: true }, { ad: "Sonraki Hak Ediş" },
    ],
    satirlar: liste.map((p) => {
      const b = bakiye.get(p.id);
      const ortak = [kartGoster(p.kart_no), adSoyad(p), p.bolum_ad ?? "", tarihYaz(p.ise_giris)];
      if (!b) return [...ortak, "", "", "", "", "", "İşe giriş tarihi yok"];
      return [...ortak, b.kidem, b.hakedilen, gunYaz(b.kullanilan), b.duzeltme ? gunYaz(b.duzeltme) : "", gunYaz(b.kalan), b.sonrakiTarih ? `${tarihYaz(b.sonrakiTarih)} (${b.sonrakiGun} gün)` : "Ayrıldı"];
    }),
    toplam: ["Toplam", "", "", "", "", hesaplanan.reduce((a, b) => a + b.hakedilen, 0), gunYaz(hesaplanan.reduce((a, b) => a + b.kullanilan, 0)), "", gunYaz(hesaplanan.reduce((a, b) => a + b.kalan, 0)), ""],
    dipnot: "Kullanılan: \"Yıllık İzin\" mazeretli kayıtlar; planda tatil olan günler düşmez. Kayıtlı olmayan geçmiş izinler için personel kartındaki İzin Düzeltme alanını kullanın.",
  };
}

export function izinliPersonelRaporu(sp: Sp): Rapor {
  const { bas, son } = tarihAraligi(sp);
  const f = filtreOku(sp);
  const idler = personelListesi({ ...f, calisma: f.calisma ?? "hepsi" }).map((p) => p.id);
  let l = izinler({ idler, bas, son });
  const sure = p1(sp, "isure");
  const tur = p1(sp, "itur");
  const mazeret = p1(sp, "imazeret");
  if (sure === "tam") l = l.filter((i) => !i.saatlik);
  if (sure === "saatlik") l = l.filter((i) => !!i.saatlik);
  if (tur === "ucretli") l = l.filter((i) => !!i.ucretli);
  if (tur === "ucretsiz") l = l.filter((i) => !i.ucretli);
  if (mazeret) l = l.filter((i) => i.mazeret === mazeret);
  const gun = p1(sp, "tip") === "gun";
  l = [...l].sort((a, b) => (gun ? a.tarih.localeCompare(b.tarih) || (a.kart_no ?? "").localeCompare(b.kart_no ?? "") : (a.kart_no ?? "").localeCompare(b.kart_no ?? "") || a.tarih.localeCompare(b.tarih)));
  const toplam = l.reduce((a, i) => a + i.sure, 0);
  return {
    baslik: gun ? "Gün Bazında Detaylı İzin Raporu" : "Kişi Bazında Detaylı İzin Raporu",
    altBaslik: `${tarihYaz(bas)} - ${tarihYaz(son)}`,
    sutunlar: [{ ad: "Grup" }, gun ? { ad: "Kart No" } : { ad: "Tarih" }, gun ? { ad: "Adı Soyadı" } : { ad: "Gün" }, { ad: "Bölümü" }, { ad: "Baş. Saat" }, { ad: "Bit. Saat" }, { ad: "Süre", sag: true }, { ad: "Tipi" }, { ad: "Mazeret" }],
    satirlar: l.map((i) => [
      gun ? tarihYaz(i.tarih) : `${kartGoster(i.kart_no ?? "")} ${i.ad} ${i.soyad}`,
      gun ? kartGoster(i.kart_no ?? "") : tarihYaz(i.tarih),
      gun ? `${i.ad} ${i.soyad}` : ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"][(new Date(`${i.tarih}T12:00:00`).getDay() + 6) % 7],
      i.bolum_ad ?? "",
      i.bas !== null ? saatDk(i.bas) : "",
      i.bit !== null ? saatDk(i.bit) : "",
      saatDk(i.sure),
      `${i.saatlik ? "Saatlik" : "Tam gün"}, ${i.ucretli ? "Ücretli" : "Ücretsiz"}`,
      i.mazeret ?? "",
    ]),
    grupSutunu: 0,
    toplam: ["", "", `${l.length} gün`, "", "", "", saatDk(toplam), "", ""],
  };
}

// ---------------------------------------------------------------------------
// Çalışma Sistemine Göre Personel Sayısı (TPERSAYF)

export const SAYI_KRITERLERI = {
  bolum: "Bölümlere Göre Çalışan Personel Sayısı",
  grup: "Gruplara Göre Çalışan Personel Sayısı",
  gorev: "Görevlere Göre Çalışan Personel Sayısı",
  servis: "Servislere Göre Personel Sayısı",
  durum: "Duruma Göre Çalışan Personel Sayısı",
  firma: "Firmalara Göre Çalışan Personel Sayısı",
} as const;

export function personelSayisiRaporu(sp: Sp): Rapor {
  const kriter = (p1(sp, "kriter") ?? "bolum") as keyof typeof SAYI_KRITERLERI;
  const calisma = (p1(sp, "calisma") ?? "aktif") as "aktif" | "ayrilan" | "hepsi";
  const l = personelListesi({ calisma });
  const adlar: { kod: number; ad: string }[] =
    kriter === "grup" ? calismaGruplari() : kriter === "firma" ? firmalar() : tanimlar(kriter);
  const say = new Map<number | null, { e: number; k: number; n: number }>();
  for (const p of l) {
    const k = (p[kriter] as number | null) ?? null;
    const s = say.get(k) ?? { e: 0, k: 0, n: 0 };
    s.n++;
    if (String(p.cinsiyet ?? "").toLocaleLowerCase("tr").startsWith("e")) s.e++;
    else if (p.cinsiyet) s.k++;
    say.set(k, s);
  }
  const satirlar: Hucre[][] = adlar.map((a) => {
    const s = say.get(a.kod) ?? { e: 0, k: 0, n: 0 };
    return [a.kod, a.ad, s.e, s.k, s.n];
  });
  const tanimsiz = say.get(null);
  if (tanimsiz) satirlar.push(["", "(Tanımsız)", tanimsiz.e, tanimsiz.k, tanimsiz.n]);
  return {
    baslik: SAYI_KRITERLERI[kriter],
    altBaslik: { aktif: "Aktif çalışan personeller", ayrilan: "İşten ayrılan personeller", hepsi: "Tüm personeller" }[calisma],
    sutunlar: [{ ad: "Kod" }, { ad: "Adı" }, { ad: "Erkek", sag: true }, { ad: "Bayan", sag: true }, { ad: "Toplam", sag: true }],
    satirlar,
    toplam: ["", "Toplam", l.filter((p) => String(p.cinsiyet ?? "").toLocaleLowerCase("tr").startsWith("e")).length, l.filter((p) => p.cinsiyet && !String(p.cinsiyet).toLocaleLowerCase("tr").startsWith("e")).length, l.length],
  };
}

// ---------------------------------------------------------------------------
// Personel Çalışma Süresi (TPERKIDEMF)

export function kidem(bas: string, son: string): { yil: number; ay: number; gun: number; toplamGun: number } {
  const [y1, a1, g1] = bas.split("-").map(Number);
  const [y2, a2, g2] = son.split("-").map(Number);
  let yil = y2 - y1;
  let ay = a2 - a1;
  let gun = g2 - g1;
  if (gun < 0) {
    ay--;
    gun += new Date(Date.UTC(y2, a2 - 1, 0)).getUTCDate();
  }
  if (ay < 0) {
    yil--;
    ay += 12;
  }
  return { yil, ay, gun, toplamGun: Math.round((Date.parse(son) - Date.parse(bas)) / 86400000) };
}

export function calismaSuresiRaporu(sp: Sp): Rapor {
  const t = p1(sp, "tarih") ?? bugun();
  const f = filtreOku(sp);
  const l = personelListesi({ ...f, calisma: f.calisma ?? "aktif" });
  const satirlar = l.map((p) => {
    const bit = p.isten_cikis && p.isten_cikis < t ? p.isten_cikis : t;
    const k = p.ise_giris && p.ise_giris <= bit ? kidem(p.ise_giris, bit) : null;
    return [kartGoster(p.kart_no), adSoyad(p), p.bolum_ad ?? "", tarihYaz(p.ise_giris), tarihYaz(p.isten_cikis), k?.yil ?? "", k?.ay ?? "", k?.gun ?? "", k?.toplamGun ?? ""];
  });
  return {
    baslik: "Personel Çalışma Süresi",
    altBaslik: `Hesaplama tarihi: ${tarihYaz(t)}`,
    sutunlar: [{ ad: "Kart No" }, { ad: "Adı Soyadı" }, { ad: "Bölümü" }, { ad: "İşe Giriş" }, { ad: "İşten Çıkış" }, { ad: "Yıl", sag: true }, { ad: "Ay", sag: true }, { ad: "Gün", sag: true }, { ad: "Toplam Gün", sag: true }],
    satirlar,
  };
}

// ---------------------------------------------------------------------------
// Personel Genel Bordrosu (TFRMPERGENBORD): kişi bazında dönem dönem hakediş

export function personelGenelBordroRaporu(sp: Sp): Rapor {
  const f = filtreOku(sp);
  const secili = p1(sp, "kapsam") === "secili";
  const { bas, son } = tarihAraligi(sp);
  const dl = donemler(secili ? bas : undefined, secili ? son : undefined)
    .filter((d) => d.baslangic <= bugun())
    .sort((a, b) => a.baslangic.localeCompare(b.baslangic));
  const tekil = [...new Map(dl.map((d) => [`${d.baslangic}|${d.bitis}`, d])).values()];
  const satirlar: Hucre[][] = [];
  const top = { nc: 0, fm: 0, od: 0, kalan: 0 };
  for (const d of tekil) {
    for (const b of donemBordrosu(d.baslangic, d.bitis, { kartBas: f.kartBas, kartBit: f.kartBit, calisma: "hepsi" })) {
      const odenen = b.ucret.maasOdenen + b.ucret.mesaiOdenen;
      const kalan = b.ucret.maasKalan + b.ucret.mesaiKalan;
      top.nc += b.ucret.maasHakedis;
      top.fm += b.ucret.mesaiUcret;
      top.od += odenen;
      top.kalan += kalan;
      satirlar.push([
        `${kartGoster(b.personel.kart_no)} ${adSoyad(b.personel)}`,
        d.ad,
        `${tarihYaz(d.baslangic)} - ${tarihYaz(d.bitis)}`,
        saatDk(b.ucret.normalSaat),
        saatDk(b.ucret.mesaiSaat),
        tlYaz(b.ucret.maasHakedis),
        tlYaz(b.ucret.mesaiUcret),
        tlYaz(odenen),
        tlYaz(kalan),
      ]);
    }
  }
  satirlar.sort((a, b) => String(a[0]).localeCompare(String(b[0]), "tr"));
  return {
    baslik: "Personel Genel Bordrosu",
    altBaslik: secili ? `${tarihYaz(bas)} - ${tarihYaz(son)}` : "Tüm dönemler",
    sutunlar: [{ ad: "Personel" }, { ad: "Dönem" }, { ad: "Tarihler" }, { ad: "Normal Saat", sag: true }, { ad: "Mesai Saat", sag: true }, { ad: "N. Çalışma", sag: true }, { ad: "Fazla Mesai", sag: true }, { ad: "Ödenen", sag: true }, { ad: "Kalan", sag: true }],
    satirlar,
    grupSutunu: 0,
    toplam: ["", "Toplam", "", "", "", tlYaz(top.nc), tlYaz(top.fm), tlYaz(top.od), tlYaz(top.kalan)],
  };
}
