/**
 * DigiAccess puantaj hesabı.
 * Her gün; planlanan "Günlük Çalışma Saatleri" tablosundaki saat dilimlerine göre çalışılan süre
 * bordro alanlarına (Normal Çalışma, %50 Mesai, %100 Mesai…) dağıtılır. Toleranslar, molalar,
 * dilimlerin en az/en çok süreleri, tatil tabloları ve izinler DigiAccess'teki gibi uygulanır.
 * Saf fonksiyonlardır; veritabanına dokunmaz.
 */

export interface Dilim {
  alan: number;
  bas: number;
  bit: number;
  min: number;
  mak: number;
}

export interface Mola {
  ad: string;
  bas: number;
  bit: number;
}

export interface PuantajTablosu {
  kod: number;
  ad: string;
  giris: number | null;
  gecGelmeTol: number | null;
  erkenGelmeTol: number | null;
  cikis: number | null;
  erkenCikmaTol: number | null;
  gecCikmaTol: number | null;
  gunDonum: number | null;
  gunBitis: number | null;
  calisilmasiGereken: number;
  devamsizlikCeza: number;
  gecCeza: number;
  eksikCeza: number;
  erkenCeza: number;
  dilimler: Dilim[];
  molalar: Mola[];
}

export interface TatilTablosu {
  kod: number;
  ad: string;
  hakedilen: number;
  bordroAlani: number | null;
  sskGun: number;
  /** 1 yalnız tatil hakkı, 2 tatil hakkı + çalışma, 3 yalnız çalışma, 4 çalışmışsa tatil hakkı da */
  hesapTuru: number;
}

export interface BordroAlani {
  kod: number;
  ad: string;
  kisaAd: string;
  tur: "N" | "M" | "B";
  katsayi: number;
}

export interface IzinKaydi {
  ucretli: boolean;
  saatlik: boolean;
  sure: number;
  bordroAlani: number | null;
  mazeret: string | null;
}

export interface SaatYuvarlama {
  bas: number;
  bit: number;
  yeni: number;
  tur: "giris" | "cikis";
}

export interface HesapAyarlari {
  /** Fazla mesai (M) alanlarının aşağı yuvarlandığı adım, dakika */
  mesaiYuvarlama: number;
  /** Aynı kartın bu süre içindeki ikinci okuması yok sayılır (DigiAccess aktarım toleransı) */
  tekrarTolerans: number;
}

export const VARSAYILAN_AYARLAR: HesapAyarlari = { mesaiYuvarlama: 10, tekrarTolerans: 5 };

export interface GunGirdisi {
  /** "YYYY-MM-DD" */
  tarih: string;
  mesai: PuantajTablosu | null;
  tatil: TatilTablosu | null;
  izinler: IzinKaydi[];
  /** Günün penceresine düşen okumalar, gün başından dakika (sıralı) */
  okumalar: number[];
}

export interface GunSonucu {
  tarih: string;
  mesaiTablo: number | null;
  tatilTablo: number | null;
  durum: string;
  giris: number | null;
  cikis: number | null;
  okumalar: number[];
  /** bordro alanı → dakika */
  alanlar: Record<number, number>;
  /** bordro alanı → gün */
  gunler: Record<number, number>;
  gec: number;
  erken: number;
  eksik: number;
  devamsizlik: number;
  devamsizGun: number;
  gecCeza: number;
  erkenCeza: number;
  eksikCeza: number;
  devamsizlikCeza: number;
  eksikOkuma: boolean;
}

function kesisim(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

/** [a0,a1] aralığındaki çalışma süresi; molalar düşülür */
function netSure(araliklar: [number, number][], a0: number, a1: number, molalar: Mola[]): number {
  let t = 0;
  for (const [g, c] of araliklar) {
    const s = Math.max(g, a0);
    const e = Math.min(c, a1);
    if (e <= s) continue;
    t += e - s;
    for (const m of molalar) t -= kesisim(s, e, m.bas, m.bit);
  }
  return Math.max(0, t);
}

/** Tekrar okumaları ayıklar, ardışık okumaları giriş-çıkış çifti yapar */
export function ciftle(okumalar: number[], tolerans: number): { ciftler: [number, number][]; tek: number | null; temiz: number[] } {
  const temiz: number[] = [];
  for (const o of [...okumalar].sort((a, b) => a - b)) {
    if (temiz.length && o - temiz[temiz.length - 1] < tolerans) continue;
    temiz.push(o);
  }
  const ciftler: [number, number][] = [];
  for (let i = 0; i + 1 < temiz.length; i += 2) ciftler.push([temiz[i], temiz[i + 1]]);
  return { ciftler, tek: temiz.length % 2 ? temiz[temiz.length - 1] : null, temiz };
}

function yuvarla(dk: number, adim: number): number {
  return adim > 1 ? Math.floor(dk / adim) * adim : dk;
}

function ekle(r: Record<number, number>, alan: number | null | undefined, dk: number) {
  if (!alan || !dk) return;
  r[alan] = (r[alan] ?? 0) + dk;
}

function saatUygula(dk: number, tur: "giris" | "cikis", y: SaatYuvarlama[]): number {
  const k = y.find((x) => x.tur === tur && dk >= x.bas && dk <= x.bit);
  return k ? k.yeni : dk;
}

export function gunHesapla(
  g: GunGirdisi,
  alanlar: Map<number, BordroAlani>,
  ayar: HesapAyarlari = VARSAYILAN_AYARLAR,
  yuvarlamalar: SaatYuvarlama[] = [],
): GunSonucu {
  const pt = g.mesai;
  const tt = g.tatil;
  const s: GunSonucu = {
    tarih: g.tarih,
    mesaiTablo: pt?.kod ?? null,
    tatilTablo: tt?.kod ?? null,
    durum: tt?.ad ?? "",
    giris: null,
    cikis: null,
    okumalar: [],
    alanlar: {},
    gunler: {},
    gec: 0,
    erken: 0,
    eksik: 0,
    devamsizlik: 0,
    devamsizGun: 0,
    gecCeza: 0,
    erkenCeza: 0,
    eksikCeza: 0,
    devamsizlikCeza: 0,
    eksikOkuma: false,
  };
  const turu = (a: number) => alanlar.get(a)?.tur ?? "N";
  const gunVer = (a: number | null | undefined) => {
    if (a && turu(a) === "N") s.gunler[a] = 1;
  };

  const { ciftler, tek, temiz } = ciftle(g.okumalar, ayar.tekrarTolerans);
  s.okumalar = temiz;
  s.eksikOkuma = tek !== null;
  const calisti = ciftler.length > 0;

  // --- Tatil hakkı
  if (tt) {
    const hak = tt.hesapTuru === 1 || tt.hesapTuru === 2 || (tt.hesapTuru === 4 && calisti);
    if (hak) {
      ekle(s.alanlar, tt.bordroAlani, tt.hakedilen);
      gunVer(tt.bordroAlani);
    }
  }

  // --- İzinler
  let tamGunIzin = false;
  for (const iz of g.izinler) {
    ekle(s.alanlar, iz.bordroAlani, iz.sure);
    if (iz.bordroAlani && iz.ucretli) gunVer(iz.bordroAlani);
    if (!iz.saatlik) tamGunIzin = true;
    if (iz.mazeret && !s.durum) s.durum = iz.mazeret;
  }

  const calismaSayilir = calisti && !(tt && tt.hesapTuru === 1);

  if (!calisti) {
    if (tek !== null) {
      // Tek okuma: girişe yakınsa çıkış, çıkışa yakınsa giriş eksiktir; çalışılması gereken süre eksik sayılır
      const girisMi = !pt || pt.giris === null || pt.cikis === null || Math.abs(tek - pt.giris) <= Math.abs(tek - pt.cikis);
      if (girisMi) s.giris = tek;
      else s.cikis = tek;
      s.durum = s.durum || (girisMi ? "Çıkış Eksik" : "Giriş Eksik");
      if (!tt && !tamGunIzin && pt) s.eksik = pt.calisilmasiGereken;
    }
    if (!tt && !tamGunIzin && pt && pt.calisilmasiGereken > 0 && tek === null) {
      s.devamsizlik = pt.calisilmasiGereken;
      s.devamsizGun = 1;
      s.durum = "Devamsız";
    }
    if (pt) cezalariYaz(s, pt);
    return s;
  }

  // --- Okumalar ve toleranslar
  const araliklar = ciftler.map(([a, b]) => [saatUygula(a, "giris", yuvarlamalar), saatUygula(b, "cikis", yuvarlamalar)] as [number, number]);
  const ilk = araliklar[0];
  const son = araliklar[araliklar.length - 1];
  s.giris = ciftler[0][0];
  s.cikis = ciftler[ciftler.length - 1][1];
  if (!pt || !calismaSayilir) return s;

  const giris = pt.giris;
  const cikis = pt.cikis;
  if (giris !== null) {
    const g0 = ilk[0];
    if (g0 > giris && pt.gecGelmeTol !== null && g0 <= pt.gecGelmeTol) ilk[0] = giris;
    else if (g0 < giris && pt.erkenGelmeTol !== null && g0 >= pt.erkenGelmeTol) ilk[0] = giris;
  }
  if (cikis !== null) {
    const c0 = son[1];
    if (c0 < cikis && pt.erkenCikmaTol !== null && c0 >= pt.erkenCikmaTol) son[1] = cikis;
    else if (c0 > cikis && pt.gecCikmaTol !== null && c0 <= pt.gecCikmaTol) son[1] = cikis;
  }

  // --- Dilimler (fazla mesai alanları günün toplamı üzerinden yuvarlanır)
  let normal = 0;
  const mesai: Record<number, number> = {};
  for (const d of pt.dilimler) {
    let dk = netSure(araliklar, d.bas, d.bit, pt.molalar);
    if (dk < d.min) dk = 0;
    if (d.mak && dk > d.mak) dk = d.mak;
    if (!dk) continue;
    if (turu(d.alan) === "M") {
      mesai[d.alan] = (mesai[d.alan] ?? 0) + dk;
      continue;
    }
    ekle(s.alanlar, d.alan, dk);
    if (turu(d.alan) === "N") {
      normal += dk;
      gunVer(d.alan);
    }
  }
  for (const [a, dk] of Object.entries(mesai)) ekle(s.alanlar, +a, yuvarla(dk, ayar.mesaiYuvarlama));

  // --- Geç, erken, eksik (yalnız çalışılması gereken süresi olan günlerde)
  if (giris !== null && cikis !== null && pt.calisilmasiGereken > 0) {
    if (ilk[0] > giris) s.gec = netSure([[giris, Math.min(ilk[0], cikis)]], giris, cikis, pt.molalar);
    if (son[1] < cikis) s.erken = netSure([[Math.max(son[1], giris), cikis]], giris, cikis, pt.molalar);
  }
  if (pt.calisilmasiGereken > 0) {
    s.eksik = Math.max(0, pt.calisilmasiGereken - normal - s.gec - s.erken);
  }
  cezalariYaz(s, pt);
  return s;
}

/**
 * DigiAccess günlük puantajı: ceza süresi, sürenin kendisi artı tablodaki yüzde kadar ek süredir
 * (tam sayı bölmesi, yüzde 0 ise ceza = süre). Devamsızlık cezası devamsızlık süresine
 * "Devamsızlığa Verilecek Ceza" süresi eklenerek bulunur.
 */
function cezalariYaz(s: GunSonucu, pt: PuantajTablosu) {
  const ceza = (dk: number, yuzde: number) => (dk > 0 ? dk + Math.trunc((dk * yuzde) / 100) : 0);
  s.gecCeza = ceza(s.gec, pt.gecCeza);
  s.erkenCeza = ceza(s.erken, pt.erkenCeza);
  s.eksikCeza = ceza(s.eksik, pt.eksikCeza);
  s.devamsizlikCeza = s.devamsizlik > 0 ? s.devamsizlik + pt.devamsizlikCeza : 0;
}

// ---------------------------------------------------------------------------
// Dönem toplamları ve ücret (DigiAccess "Puantaj Sonuçları" / "Genel Maaş Bordrosu")

export interface DonemToplami {
  alanlar: Record<number, number>;
  gunler: Record<number, number>;
  gec: number;
  gecGun: number;
  erken: number;
  erkenGun: number;
  eksik: number;
  eksikGun: number;
  devamsizlik: number;
  devamsizGun: number;
  gecCeza: number;
  erkenCeza: number;
  eksikCeza: number;
  devamsizlikCeza: number;
  calisilanGun: number;
  eksikOkumaGun: number;
}

export function donemTopla(gunler: GunSonucu[]): DonemToplami {
  const t: DonemToplami = {
    alanlar: {},
    gunler: {},
    gec: 0,
    gecGun: 0,
    erken: 0,
    erkenGun: 0,
    eksik: 0,
    eksikGun: 0,
    devamsizlik: 0,
    devamsizGun: 0,
    gecCeza: 0,
    erkenCeza: 0,
    eksikCeza: 0,
    devamsizlikCeza: 0,
    calisilanGun: 0,
    eksikOkumaGun: 0,
  };
  for (const g of gunler) {
    for (const [a, d] of Object.entries(g.alanlar)) t.alanlar[+a] = (t.alanlar[+a] ?? 0) + d;
    for (const [a, d] of Object.entries(g.gunler)) t.gunler[+a] = (t.gunler[+a] ?? 0) + d;
    t.gec += g.gec;
    t.erken += g.erken;
    t.eksik += g.eksik;
    if (g.gec) t.gecGun++;
    if (g.erken) t.erkenGun++;
    if (g.eksik) t.eksikGun++;
    t.devamsizlik += g.devamsizlik;
    t.devamsizGun += g.devamsizGun;
    t.gecCeza += g.gecCeza;
    t.erkenCeza += g.erkenCeza;
    t.eksikCeza += g.eksikCeza;
    t.devamsizlikCeza += g.devamsizlikCeza;
    if (g.cikis !== null) t.calisilanGun++;
    if (g.eksikOkuma) t.eksikOkumaGun++;
  }
  return t;
}

/** DigiAccess "Ceza Kesintileri" (GCEZA) */
export interface CezaAyarlari {
  /** "Cezanın Kesileceği Alan 1 / 2 / 3": cezalar sırayla bu alanlardan düşülür */
  kesintiAlanlari: [number | null, number | null, number | null];
  /** "Devamsızlığın Kesileceği Alan" */
  devamsizlikAlani: number | null;
  /** "Cezaların Ekleneceği Alan": devamsızlık, eksik, geç ve erken süreleri bu alana eklenir */
  eklemeAlani: number | null;
}

export const BOS_CEZA: CezaAyarlari = { kesintiAlanlari: [null, null, null], devamsizlikAlani: null, eklemeAlani: null };

/**
 * DigiAccess aylık puantajındaki ceza işlemi, bordro alanlarının dönem dakikalarına uygulanır:
 * 1. Devamsızlık süresi "Ekleneceği Alan"a eklenir.
 * 2. Devamsızlık cezası "Devamsızlığın Kesileceği Alan"dan düşülür (alan sıfırın altına inmez, artan kısım 4. adıma kalır).
 * 3. Eksik + geç + erken süreleri "Ekleneceği Alan"a eklenir.
 * 4. Eksik, geç, erken cezaları ve artan devamsızlık cezası sırayla Alan 1, 2, 3'ten düşülür.
 *    DigiAccess'te olduğu gibi 3. alan da yetmezse alan sıfırlanır, artan ceza düşülmez.
 * Seçilmeyen alan DigiAccess'te 0 numaralı, bordroda karşılığı olmayan bir yuvadır; oraya eklenen süre
 * sonraki adımlarda düşülecek cezayı karşılayabildiği için aynı şekilde hesaplanır ve sonda atılır.
 */
export function cezaUygula(t: DonemToplami, c: CezaAyarlari): Record<number, number> {
  const dk: Record<number, number> = { ...t.alanlar };
  const al = (a: number | null) => dk[a ?? 0] ?? 0;
  const yaz = (a: number | null, v: number) => {
    dk[a ?? 0] = v;
  };
  yaz(c.eklemeAlani, al(c.eklemeAlani) + t.devamsizlik);
  let devamsizlik = t.devamsizlikCeza;
  const dv = al(c.devamsizlikAlani);
  if (dv < devamsizlik) {
    devamsizlik -= dv;
    yaz(c.devamsizlikAlani, 0);
  } else {
    yaz(c.devamsizlikAlani, dv - devamsizlik);
    devamsizlik = 0;
  }
  yaz(c.eklemeAlani, al(c.eklemeAlani) + t.eksik + t.gec + t.erken);
  let kalan = t.eksikCeza + devamsizlik + t.gecCeza + t.erkenCeza;
  const [k1, k2, k3] = c.kesintiAlanlari;
  if (kalan < al(k1)) yaz(k1, al(k1) - kalan);
  else {
    kalan -= al(k1);
    yaz(k1, 0);
    if (kalan < al(k2)) yaz(k2, al(k2) - kalan);
    else {
      kalan -= al(k2);
      yaz(k2, 0);
      if (kalan < al(k3)) yaz(k3, al(k3) - kalan);
      else yaz(k3, 0);
    }
  }
  delete dk[0];
  for (const k of Object.keys(dk)) if (!dk[+k] && t.alanlar[+k] == null) delete dk[+k];
  return dk;
}

/** Çalışma Dönemi tanımındaki "Dönemlik Çalışma Eksiği / Fazlası" (DigiAccess DONEM: ACESAAT/EBALAN, ACFSAAT/CBALAN) */
export interface DonemFarki {
  eksikSure: number;
  eksikAlan: number | null;
  fazlaSure: number;
  fazlaAlan: number | null;
}

/**
 * DigiAccess aylık puantajındaki dönem düzeltmesi (UCRETLER.AYS): ayı grubun dönemlik süresine (300 saat) getirir.
 * Eksik süre (28 günlük Şubat'ta 20:00) "Ekleneceği Alan"a eklenir, fazla süre (31 günlük ayda 10:00) alandan düşülür.
 * DigiAccess'te devamsızlığı olan personele de aynen uygulanır. Alan sıfırın altına inmez.
 */
export function donemFarkiUygula(alanlar: Record<number, number>, f: DonemFarki): Record<number, number> {
  const dk = { ...alanlar };
  if (f.eksikSure > 0 && f.eksikAlan != null) dk[f.eksikAlan] = (dk[f.eksikAlan] ?? 0) + f.eksikSure;
  if (f.fazlaSure > 0 && f.fazlaAlan != null) dk[f.fazlaAlan] = Math.max(0, (dk[f.fazlaAlan] ?? 0) - f.fazlaSure);
  return dk;
}

/**
 * Aynı düzeltmenin gün karşılığı (DigiAccess DONEM.SSKACE / SSKACF, UCRETLER.SSKG): "SSK Günü" kadar gün
 * Ekleneceği Alan'ın gününe eklenir / alandan düşülür. DigiAccess kayıtları: 31 günlük ay GUN1 = 30
 * (2014 Ekim: 31 − 6 devamsız − 1 = 24), 28 günlük Şubat 28 + 2 = 30, 29 günlük Şubat 29 − 3 devamsız + 1 = 27.
 */
export function donemGunFarkiUygula(gunler: Record<number, number>, f: DonemFarki & { eksikGun: number; fazlaGun: number }): Record<number, number> {
  const g = { ...gunler };
  if (f.eksikSure > 0 && f.eksikGun > 0 && f.eksikAlan != null) g[f.eksikAlan] = (g[f.eksikAlan] ?? 0) + f.eksikGun;
  if (f.fazlaSure > 0 && f.fazlaGun > 0 && f.fazlaAlan != null) g[f.fazlaAlan] = Math.max(0, (g[f.fazlaAlan] ?? 0) - f.fazlaGun);
  return g;
}

/**
 * DigiAccess bordrosundaki kesinti ücretleri (UCRETLER.DEVU, GECU, EKU, ERU ve ceza karşılıkları): süre × saat ücreti.
 * Bilgi amaçlıdır; tutar zaten Normal Çalışma süresinden düşülmüş olduğu için hakedişten ayrıca düşülmez.
 * Tutarlar kuruş ve pozitiftir (DigiAccess eksi işaretle gösterir).
 */
export interface KesintiUcretleri {
  devamsizlik: number;
  gec: number;
  eksik: number;
  erken: number;
  devamsizlikCeza: number;
  gecCeza: number;
  eksikCeza: number;
  erkenCeza: number;
}

export interface UcretGirdisi {
  maas: number; // kuruş
  saatUcreti: number; // kuruş (maaş girilmemiş saat ücretli personel için)
  mesaiSaatUcreti: number; // kuruş (0 ise saat ücreti)
  yol: number; // günlük kuruş
  yemek: number; // günlük kuruş
  donemSaati: number; // dakika (grubun dönemlik çalışma süresi)
  ekKazanc: number;
  ekKesinti: number;
  maasOdenen: number;
  mesaiOdenen: number;
  devir: number;
}

export interface UcretSonucu {
  saatUcreti: number;
  mesaiSaatUcreti: number;
  /** Yuvarlanmamış saat ücretleri (kuruş, kesirli): günlük tutar dökümleri bordroyla aynı çıksın diye */
  saatUcretiTam: number;
  mesaiSaatUcretiTam: number;
  alanUcret: Record<number, number>;
  /** Devamsızlık, geç kalma, eksik süre, erken çıkma (ve cezalarının) saat ücreti karşılığı */
  kesintiler: KesintiUcretleri;
  normalSaat: number;
  normalUcret: number;
  mesaiSaat: number;
  mesaiUcret: number;
  yol: number;
  yemek: number;
  ekKazanc: number;
  ekKesinti: number;
  /** Normal çalışma hakedişi (ek kazanç/kesinti, yol, yemek dahil) */
  maasHakedis: number;
  maasOdenen: number;
  maasKalan: number;
  mesaiOdenen: number;
  mesaiKalan: number;
  devir: number;
  odenecek: number;
}

/** Dönem ücreti. Ceza kesintileri önceden `cezaUygula` ile alan dakikalarına işlenmiş olmalıdır. */
export function ucretHesapla(t: DonemToplami, u: UcretGirdisi, alanlar: Map<number, BordroAlani>): UcretSonucu {
  // DigiAccess: maaşlı personelde saat ücreti kartta kuruşa yuvarlı saklansa da hesapta maaş / dönem süresi kullanılır
  // (65.000 / 300 sa = 216,6667; 300 sa → 65.000,00, %50 5:20 → 1.733,33)
  const saat = u.maas > 0 && u.donemSaati ? (u.maas * 60) / u.donemSaati : u.saatUcreti;
  const mesaiSaat = u.mesaiSaatUcreti || saat;
  const alanUcret: Record<number, number> = {};
  let normalUcret = 0;
  let mesaiUcret = 0;
  let normalDk = 0;
  let mesaiDk = 0;
  for (const [k, dk] of Object.entries(t.alanlar)) {
    const a = alanlar.get(+k);
    if (!a || a.tur === "B") continue;
    const birim = a.tur === "M" ? mesaiSaat : saat;
    const ucret = (dk / 60) * birim * (1 + a.katsayi / 100);
    alanUcret[+k] = ucret;
    if (a.tur === "M") {
      mesaiUcret += ucret;
      mesaiDk += dk;
    } else {
      normalUcret += ucret;
      normalDk += dk;
    }
  }
  const calisilanGun = t.calisilanGun;
  const yol = calisilanGun * u.yol;
  const yemek = calisilanGun * u.yemek;
  const r = Math.round;
  const maasHakedis = normalUcret + yol + yemek + u.ekKazanc - u.ekKesinti;
  const maasKalan = maasHakedis - u.maasOdenen;
  const mesaiKalan = mesaiUcret - u.mesaiOdenen;
  return {
    saatUcreti: r(saat),
    saatUcretiTam: saat,
    mesaiSaatUcretiTam: mesaiSaat,
    mesaiSaatUcreti: r(mesaiSaat),
    alanUcret: Object.fromEntries(Object.entries(alanUcret).map(([k, v]) => [k, r(v)])),
    kesintiler: {
      devamsizlik: r((t.devamsizlik / 60) * saat),
      gec: r((t.gec / 60) * saat),
      eksik: r((t.eksik / 60) * saat),
      erken: r((t.erken / 60) * saat),
      devamsizlikCeza: r((t.devamsizlikCeza / 60) * saat),
      gecCeza: r((t.gecCeza / 60) * saat),
      eksikCeza: r((t.eksikCeza / 60) * saat),
      erkenCeza: r((t.erkenCeza / 60) * saat),
    },
    normalSaat: normalDk,
    normalUcret: r(normalUcret),
    mesaiSaat: mesaiDk,
    mesaiUcret: r(mesaiUcret),
    yol: r(yol),
    yemek: r(yemek),
    ekKazanc: r(u.ekKazanc),
    ekKesinti: r(u.ekKesinti),
    maasHakedis: r(maasHakedis),
    maasOdenen: r(u.maasOdenen),
    maasKalan: r(maasKalan),
    mesaiOdenen: r(u.mesaiOdenen),
    mesaiKalan: r(mesaiKalan),
    devir: r(u.devir),
    odenecek: r(maasKalan + mesaiKalan + u.devir),
  };
}

/** Dakikayı DigiAccess biçiminde "300:00" yazar */
export function saatDk(dk: number | null | undefined): string {
  if (!dk) return "00:00";
  const i = dk < 0 ? "-" : "";
  const m = Math.abs(Math.round(dk));
  return `${i}${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "08:00" / "31:00" → dakika */
export function dkOku(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = /^\s*(\d{1,3})[:.](\d{2})\s*$/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
