"use server";

import { yetkiGerekli } from "@/lib/auth";
import { ayarYaz, kayitEkle } from "@/lib/db";
import { islem, metin, onay, saatGirdisi, sayi, zorunlu } from "@/lib/form";
import type { Dilim, Mola } from "@/lib/pdks/hesap";
import { mesaiPlaniAktar, planSil, tatilPlaniAktar, type HaftalikAtama, yilHazirla } from "@/lib/veri/plan";
import {
  bordroAlaniKaydet,
  bordroAlaniSil,
  calismaGrubuKaydet,
  calismaGrubuSil,
  donemKaydet,
  donemler,
  donemSil,
  firmaKaydet,
  firmaSil,
  kazancKesintiTuruKaydet,
  kazancKesintiTuruSil,
  ozelKartKaydet,
  ozelKartSil,
  puantajTablosuKaydet,
  puantajTablosuSil,
  TANIM_TURLERI,
  tanimKaydet,
  tanimlar,
  tanimSil,
  tatilTablolari,
  tatilTablosuKaydet,
  tatilTablosuSil,
  type AltGrup,
  type TanimTuru,
} from "@/lib/veri/tanimlar";
import { kartNoDuzelt } from "@/lib/pdks/hareketDosyasi";

/** Formdaki "islem" düğmesine göre: kaydet / sil / tumunu_sil */
const eylem = (fd: FormData) => metin(fd, "islem") ?? "kaydet";

export async function tanimIslem(fd: FormData) {
  const k = await yetkiGerekli("csistemi");
  const tur = zorunlu(fd, "tur", "Tür") as TanimTuru;
  await islem(`/tanimlar/calisma-sistemleri?sekme=${tur}`, () => {
    const kod = sayi(fd, "kod") ?? undefined;
    if (eylem(fd) === "tumunu_sil") {
      tanimSil(tur);
      return "Tüm kayıtlar silindi.";
    }
    if (eylem(fd) === "sil") {
      if (!kod) throw new Error("Silinecek kaydı seçin.");
      tanimSil(tur, kod);
      return "Silindi.";
    }
    const tekil = TANIM_TURLERI[tur].replace(/ler$|lar$/, "").toLocaleLowerCase("tr-TR");
    const ad = metin(fd, "ad");
    if (!ad) throw new Error(`${tekil.charAt(0).toLocaleUpperCase("tr-TR")}${tekil.slice(1)} adı alanını boş bırakamazsınız..!`);
    // DigiAccess: aynı adla ikinci tanım açılmaz
    if (tanimlar(tur).some((t) => t.kod !== kod && t.ad.toLocaleUpperCase("tr-TR") === ad.toLocaleUpperCase("tr-TR")))
      throw new Error(`Bu adla kayıtlı bir ${tekil} adı var. Lütfen ${tekil} adını değiştirin...!`);
    tanimKaydet(tur, ad, kod);
    kayitEkle("Tanım kaydedildi", `${tur}: ${metin(fd, "ad")}`, k.id);
    return "Kaydedildi.";
  });
}

export async function firmaIslem(fd: FormData) {
  await yetkiGerekli("csistemi");
  await islem("/tanimlar/calisma-sistemleri?sekme=firma", () => {
    const kod = sayi(fd, "kod") ?? undefined;
    if (eylem(fd) === "tumunu_sil") return (firmaSil(), "Tüm firmalar silindi.");
    if (eylem(fd) === "sil") return (firmaSil(kod), "Silindi.");
    firmaKaydet(
      {
        ad: zorunlu(fd, "ad", "Firma adı"),
        adres: metin(fd, "adres"),
        tel1: metin(fd, "tel1"),
        tel2: metin(fd, "tel2"),
        fax: metin(fd, "fax"),
        il: metin(fd, "il"),
        ilce: metin(fd, "ilce"),
        ssk_no: metin(fd, "ssk_no"),
        varsayilan: onay(fd, "varsayilan") ? 1 : 0,
      },
      kod,
    );
    return "Firma bilgileri kaydedildi.";
  });
}

export async function bordroAlaniIslem(fd: FormData) {
  await yetkiGerekli("bordro");
  await islem("/tanimlar/calisma-sistemleri?sekme=bordro", () => {
    const kod = sayi(fd, "kod") ?? undefined;
    if (eylem(fd) === "sil") {
      if (!kod) throw new Error("Silinecek alanı seçin.");
      bordroAlaniSil(kod);
      return "Bordro alanı silindi.";
    }
    const tur = (metin(fd, "tur") ?? "N") as "N" | "M" | "B";
    bordroAlaniKaydet(
      {
        ad: zorunlu(fd, "ad", "Bordro alan adı"),
        kisa_ad: zorunlu(fd, "kisa_ad", "Kısa adı"),
        tur,
        katsayi: sayi(fd, "katsayi") ?? 0,
        calisma_alani: sayi(fd, "calisma_alani") ?? (tur === "M" ? 2 : 1),
      },
      kod,
    );
    return "Bordro alanı kaydedildi.";
  });
}

export async function kazancKesintiIslem(fd: FormData) {
  await yetkiGerekli("ekkk");
  await islem("/tanimlar/kazanc-kesinti", () => {
    const kod = sayi(fd, "kod") ?? undefined;
    if (eylem(fd) === "tumunu_sil") return (kazancKesintiTuruSil(), "Tüm türler silindi.");
    if (eylem(fd) === "sil") return (kazancKesintiTuruSil(kod), "Silindi.");
    kazancKesintiTuruKaydet(zorunlu(fd, "ad", "Kesinti türü"), onay(fd, "eksi") ? "-" : "+", kod);
    return "Kaydedildi.";
  });
}

export async function grupIslem(fd: FormData) {
  await yetkiGerekli("grup");
  await islem(`/tanimlar/gruplar${sayi(fd, "kod") ? `?kod=${sayi(fd, "kod")}` : ""}`, () => {
    const kod = sayi(fd, "kod") ?? undefined;
    if (eylem(fd) === "tumunu_sil") return (calismaGrubuSil(), "Tüm gruplar silindi.");
    if (eylem(fd) === "sil") return (calismaGrubuSil(kod), "Grup silindi.");
    const alt: AltGrup[] = [];
    for (let i = 1; i <= 5; i++) {
      const ad = metin(fd, `alt_ad_${i}`);
      const giris = saatGirdisi(fd, `alt_giris_${i}`);
      const cikis = saatGirdisi(fd, `alt_cikis_${i}`);
      const gunDonum = saatGirdisi(fd, `alt_donum_${i}`);
      if (ad || giris !== null || cikis !== null) alt.push({ ad: ad ?? `Alt grup ${i}`, giris, cikis, gunDonum });
    }
    calismaGrubuKaydet(
      {
        ad: zorunlu(fd, "ad", "Grup adı"),
        altGruplar: alt,
        gunlukSure: saatGirdisi(fd, "gunluk") ?? 0,
        donemSure: saatGirdisi(fd, "donem") ?? 0,
        terminalKod: metin(fd, "terminal"),
      },
      kod,
    );
    return "Grup bilgileri kaydedildi.";
  });
}

export async function donemIslem(fd: FormData) {
  await yetkiGerekli("grup");
  await islem("/tanimlar/donemler", () => {
    const kod = sayi(fd, "kod") ?? undefined;
    if (eylem(fd) === "tumunu_sil") return (donemSil(), "Tüm dönemler silindi.");
    if (eylem(fd) === "sil") return (donemSil(kod), "Dönem silindi.");
    const bas = zorunlu(fd, "baslangic", "Başlangıç tarihi");
    const son = zorunlu(fd, "bitis", "Bitiş tarihi");
    if (son < bas) throw new Error("Bitiş tarihi başlangıçtan önce olamaz.");
    const ad = zorunlu(fd, "ad", "Dönem adı");
    if (donemler().some((d) => d.kod !== kod && d.ad.toLocaleUpperCase("tr-TR") === ad.toLocaleUpperCase("tr-TR")))
      throw new Error("Girmiş olduğunuz dönem adıyla kayıtlı bir tanımlama var. Lütfen dönem adını değiştirin..!");
    donemKaydet(
      {
        ad,
        grup: sayi(fd, "grup"),
        baslangic: bas,
        bitis: son,
        eksik_sure: saatGirdisi(fd, "eksik_sure"),
        eksik_ssk: sayi(fd, "eksik_ssk"),
        eksik_alan: sayi(fd, "eksik_alan"),
        fazla_sure: saatGirdisi(fd, "fazla_sure"),
        fazla_ssk: sayi(fd, "fazla_ssk"),
        fazla_alan: sayi(fd, "fazla_alan"),
      },
      kod,
    );
    return "Dönem kaydedildi.";
  });
}

export async function tatilIslem(fd: FormData) {
  await yetkiGerekli("hesaplamat");
  await islem("/tanimlar/tatiller", () => {
    const kod = sayi(fd, "kod") ?? undefined;
    if (eylem(fd) === "tumunu_sil") return (tatilTablosuSil(), "Tüm tatil tanımları silindi.");
    if (eylem(fd) === "sil") return (tatilTablosuSil(kod), "Silindi.");
    const ad = zorunlu(fd, "ad", "Adı");
    if (tatilTablolari().some((t) => t.kod !== kod && t.ad.toLocaleUpperCase("tr-TR") === ad.toLocaleUpperCase("tr-TR")))
      throw new Error(`"${ad}" ismiyle kayıtlı bir tanımlama var. Lütfen tatil veya izin adını değiştirin...`);
    tatilTablosuKaydet(
      {
        ad,
        hakedilen: saatGirdisi(fd, "hakedilen") ?? 0,
        bordroAlani: sayi(fd, "bordro_alani"),
        sskGun: sayi(fd, "ssk_gun") ?? 0,
        hesapTuru: sayi(fd, "hesap_turu") ?? 2,
      },
      kod,
    );
    return "Tatil tanımı kaydedildi.";
  });
}

export async function calismaSaatiIslem(fd: FormData) {
  await yetkiGerekli("hesaplamat");
  const kod = sayi(fd, "kod") ?? undefined;
  await islem(`/tanimlar/calisma-saatleri${kod ? `?kod=${kod}` : ""}`, () => {
    if (eylem(fd) === "tumunu_sil") return (puantajTablosuSil(), "Tüm tablolar silindi.");
    if (eylem(fd) === "sil") return (puantajTablosuSil(kod), "Tablo silindi.");
    const dilimler: Dilim[] = [];
    for (let i = 1; i <= 6; i++) {
      const alan = sayi(fd, `d_alan_${i}`);
      const bas = saatGirdisi(fd, `d_bas_${i}`);
      const bit = saatGirdisi(fd, `d_bit_${i}`);
      if (!alan || bas === null || bit === null) continue;
      if (bit <= bas) throw new Error(`${i}. satırda bitiş saati başlamadan sonra olmalı (gece için 24:00 sonrası 31:00 gibi yazın).`);
      dilimler.push({ alan, bas, bit, min: saatGirdisi(fd, `d_min_${i}`) ?? 0, mak: saatGirdisi(fd, `d_mak_${i}`) ?? 0 });
    }
    const molalar: Mola[] = [];
    for (let i = 1; i <= 8; i++) {
      const bas = saatGirdisi(fd, `m_bas_${i}`);
      const bit = saatGirdisi(fd, `m_bit_${i}`);
      if (bas === null || bit === null) continue;
      molalar.push({ ad: metin(fd, `m_ad_${i}`) ?? "Mola", bas, bit });
    }
    const yuzde = (a: string) => sayi(fd, a) ?? 0;
    const yeni = puantajTablosuKaydet(
      {
        ad: zorunlu(fd, "ad", "Puantaj tablosu adı"),
        giris: saatGirdisi(fd, "giris"),
        gecGelmeTol: saatGirdisi(fd, "gec_gelme_tol"),
        erkenGelmeTol: saatGirdisi(fd, "erken_gelme_tol"),
        cikis: saatGirdisi(fd, "cikis"),
        erkenCikmaTol: saatGirdisi(fd, "erken_cikma_tol"),
        gecCikmaTol: saatGirdisi(fd, "gec_cikma_tol"),
        gunDonum: saatGirdisi(fd, "gun_donum"),
        gunBitis: saatGirdisi(fd, "gun_bitis"),
        calisilmasiGereken: saatGirdisi(fd, "calisilmasi_gereken") ?? 0,
        devamsizlikCeza: saatGirdisi(fd, "devamsizlik_ceza") ?? 0,
        gecCeza: yuzde("gec_ceza"),
        eksikCeza: yuzde("eksik_ceza"),
        erkenCeza: yuzde("erken_ceza"),
        dilimler,
        molalar,
      },
      kod,
    );
    return `Tablo kaydedildi (kod ${yeni}). Bu tabloyu kullanan günleri yeniden hesaplayın.`;
  });
}

export async function yillikPlanIslem(fd: FormData) {
  await yetkiGerekli("yplan");
  const grup = sayi(fd, "grup")!;
  const tur = metin(fd, "tur") === "tatil" ? "tatil" : "mesai";
  const yil = (metin(fd, "bas") ?? (fd.getAll("tarih")[0] as string | undefined) ?? "").slice(0, 4);
  await islem(`/tanimlar/yillik-plan?grup=${grup}&alt_grup=${sayi(fd, "alt_grup") ?? 1}&sekme=${tur}${yil ? `&yil=${yil}` : ""}`, () => {
    if (!grup) throw new Error("Grup seçin.");
    if (metin(fd, "sil")) {
      planSil(tur, grup, metin(fd, "sil") === "hepsi" ? undefined : fd.getAll("tarih").map(String));
      return "Plan silindi.";
    }
    const a: HaftalikAtama = {};
    for (const g of [1, 2, 3, 4, 5, 6, 7] as const) {
      const v = metin(fd, `g${g}`);
      if (v === null) continue;
      a[g] = v === "0" ? null : Number(v);
    }
    const bas = zorunlu(fd, "bas", "Başlangıç tarihi");
    const son = zorunlu(fd, "son", "Bitiş tarihi");
    const n = tur === "mesai" ? mesaiPlaniAktar(grup, sayi(fd, "alt_grup") ?? 1, bas, son, a) : tatilPlaniAktar(grup, bas, son, a);
    return `${n} güne plan aktarıldı. Bu tarihlerin puantajını yeniden hesaplayın.`;
  });
}

export async function cezaIslem(fd: FormData) {
  await yetkiGerekli("bordro");
  await islem("/tanimlar/ceza", () => {
    for (const k of ["ceza_alani_1", "ceza_alani_2", "ceza_alani_3", "devamsizlik_alani", "ceza_ekleme_alani"]) ayarYaz(k, metin(fd, k) ?? "");
    ayarYaz("ceza_alani", ""); // tek alanlı eski ayar artık Alan 1'de
    return "Ceza kesintileri kaydedildi.";
  });
}

export async function ozelKartIslem(fd: FormData) {
  await yetkiGerekli("csistemi");
  await islem("/tanimlar/ozel-kartlar", () => {
    const eski = metin(fd, "eski") ?? undefined;
    if (eylem(fd) === "tumunu_sil") return (ozelKartSil(), "Tüm özel kartlar silindi.");
    if (eylem(fd) === "sil") return (ozelKartSil(eski), "Kart silindi.");
    const tur = metin(fd, "tur") === "gecis" ? "gecis" : "izin";
    ozelKartKaydet(
      {
        kart_no: kartNoDuzelt(zorunlu(fd, "kart_no", "Kart no")),
        tur,
        bordro_alani: sayi(fd, "bordro_alani"),
        mazeret: metin(fd, "mazeret"),
        maks_sure: saatGirdisi(fd, "maks_sure"),
        ucretli: metin(fd, "ucretli") === "0" ? 0 : 1,
        tam_gun: metin(fd, "tam_gun") === "0" ? 0 : 1,
        oto_cikis: onay(fd, "oto_cikis") ? 1 : 0,
        bolum: sayi(fd, "bolum"),
        tolerans: saatGirdisi(fd, "tolerans"),
      },
      eski,
    );
    return "Kart kaydedildi.";
  });
}

/** DigiAccess "Dönem Oluşturma": seçilen yılın aylık dönemlerini ve yıllık planını açar */
export async function yilOlusturIslem(fd: FormData) {
  const k = await yetkiGerekli("grup");
  await islem("/tanimlar/donemler", () => {
    const yil = sayi(fd, "yil");
    if (!yil || yil < 2000 || yil > 2100) throw new Error("Geçerli bir yıl girin.");
    const s = yilHazirla(yil);
    kayitEkle("Dönem oluşturma", `${yil}: ${s.donem} dönem, ${s.mesaiGun} gün mesai, ${s.tatilGun} gün tatil planı`, k.id, "puantaj");
    if (!s.donem && !s.mesaiGun && !s.tatilGun) return `${yil} yılının dönemleri ve planı zaten tanımlı.`;
    return `${yil}: ${s.donem} dönem açıldı, ${s.mesaiGun} güne mesai ve ${s.tatilGun} güne tatil planı ${s.kaynakYil ?? "önceki yıl"} düzeninden aktarıldı.`;
  });
}
