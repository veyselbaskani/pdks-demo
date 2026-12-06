import "server-only";
import { ayarOku, ayarYaz, db, kayitEkle, veritabaniSifirla } from "@/lib/db";
import { DEMO, DEMO_KULLANICI, DEMO_SIFRE } from "@/lib/demo";
import type { HamHareket } from "@/lib/pdks/hareketDosyasi";
import { yilinTatilleri } from "@/lib/pdks/tatiller";
import { ayEkle, ayinGunleri, bugun, gunEkle, haftaGunu } from "@/lib/pdks/zaman";
import { sifreOzeti } from "@/lib/sifre";
import { hareketleriKaydet } from "@/lib/veri/hareket";
import { avansEkle, izinEkle } from "@/lib/veri/islemler";
import { personelKaydet } from "@/lib/veri/personel";
import { gunPlaniAta, mesaiPlaniAktar, tatilPlaniAktar, yilHazirla } from "@/lib/veri/plan";
import { puantajKaydet } from "@/lib/veri/puantaj";
import { calismaGrubuKaydet, firmaKaydet, puantajTablosuKaydet, tanimKaydet, tatilTablosuKaydet } from "@/lib/veri/tanimlar";

/**
 * Demo verisi. Kişiler, firma ve bütün kayıtlar kurgusaldır.
 * Veri bugüne göre üretilir (son üç ay + içinde bulunulan ay), böylece demo ne zaman açılırsa açılsın güncel görünür.
 * Giriş-çıkışlar kart ve tarihten türetilen sabit bir rastgele dizidir: aynı gün her üretimde aynı çıkar.
 */

const SA = 60;
const BOLUM = { uretim: 1, kalite: 2, depo: 3, idari: 4 } as const;
const GOREV = { operator: 1, usta: 2, kalite: 3, depo: 4, muhasebe: 5, ik: 6 } as const;
const GRUP = { uretim: 1, idari: 2 } as const;
const BORDRO = { normal: 1, mesai50: 2, mesai100: 3, resmiTatil: 5 } as const;

interface DemoPersonel {
  kart: string;
  ad: string;
  soyad: string;
  grup: number;
  bolum: number;
  gorev: number;
  maasTL: number;
  cinsiyet: "Kadın" | "Erkek";
  iseGiris: string;
  dogum: string;
  /** İşe dönemin içinde girdi: başlangıç ayının kaçıncı günü (ör. 1. ayın 15'i) */
  yeniGiris?: { ay: number; gun: number };
  /** İşten dönemin içinde ayrıldı */
  ayrilis?: { ay: number; gun: number };
}

const PERSONEL: DemoPersonel[] = [
  { kart: "000101", ad: "AHMET", soyad: "YILDIRIM", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.usta, maasTL: 48000, cinsiyet: "Erkek", iseGiris: "2012-03-05", dogum: "1979-06-14" },
  { kart: "000102", ad: "AYŞE", soyad: "DEMİRCİ", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.operator, maasTL: 32000, cinsiyet: "Kadın", iseGiris: "2018-09-17", dogum: "1990-02-03" },
  { kart: "000103", ad: "MEHMET", soyad: "KAPLAN", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.operator, maasTL: 31500, cinsiyet: "Erkek", iseGiris: "2020-01-13", dogum: "1994-11-22" },
  { kart: "000104", ad: "FATMA", soyad: "ÖZTÜRK", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.operator, maasTL: 32500, cinsiyet: "Kadın", iseGiris: "2016-05-02", dogum: "1987-08-30" },
  { kart: "000105", ad: "MUSTAFA", soyad: "ARSLAN", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.operator, maasTL: 31000, cinsiyet: "Erkek", iseGiris: "2022-10-03", dogum: "1998-04-09" },
  { kart: "000106", ad: "ZEYNEP", soyad: "ÇELİK", grup: GRUP.uretim, bolum: BOLUM.kalite, gorev: GOREV.kalite, maasTL: 36000, cinsiyet: "Kadın", iseGiris: "2015-02-16", dogum: "1985-12-01" },
  { kart: "000107", ad: "HÜSEYİN", soyad: "AYDIN", grup: GRUP.uretim, bolum: BOLUM.depo, gorev: GOREV.depo, maasTL: 35000, cinsiyet: "Erkek", iseGiris: "2010-07-01", dogum: "1974-03-18" },
  { kart: "000108", ad: "ELİF", soyad: "ŞAHİN", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.operator, maasTL: 31000, cinsiyet: "Kadın", iseGiris: "2023-04-10", dogum: "2000-07-25" },
  { kart: "000109", ad: "İBRAHİM", soyad: "KOÇ", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.operator, maasTL: 30500, cinsiyet: "Erkek", iseGiris: "", dogum: "2001-01-12", yeniGiris: { ay: 1, gun: 15 } },
  { kart: "000110", ad: "HATİCE", soyad: "KURT", grup: GRUP.uretim, bolum: BOLUM.uretim, gorev: GOREV.operator, maasTL: 31000, cinsiyet: "Kadın", iseGiris: "2019-06-24", dogum: "1992-09-05", ayrilis: { ay: 2, gun: 20 } },
  { kart: "000111", ad: "EMRE", soyad: "POLAT", grup: GRUP.idari, bolum: BOLUM.idari, gorev: GOREV.muhasebe, maasTL: 45000, cinsiyet: "Erkek", iseGiris: "2014-11-03", dogum: "1983-05-27" },
  { kart: "000112", ad: "SELİN", soyad: "AKTAŞ", grup: GRUP.idari, bolum: BOLUM.idari, gorev: GOREV.ik, maasTL: 42000, cinsiyet: "Kadın", iseGiris: "2017-08-21", dogum: "1989-10-16" },
];

/** Grubun hafta içi düzeni: giriş, çıkış ve günlük net süre (dakika) */
const DUZEN: Record<number, { giris: number; cikis: number; gunluk: number }> = {
  [GRUP.uretim]: { giris: 8 * SA, cikis: 18 * SA, gunluk: 9 * SA },
  [GRUP.idari]: { giris: 9 * SA, cikis: 18 * SA, gunluk: 8 * SA },
};

/** Kart ve tarihten türetilen tekrarlanabilir rastgele sayı üreteci (mulberry32) */
function rastgele(anahtar: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < anahtar.length; i++) h = Math.imul(h ^ anahtar.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const p2 = (n: number) => String(n).padStart(2, "0");
const simdi = () => {
  const d = new Date();
  return { tarih: bugun(), dakika: d.getHours() * 60 + d.getMinutes() };
};
/** Demo döneminin ilk ayı: içinde bulunulan aydan üç ay önce */
const ilkAy = (b = bugun()) => ayEkle(b.slice(0, 7), -3);
const resmiTatilMi = (t: string) => yilinTatilleri(Number(t.slice(0, 4))).some((x) => x.tarih === t && !x.yarimGun);

function calisiyorMu(p: DemoPersonel, tarih: string, ay0: string): boolean {
  const gun = (x: { ay: number; gun: number }) => `${ayEkle(ay0, x.ay)}-${p2(x.gun)}`;
  if (p.yeniGiris && tarih < gun(p.yeniGiris)) return false;
  if (p.ayrilis && tarih > gun(p.ayrilis)) return false;
  return true;
}

/** İzin günleri (tarih → mazeret); hafta içi günlerden seçilir */
function izinPlani(ay0: string): Map<string, Map<string, string>> {
  const haftaIci = (ay: string) => ayinGunleri(ay).filter((t) => haftaGunu(t) <= 5 && !resmiTatilMi(t));
  const plan = new Map<string, Map<string, string>>();
  const ekle = (kart: string, gunler: string[], mazeret: string) => {
    const m = plan.get(kart) ?? new Map<string, string>();
    for (const g of gunler) m.set(g, mazeret);
    plan.set(kart, m);
  };
  ekle("000102", haftaIci(ayEkle(ay0, 1)).slice(5, 10), "Yıllık İzin");
  ekle("000106", haftaIci(ayEkle(ay0, 2)).slice(8, 10), "Raporlu");
  ekle("000111", haftaIci(ayEkle(ay0, 0)).slice(10, 13), "Yıllık İzin");
  ekle("000104", haftaIci(ayEkle(ay0, 2)).slice(1, 2), "Özel");
  return plan;
}

/** Bir günün giriş-çıkış okumaları. `sinir`: bugünse şu anki dakika (henüz yaşanmamış okuma yazılmaz) */
function gunOkumalari(tarih: string, sinir: number, ay0: string, izinler: Map<string, Map<string, string>>): HamHareket[] {
  const sonuc: HamHareket[] = [];
  const hg = haftaGunu(tarih);
  const tatil = resmiTatilMi(tarih);
  for (const p of PERSONEL) {
    if (!calisiyorMu(p, tarih, ay0) || izinler.get(p.kart)?.has(tarih)) continue;
    const r = rastgele(`${p.kart}|${tarih}`);
    const d = DUZEN[p.grup];
    const uretim = p.grup === GRUP.uretim;
    let giris: number | null = null;
    let cikis: number | null = null;
    if (hg <= 5 && !tatil) {
      if (r() < 0.025) continue; // devamsız
      giris = r() < 0.12 ? d.giris + 6 + Math.floor(r() * 30) : d.giris - Math.floor(r() * 13);
      const x = r();
      if (x < (uretim ? 0.16 : 0.05)) cikis = d.cikis + 45 + Math.floor(r() * 105); // mesaiye kaldı
      else if (x < (uretim ? 0.2 : 0.09)) cikis = d.cikis - 20 - Math.floor(r() * 70); // erken çıktı
      else cikis = d.cikis + 1 + Math.floor(r() * 12);
      if (r() < 0.012) cikis = null; // çıkışta kart basmayı unuttu
    } else if (hg === 6 && !tatil) {
      if (!uretim || r() >= 0.18) continue; // cumartesi mesaisi (%50)
      giris = 8 * SA - Math.floor(r() * 10);
      cikis = 13 * SA + Math.floor(r() * 15);
    } else {
      if (!uretim || r() >= 0.03) continue; // pazar ya da resmi tatil çalışması (%100)
      giris = 9 * SA - Math.floor(r() * 10);
      cikis = 14 * SA + Math.floor(r() * 15);
    }
    for (const dk of [giris, cikis]) {
      if (dk === null || dk > sinir) continue;
      sonuc.push({ cihazNo: "001", kartNo: p.kart, zaman: `${tarih} ${p2(Math.floor(dk / 60))}:${p2(dk % 60)}:${p2(Math.floor(r() * 60))}` });
    }
  }
  return sonuc;
}

function tanimlariKur() {
  ayarYaz("firma_adi", "Örnek Tekstil (kurgusal)");
  firmaKaydet({ ad: "ÖRNEK TEKSTİL (kurgusal)", adres: "Örnek Mah. Deneme Cad. No: 1", tel1: null, tel2: null, fax: null, il: "İstanbul", ilce: null, ssk_no: null, varsayilan: 1 });
  for (const ad of ["Üretim", "Kalite Kontrol", "Depo-Sevkiyat", "İdari İşler"]) tanimKaydet("bolum", ad);
  tanimKaydet("servis", "Merkez");
  for (const ad of ["Operatör", "Ustabaşı", "Kalite Kontrolcü", "Depo Sorumlusu", "Muhasebe", "İnsan Kaynakları"]) tanimKaydet("gorev", ad);

  // Günlük çalışma saatleri: hafta içi tabloları normal çalışmayı ve çıkıştan sonraki %50 mesaiyi sayar
  const haftaIci = (ad: string, g: number, c: number, net: number, molaBas: number) =>
    puantajTablosuKaydet({
      ad, giris: g, gecGelmeTol: g + 5, erkenGelmeTol: 0, cikis: c, erkenCikmaTol: c - 5, gecCikmaTol: c + 20, gunDonum: 0, gunBitis: null,
      calisilmasiGereken: net, devamsizlikCeza: 0, gecCeza: 0, eksikCeza: 0, erkenCeza: 0,
      dilimler: [{ alan: BORDRO.normal, bas: g, bit: c, min: 0, mak: net }, { alan: BORDRO.mesai50, bas: c, bit: 24 * SA, min: 30, mak: 0 }],
      molalar: [{ ad: "Öğle arası", bas: molaBas, bit: molaBas + SA }],
    });
  const tatilCalismasi = (ad: string, alan: number) =>
    puantajTablosuKaydet({
      ad, giris: null, gecGelmeTol: null, erkenGelmeTol: null, cikis: null, erkenCikmaTol: null, gecCikmaTol: null, gunDonum: 0, gunBitis: null,
      calisilmasiGereken: 0, devamsizlikCeza: 0, gecCeza: 0, eksikCeza: 0, erkenCeza: 0,
      dilimler: [{ alan, bas: 0, bit: 24 * SA, min: 30, mak: 0 }], molalar: [],
    });
  const tUretim = haftaIci("Üretim Hafta İçi (08:00-18:00)", 8 * SA, 18 * SA, 9 * SA, 12 * SA);
  const tIdari = haftaIci("İdari Hafta İçi (09:00-18:00)", 9 * SA, 18 * SA, 8 * SA, 12 * SA + 30);
  const tCumartesi = tatilCalismasi("Cumartesi Çalışması (%50)", BORDRO.mesai50);
  const tPazar = tatilCalismasi("Pazar / Resmi Tatil Çalışması (%100)", BORDRO.mesai100);

  // Tatil tabloları: hafta tatili ve resmi tatilde günlük süre kadar ücretli hak; çalışılırsa ayrıca mesai
  const tatil = (ad: string, sure: number, alan: number) => tatilTablosuKaydet({ ad, hakedilen: sure, bordroAlani: alan, sskGun: 1, hesapTuru: 2 });
  const hafta = { [GRUP.uretim]: tatil("Hafta Tatili (Üretim)", 9 * SA, BORDRO.normal), [GRUP.idari]: tatil("Hafta Tatili (İdari)", 8 * SA, BORDRO.normal) };
  const resmi = { [GRUP.uretim]: tatil("Resmi Tatil (Üretim)", 9 * SA, BORDRO.resmiTatil), [GRUP.idari]: tatil("Resmi Tatil (İdari)", 8 * SA, BORDRO.resmiTatil) };

  calismaGrubuKaydet({ ad: "Üretim", altGruplar: [{ ad: "Gündüz", giris: 8 * SA, cikis: 18 * SA, gunDonum: 0 }], gunlukSure: 9 * SA, donemSure: 30 * 9 * SA, terminalKod: null });
  calismaGrubuKaydet({ ad: "İdari", altGruplar: [{ ad: "Ofis", giris: 9 * SA, cikis: 18 * SA, gunDonum: 0 }], gunlukSure: 8 * SA, donemSure: 30 * 8 * SA, terminalKod: null });

  // Yıllık plan ve dönemler: demo döneminin yılı, bu yıl ve gelecek yıl
  const buYil = Number(bugun().slice(0, 4));
  const yillar = [...new Set([Number(ilkAy().slice(0, 4)), buYil, buYil + 1])];
  for (const y of yillar) {
    for (const [grup, hafIci] of [[GRUP.uretim, tUretim], [GRUP.idari, tIdari]] as const) {
      mesaiPlaniAktar(grup, 1, `${y}-01-01`, `${y}-12-31`, { 1: hafIci, 2: hafIci, 3: hafIci, 4: hafIci, 5: hafIci, 6: tCumartesi, 7: tPazar });
      tatilPlaniAktar(grup, `${y}-01-01`, `${y}-12-31`, { 6: hafta[grup], 7: hafta[grup] });
      for (const t of yilinTatilleri(y)) if (!t.yarimGun) gunPlaniAta(grup, 1, t.tarih, tPazar, resmi[grup]);
    }
    yilHazirla(y);
    ayarYaz(`yil_hazirlandi_${y}`, "demo");
  }
  // Dönem düzeltmesi: her ay 30 gün sayılır (31 çeken ayda bir gün düşülür, kısa ayda eksik gün eklenir)
  const d = db();
  for (const r of d.prepare(`SELECT kod, grup, baslangic, bitis FROM donem`).all() as { kod: number; grup: number; baslangic: string; bitis: string }[]) {
    const gun = Number(r.bitis.slice(8, 10));
    const gunluk = DUZEN[r.grup].gunluk;
    if (gun > 30) d.prepare(`UPDATE donem SET fazla_sure = ?, fazla_ssk = 1, fazla_alan = ? WHERE kod = ?`).run(gunluk, BORDRO.normal, r.kod);
    if (gun < 30) d.prepare(`UPDATE donem SET eksik_sure = ?, eksik_ssk = ?, eksik_alan = ? WHERE kod = ?`).run((30 - gun) * gunluk, 30 - gun, BORDRO.normal, r.kod);
  }
  d.prepare(`UPDATE cihaz SET aciklama = 'Demo sürümünde gerçek cihaz bağlı değildir' WHERE no = 1`).run();
}

function personelKur(ay0: string): Map<string, number> {
  const idler = new Map<string, number>();
  PERSONEL.forEach((p, i) => {
    const gun = (x: { ay: number; gun: number }) => `${ayEkle(ay0, x.ay)}-${p2(x.gun)}`;
    const id = personelKaydet({
      kart_no: p.kart, sicil_no: `ÖRN-${String(i + 1).padStart(3, "0")}`, ad: p.ad, soyad: p.soyad, grup: p.grup, alt_grup: 1, bolum: p.bolum, servis: 1,
      durum: p.ayrilis ? 2 : 1, gorev: p.gorev, firma: 1, ise_giris: p.yeniGiris ? gun(p.yeniGiris) : p.iseGiris, isten_cikis: p.ayrilis ? gun(p.ayrilis) : null,
      cikis_sebebi: p.ayrilis ? "İstifa" : null, maas: p.maasTL * 100, cinsiyet: p.cinsiyet, dogum_tarihi: p.dogum, uyruk: "T.C.",
    });
    idler.set(p.kart, id);
  });
  return idler;
}

/** Boş veritabanına demo verisinin tamamını yazar */
function tohumla() {
  const { tarih, dakika } = simdi();
  const ay0 = ilkAy(tarih);
  const izinler = izinPlani(ay0);
  db().transaction(() => {
    db().prepare(`INSERT INTO kullanici (kullanici_adi, ad_soyad, sifre_ozeti, rol) VALUES (?, 'Demo Kullanıcı', ?, 'yonetici')`).run(DEMO_KULLANICI, sifreOzeti(DEMO_SIFRE));
    tanimlariKur();
    const idler = personelKur(ay0);
    for (const [kart, gunler] of izinler) {
      const d = DUZEN[PERSONEL.find((p) => p.kart === kart)!.grup];
      for (const [gun, mazeret] of gunler) {
        if (gun > tarih) continue;
        izinEkle([idler.get(kart)!], gun, gun, { ucretli: 1, saatlik: 0, bas: null, bit: null, sure: d.gunluk, bordro_alani: BORDRO.normal, mazeret, oto_cikis: 0 });
      }
    }
    // Ek kazanç ve kesinti örnekleri (türler: 1 avans −, 3 yol parası +)
    const ay = (n: number, gun: number) => `${ayEkle(ay0, n)}-${p2(gun)}`;
    avansEkle(idler.get("000103")!, { islem_tarihi: ay(2, 12), verilis_tarihi: ay(2, 12), tur: 1, tutar: 500000, aciklama: "Avans" });
    avansEkle(idler.get("000108")!, { islem_tarihi: ay(2, 18), verilis_tarihi: ay(2, 18), tur: 1, tutar: 300000, aciklama: "Avans" });
    avansEkle(idler.get("000107")!, { islem_tarihi: ay(2, 25), verilis_tarihi: ay(2, 25), tur: 3, tutar: 150000, aciklama: "Sevkiyat yol parası" });
    avansEkle(idler.get("000105")!, { islem_tarihi: ay(1, 14), verilis_tarihi: ay(1, 14), tur: 1, tutar: 400000, aciklama: "Avans" });

    const okumalar: HamHareket[] = [];
    for (let t = `${ay0}-01`; t <= tarih; t = gunEkle(t, 1)) okumalar.push(...gunOkumalari(t, t === tarih ? dakika : 9999, ay0, izinler));
    hareketleriKaydet(okumalar, "cihaz", "Demo verisi", null);
    puantajKaydet(`${ay0}-01`, tarih);
    ayarYaz("otomatik_hesapla", "1");
    ayarYaz("demo_ilk_ay", ay0);
    ayarYaz("demo_uretilen", tarih);
    kayitEkle("Demo verisi hazırlandı", `${PERSONEL.length} personel, ${okumalar.length} okuma, ${ay0}-01 – ${tarih}`, null);
  })();
}

/** Sunucu açık kaldıkça geçen günlerin (ve bugünün şu ana kadarki) okumalarını ekler */
function gunleriTamamla() {
  const { tarih, dakika } = simdi();
  const ay0 = ayarOku("demo_ilk_ay");
  const son = ayarOku("demo_uretilen");
  if (!ay0 || !son) return;
  const izinler = izinPlani(ay0);
  const okumalar: HamHareket[] = [];
  for (let t = son; t <= tarih; t = gunEkle(t, 1)) okumalar.push(...gunOkumalari(t, t === tarih ? dakika : 9999, ay0, izinler));
  const s = hareketleriKaydet(okumalar, "cihaz", "Demo verisi", null);
  if (s.eklenen || son < tarih) puantajKaydet(son, tarih);
  ayarYaz("demo_uretilen", tarih);
}

const g = globalThis as unknown as { __demoSonKontrol?: number; __demoSonSifirlama?: number };

/** Demo sürümünde veritabanı boşsa örnek veriyi yazar; doluysa 10 dakikada bir eksik günleri tamamlar. Her sayfada çağrılabilir. */
export function demoHazirla(): void {
  if (!DEMO) return;
  const simdiMs = Date.now();
  if (g.__demoSonKontrol && simdiMs - g.__demoSonKontrol < 10 * 60 * 1000) return;
  if (!db().prepare(`SELECT 1 FROM kullanici LIMIT 1`).get()) tohumla();
  else gunleriTamamla();
  g.__demoSonKontrol = simdiMs;
}

/** Bütün veriyi silip örnek veriyi yeniden yazar. Arka arkaya çağrılırsa dakikada bir kez çalışır. */
export function demoSifirla(): boolean {
  if (!DEMO) return false;
  if (g.__demoSonSifirlama && Date.now() - g.__demoSonSifirlama < 60 * 1000) return false;
  g.__demoSonSifirlama = Date.now();
  veritabaniSifirla();
  g.__demoSonKontrol = undefined;
  demoHazirla();
  return true;
}
