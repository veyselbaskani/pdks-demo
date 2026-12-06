"use server";

import { redirect } from "next/navigation";
import { yetkiGerekli } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { islem, kurus, metin, onay, sayi, sayilar, zorunlu } from "@/lib/form";
import { ciftDuzelt, elleEkle, okumaSil, topluGirisCikis, topluGunEkle, tumOkumalariSil } from "@/lib/veri/hareket";
import { avansEkle, avansGuncelle, avansSil, izinEkle, izinGuncelle, izinSil, odemeKaydet } from "@/lib/veri/islemler";
import { kartGoster, PERSONEL_ALANLARI, personelGetir, personelListesi, personelKaydet, personelSil, resimKaydet, tanimsizKartlariEkle, type PersonelAlani } from "@/lib/veri/personel";
import { personelPlaniAktar, personelPlanSil, type HaftalikAtama } from "@/lib/veri/plan";
import { calismaGruplari } from "@/lib/veri/tanimlar";

const PARA = new Set<PersonelAlani>(["maas", "eski_maas", "saat_ucreti", "mesai_saat_ucreti", "yol_ucreti", "yemek_ucreti"]);
const SAYI = new Set<PersonelAlani>(["grup", "alt_grup", "bolum", "servis", "durum", "gorev", "firma", "kullandigi_izin", "izin_duzeltme", "cocuk_sayisi"]);

export async function personelKaydetIslem(fd: FormData) {
  const k = await yetkiGerekli("perbilgi");
  const id = sayi(fd, "id") ?? undefined;
  const seri = onay(fd, "seri");
  let yeniId = id;
  await islem(`/personel/duzenle?${id ? `id=${id}` : "yeni=1"}`, async () => {
    const v: Record<string, string | number | null> = {};
    for (const a of PERSONEL_ALANLARI) {
      if (!fd.has(a)) continue;
      v[a] = PARA.has(a) ? kurus(fd, a) : SAYI.has(a) ? sayi(fd, a) : metin(fd, a);
    }
    // Veritabanında boş bırakılamayan alanlar
    if ("soyad" in v) v.soyad ??= "";
    if ("alt_grup" in v) v.alt_grup ??= 1;
    if ("izin_duzeltme" in v) v.izin_duzeltme ??= 0;
    v.kart_no = zorunlu(fd, "kart_no", "Kart numarası");
    v.ad = zorunlu(fd, "ad", "Adı");
    if (!v.grup) throw new Error("Grubu alanını boş bırakamazsınız. Lütfen personelin grubunu seçiniz.");
    if (!v.bolum) throw new Error("Bölümü alanını boş bırakamazsınız. Lütfen personelin bölümünü seçiniz.");
    // DigiAccess kartta saat ücretini maaş ÷ grubun dönemlik süresi olarak saklar (65.000 / 300 sa = 216,67)
    if (Number(v.maas) > 0 && !v.saat_ucreti && "saat_ucreti" in v) {
      const donemSure = calismaGruplari().find((g) => g.kod === v.grup)?.donemSure;
      if (donemSure) v.saat_ucreti = Math.round((Number(v.maas) * 60) / donemSure);
    }
    yeniId = personelKaydet(v as { kart_no: string; ad: string }, id);
    const resim = fd.get("resim");
    if (resim instanceof File && resim.size > 0) {
      if (resim.size > 2_000_000) throw new Error("Resim en fazla 2 MB olabilir.");
      resimKaydet(yeniId, Buffer.from(await resim.arrayBuffer()));
    }
    if (onay(fd, "resim_sil")) resimKaydet(yeniId, null);
    kayitEkle(id ? "Kart bilgisi değiştirildi" : "Yeni kart açıldı", `Kart No: ${v.kart_no} ${v.ad} ${v.soyad ?? ""}`, k.id, "personel");
    if (!id && seri) redirect(`/personel/duzenle?yeni=1&mesaj=${encodeURIComponent(`${v.kart_no} kaydedildi. Sıradaki personeli girin.`)}`);
    redirect(`/personel?id=${yeniId}&mesaj=${encodeURIComponent("Personel bilgileri kaydedildi.")}`);
  });
}

export async function personelSilIslem(fd: FormData) {
  const k = await yetkiGerekli("perbilgi");
  const id = sayi(fd, "id")!;
  const p = personelGetir(id);
  await islem(`/personel?id=${id}`, () => {
    personelSil(id);
    kayitEkle("Personel kartı silindi", p ? `Kart No: ${p.kart_no} ${p.ad} ${p.soyad}` : String(id), k.id, "personel");
    redirect(`/personel?mesaj=${encodeURIComponent("Personel ve bütün kayıtları silindi.")}`);
  });
}

/** Ana Pencere → tanımsız kartlar: geçici adla personel açar (adlar sonra düzeltilir; DigiAccess'e ek) */
export async function tanimsizKartlariEkleIslem(fd: FormData) {
  const k = await yetkiGerekli("perbilgi");
  await islem("/", () => {
    const kartlar = fd.getAll("kart").map(String).filter((x) => /^\d{1,6}$/.test(x));
    if (!kartlar.length) throw new Error("Eklenecek kart yok.");
    const l = tanimsizKartlariEkle(kartlar);
    if (!l.length) throw new Error("Bu kartlar zaten tanımlı.");
    for (const x of l) kayitEkle("Yeni kart açıldı", `Kart No: ${x.kart_no} (tanımsız karttan, geçici ad)`, k.id, "personel");
    return `${l.length} kart personel olarak eklendi (${l.map((x) => `KART ${kartGoster(x.kart_no)}`).join(", ")}). Ad, soyad, maaş ve diğer bilgileri Personel Bilgileri'nden düzeltin.`;
  });
}

// --- Giriş ve çıkışları sekmesi

export async function gcKaydetIslem(fd: FormData) {
  const k = await yetkiGerekli("gircik");
  const donus = metin(fd, "donus") ?? "/personel";
  await islem(donus, () => {
    const kart = zorunlu(fd, "kart", "Kart");
    const tarihG = metin(fd, "gtarih");
    const saatG = metin(fd, "gsaat");
    const tarihC = metin(fd, "ctarih") ?? tarihG;
    const saatC = metin(fd, "csaat");
    const yeniG = tarihG && saatG ? `${tarihG} ${saatG}` : null;
    const yeniC = tarihC && saatC ? `${tarihC} ${saatC}` : null;
    if (!yeniG && !yeniC) throw new Error("Giriş veya çıkış saati girin.");
    const eski = [metin(fd, "eski_giris"), metin(fd, "eski_cikis")];
    if (eski.some(Boolean)) ciftDuzelt(kart, eski, yeniG, yeniC, k.id);
    else {
      if (yeniG) elleEkle(kart, yeniG, "Giriş-çıkış ekleme", k.id);
      if (yeniC) elleEkle(kart, yeniC, "Giriş-çıkış ekleme", k.id);
    }
    kayitEkle(eski.some(Boolean) ? "Giriş Çıkış Değiştirme" : "Giriş Çıkış Ekleme", `Kart No: ${kart} ${yeniG ?? ""} ${yeniC ?? ""}`, k.id, "giris-cikis");
    return "Giriş-çıkış kaydedildi.";
  });
}

/** Toplu Gün Ekleme: bir personele seçilen günlerin her birine aynı giriş ve çıkış saati (DigiAccess'e ek) */
export async function gcTopluGunEkleIslem(fd: FormData) {
  const k = await yetkiGerekli("gircik");
  const donus = metin(fd, "donus") ?? "/personel";
  await islem(donus, () => {
    const kart = zorunlu(fd, "kart", "Kart");
    const gs = metin(fd, "gsaat");
    const cs = metin(fd, "csaat");
    const saatDuzeni = /^\d{2}:\d{2}$/;
    if (!gs || !cs || !saatDuzeni.test(gs) || !saatDuzeni.test(cs)) throw new Error("Giriş ve çıkış saatini girin.");
    const gunler = fd.getAll("gun").map(String).filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t));
    if (!gunler.length) throw new Error("Eklenecek en az bir gün işaretleyin.");
    if (gunler.length > 62) throw new Error("Bir seferde en fazla 62 gün eklenebilir.");
    const { eklenen, atlanan } = topluGunEkle(kart, gunler, gs, cs, k.id);
    const kisa = (l: string[]) => l.map((t) => `${t.slice(8, 10)}.${t.slice(5, 7)}`).join(", ");
    kayitEkle("Toplu Gün Ekleme", `Kart No: ${kart} ${gs}–${cs}, ${eklenen.length} gün: ${kisa(eklenen)}${atlanan.length ? ` · atlanan: ${kisa(atlanan)}` : ""}`, k.id, "giris-cikis");
    return `${eklenen.length} güne ${gs} giriş, ${cs} çıkış eklendi.${atlanan.length ? ` Okuması olduğu için atlanan günler: ${kisa(atlanan)}.` : ""}`;
  });
}

export async function gcSilIslem(fd: FormData) {
  const k = await yetkiGerekli("gircik");
  const donus = metin(fd, "donus") ?? "/personel";
  await islem(donus, () => {
    const okumalar: { kart: string; zaman: string }[] = [];
    // Kişi ekranından: kart + "giriş|çıkış"; giriş-çıkış ekranından: "kart|giriş|çıkış"
    const kart = metin(fd, "kart");
    for (const x of fd.getAll("zaman")) for (const z of String(x).split("|")) if (z && kart) okumalar.push({ kart, zaman: z });
    const ciftler = onay(fd, "hepsi") ? fd.getAll("tum") : fd.getAll("cift");
    for (const x of ciftler) {
      const [kk, ...z] = String(x).split("|");
      for (const zz of z) if (zz) okumalar.push({ kart: kk, zaman: zz });
    }
    if (!okumalar.length) throw new Error("Silinecek kaydı seçin.");
    const n = okumaSil(okumalar, "Giriş Çıkış Silme", k.id);
    return `${n} okuma silindi (iz kaydı tutuldu).`;
  });
}

/** Giriş Çıkış Ekleme penceresi (DigiAccess TGCEKLEF): seçilen personellere toplu okuma */
export async function gcTopluEkleIslem(fd: FormData) {
  const k = await yetkiGerekli("gircik");
  await islem(metin(fd, "donus") ?? "/giris-cikis", () => {
    const idler = sayilar(fd, "personel");
    if (!idler.length) throw new Error("Eklemenin yapılabilmesi için en az bir tane personel seçmelisiniz.");
    const kartlar = personelListesi({ idler, calisma: "hepsi" }).map((p) => p.kart_no);
    const gt = metin(fd, "gtarih");
    const gs = metin(fd, "gsaat");
    const ct = metin(fd, "ctarih") ?? gt;
    const cs = metin(fd, "csaat");
    const giris = gt && gs ? `${gt} ${gs}` : null;
    const cikis = ct && cs ? `${ct} ${cs}` : null;
    if (!giris && !cikis) throw new Error("Giriş veya çıkış saati girin.");
    const n = topluGirisCikis(kartlar, giris, cikis, sayi(fd, "gtol") ?? 0, sayi(fd, "ctol") ?? 0, k.id);
    return `${kartlar.length} personele ${n} okuma eklendi.`;
  });
}

/** DigiAccess "Tümünü Sil" */
export async function gcTumunuSilIslem(fd: FormData) {
  const k = await yetkiGerekli("gircik");
  await islem(metin(fd, "donus") ?? "/giris-cikis", () => {
    if (metin(fd, "onay") !== "TÜMÜNÜ SİL") throw new Error("Silmek için onay kutusuna TÜMÜNÜ SİL yazın.");
    return `${tumOkumalariSil(k.id)} okuma silindi (iz kaydı tutuldu; kapatılmış dönemler korunur).`;
  });
}

// --- İzinler sekmesi

function izinFormu(fd: FormData) {
  const saatlik = metin(fd, "sure_turu") === "saatlik";
  const sa = (a: string) => {
    const v = metin(fd, a);
    if (!v) return null;
    const [h, m] = v.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  // DigiAccess (TIzinEkleF): saatlik izinde "Hakedilen Süre" kapalıdır, süre başlangıç–bitiş saatinden bulunur;
  // tam günlük izinde saatler kullanılmaz, süre "Hakedilen Süre"dir.
  const bas = saatlik ? sa("bas") : null;
  const bit = saatlik ? sa("bit") : null;
  let sure = sa("sure") ?? 0;
  if (saatlik) {
    if (bas === null || bit === null) throw new Error("Saatlik izin için başlangıç ve bitiş saatini girin.");
    sure = bit > bas ? bit - bas : bit + 1440 - bas; // gece yarısını geçen izin
  }
  return {
    ucretli: metin(fd, "tip") === "ucretsiz" ? 0 : 1,
    saatlik: saatlik ? 1 : 0,
    bas,
    bit,
    sure,
    bordro_alani: sayi(fd, "bordro_alani"),
    mazeret: metin(fd, "mazeret"),
    oto_cikis: onay(fd, "oto_cikis") ? 1 : 0,
  };
}

export async function izinKaydetIslem(fd: FormData) {
  const k = await yetkiGerekli("izin");
  const donus = metin(fd, "donus") ?? "/izinler";
  await islem(donus, () => {
    const id = sayi(fd, "id");
    const v = izinFormu(fd);
    if (id) {
      izinGuncelle(id, zorunlu(fd, "tarih", "İzin tarihi"), v);
      return "İzin değiştirildi.";
    }
    const idler = sayilar(fd, "personel");
    if (!idler.length) throw new Error("En az bir personel seçin.");
    const bas = zorunlu(fd, "bas_tarih", "Başlangıç tarihi");
    // Saatlik izin tek güne girilir (DigiAccess'te bitiş tarihi kapalı)
    const n = izinEkle(idler, bas, v.saatlik ? bas : (metin(fd, "bit_tarih") ?? bas), v);
    kayitEkle("İzin girişi", `${idler.length} personel, ${n} gün, ${v.mazeret ?? ""}`, k.id, "personel");
    return `${n} günlük izin kaydedildi.`;
  });
}

export async function izinSilIslem(fd: FormData) {
  await yetkiGerekli("izin");
  await islem(metin(fd, "donus") ?? "/izinler", () => {
    const idler = sayilar(fd, "id");
    if (!idler.length) throw new Error("Silinecek izni seçin.");
    izinSil(idler);
    return `${idler.length} izin silindi.`;
  });
}

// --- Ek kazanç ve kesintiler

export async function avansKaydetIslem(fd: FormData) {
  const k = await yetkiGerekli("ekkk");
  await islem(metin(fd, "donus") ?? "/avanslar", () => {
    const v = {
      islem_tarihi: zorunlu(fd, "islem_tarihi", "İşlem tarihi"),
      verilis_tarihi: metin(fd, "verilis_tarihi"),
      tur: sayi(fd, "tur") ?? 0,
      tutar: kurus(fd, "tutar"),
      aciklama: metin(fd, "aciklama"),
    };
    if (!v.tur) throw new Error("Türü seçin.");
    const oran = metin(fd, "hesap") === "oran" ? sayi(fd, "oran") : null;
    if (oran === null && v.tutar <= 0) throw new Error("Miktarı girin.");
    if (oran !== null && !(oran > 0)) throw new Error("Oranı girin.");
    const id = sayi(fd, "id");
    if (id) {
      avansGuncelle(id, v);
      return "Kayıt değiştirildi.";
    }
    const idler = sayilar(fd, "personel");
    if (!idler.length) throw new Error("En az bir personel seçin.");
    for (const p of idler) {
      const tutar = oran !== null ? Math.round((Number(personelGetir(p)?.maas ?? 0) * oran) / 100) : v.tutar;
      if (tutar > 0) avansEkle(p, { ...v, tutar });
    }
    kayitEkle("Ek kazanç/kesinti girişi", `${idler.length} personel`, k.id, "personel");
    return `${idler.length} kayıt eklendi.`;
  });
}

export async function avansSilIslem(fd: FormData) {
  await yetkiGerekli("ekkk");
  await islem(metin(fd, "donus") ?? "/avanslar", () => {
    const idler = sayilar(fd, "id");
    if (!idler.length) throw new Error("Silinecek kaydı seçin.");
    avansSil(idler);
    return `${idler.length} kayıt silindi.`;
  });
}

// --- Ödemeler

export async function odemeKaydetIslem(fd: FormData) {
  const k = await yetkiGerekli("perbilgi");
  await islem(metin(fd, "donus") ?? "/personel", () => {
    const pid = sayi(fd, "personel_id")!;
    odemeKaydet(pid, zorunlu(fd, "bas", "Dönem başlangıcı"), zorunlu(fd, "son", "Dönem bitişi"), {
      maas_odenen: kurus(fd, "maas_odenen"),
      maas_tarihi: metin(fd, "maas_tarihi"),
      mesai_odenen: kurus(fd, "mesai_odenen"),
      mesai_tarihi: metin(fd, "mesai_tarihi"),
    });
    kayitEkle("Maaş ve mesai ödemesi", `Personel ${pid}`, k.id, "personel");
    return "Ödeme kaydedildi.";
  });
}

// --- Süreli personel kaydırma

export async function kaydirmaIslem(fd: FormData) {
  await yetkiGerekli("yplan");
  const pid = sayi(fd, "personel_id")!;
  const tur = metin(fd, "tur") === "tatil" ? "tatil" : "mesai";
  await islem(`/personel/kaydirma?id=${pid}&sekme=${tur}`, () => {
    if (metin(fd, "sil")) {
      personelPlanSil(tur, pid, metin(fd, "sil") === "hepsi" ? undefined : fd.getAll("tarih").map(String));
      return "Plan silindi.";
    }
    const a: HaftalikAtama = {};
    for (const g of [1, 2, 3, 4, 5, 6, 7] as const) {
      const v = metin(fd, `g${g}`);
      if (v === null) continue;
      a[g] = v === "0" ? null : Number(v);
    }
    const n = personelPlaniAktar(tur, pid, zorunlu(fd, "bas", "Başlangıç tarihi"), zorunlu(fd, "son", "Bitiş tarihi"), a);
    return `${n} güne plan aktarıldı.`;
  });
}
