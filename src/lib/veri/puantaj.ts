import "server-only";
import { db } from "@/lib/db";
import {
  cezaUygula,
  donemFarkiUygula,
  donemGunFarkiUygula,
  donemTopla,
  gunHesapla,
  ucretHesapla,
  type DonemToplami,
  type GunSonucu,
  type IzinKaydi,
  type PuantajTablosu,
  type TatilTablosu,
  type UcretSonucu,
} from "@/lib/pdks/hesap";
import { eksikGunMetni, eksikGunParcalari, type EksikGunParcalari } from "@/lib/pdks/eksikGunler";
import { puantajDurumuBul, type PuantajDurumu } from "@/lib/pdks/puantajDurumu";
import { bugun, gunEkle, tarihDakika, zamanDakika } from "@/lib/pdks/zaman";
import { okumalar } from "./hareket";
import { donemAvanslari, donemOdemeleri, izinler } from "./islemler";
import { personelListesi, type PersonelFiltresi, type PersonelSatiri } from "./personel";
import { bordroAlanlari, calismaGruplari, cezaAyarlari, donemler, hesapAyarlari, kazancKesintiTurleri, puantajTablolari, saatYuvarlamalari, tatilTablolari } from "./tanimlar";

function tarihler(bas: string, son: string): string[] {
  const l: string[] = [];
  for (let t = bas; t <= son; t = gunEkle(t, 1)) l.push(t);
  return l;
}

/** Personelin her günü için mesai ve tatil tablosu (yıllık plan + süreli personel kaydırma) */
function planlar(personeller: PersonelSatiri[], bas: string, son: string) {
  const d = db();
  const pm = d.prepare(`SELECT grup, alt_grup, tarih, tablo FROM plan_mesai WHERE tarih BETWEEN ? AND ?`).all(bas, son) as {
    grup: number;
    alt_grup: number;
    tarih: string;
    tablo: number;
  }[];
  const pt = d.prepare(`SELECT grup, tarih, tablo FROM plan_tatil WHERE tarih BETWEEN ? AND ?`).all(bas, son) as { grup: number; tarih: string; tablo: number }[];
  const ppm = d.prepare(`SELECT personel_id, tarih, tablo FROM personel_plan_mesai WHERE tarih BETWEEN ? AND ?`).all(bas, son) as {
    personel_id: number;
    tarih: string;
    tablo: number;
  }[];
  const ppt = d.prepare(`SELECT personel_id, tarih, tablo FROM personel_plan_tatil WHERE tarih BETWEEN ? AND ?`).all(bas, son) as {
    personel_id: number;
    tarih: string;
    tablo: number;
  }[];
  const mesai = new Map(pm.map((r) => [`${r.grup}|${r.alt_grup}|${r.tarih}`, r.tablo]));
  const tatil = new Map(pt.map((r) => [`${r.grup}|${r.tarih}`, r.tablo]));
  const kisiMesai = new Map(ppm.map((r) => [`${r.personel_id}|${r.tarih}`, r.tablo]));
  const kisiTatil = new Map(ppt.map((r) => [`${r.personel_id}|${r.tarih}`, r.tablo]));
  return (p: PersonelSatiri, t: string) => ({
    mesai: kisiMesai.get(`${p.id}|${t}`) ?? mesai.get(`${p.grup}|${p.alt_grup ?? 1}|${t}`) ?? mesai.get(`${p.grup}|1|${t}`) ?? null,
    tatil: kisiTatil.get(`${p.id}|${t}`) ?? tatil.get(`${p.grup}|${t}`) ?? null,
  });
}

export interface HesapSonucu {
  personel: PersonelSatiri;
  gunler: GunSonucu[];
}

/** Puantajı hesaplar (kaydetmeden) */
export function puantajHesapla(bas: string, son: string, filtre: PersonelFiltresi = {}): HesapSonucu[] {
  const personeller = personelListesi({ calisma: "hepsi", ...filtre, bas, son });
  if (!personeller.length) return [];
  const tablolar = new Map<number, PuantajTablosu>(puantajTablolari().map((t) => [t.kod, t]));
  const tatiller = new Map<number, TatilTablosu>(tatilTablolari().map((t) => [t.kod, t]));
  const alanlar = bordroAlanlari();
  const ayar = hesapAyarlari();
  const yuv = saatYuvarlamalari();
  const gruplar = new Map(calismaGruplari().map((g) => [g.kod, g]));
  const plan = planlar(personeller, gunEkle(bas, -1), gunEkle(son, 1));
  const gunTablo = tarihler(gunEkle(bas, -1), gunEkle(son, 1));
  const ok = okumalar(personeller.map((p) => p.kart_no), `${gunEkle(bas, -1)} 00:00:00`, `${gunEkle(son, 2)} 23:59:59`);
  const izinMap = new Map<string, IzinKaydi[]>();
  for (const i of izinler({ idler: personeller.map((p) => p.id), bas, son })) {
    const k = `${i.personel_id}|${i.tarih}`;
    izinMap.set(k, [
      ...(izinMap.get(k) ?? []),
      { ucretli: !!i.ucretli, saatlik: !!i.saatlik, sure: i.sure, bordroAlani: i.bordro_alani, mazeret: i.mazeret },
    ]);
  }

  return personeller.map((p) => {
    // Her günün başlangıcı: o günün mesai tablosundaki gün dönüm saati (yoksa grubun alt grubu, yoksa 00:00)
    const altGrup = gruplar.get(p.grup ?? -1)?.altGruplar[(p.alt_grup ?? 1) - 1];
    const donum = (t: string) => {
      const kod = plan(p, t).mesai;
      return tablolar.get(kod ?? -1)?.gunDonum ?? altGrup?.gunDonum ?? 0;
    };
    const baslar = gunTablo.map((t) => tarihDakika(t) + donum(t));
    const kovalar = new Map<string, number[]>();
    for (const z of (ok.get(p.kart_no) ?? []).map(zamanDakika)) {
      for (let i = 0; i < gunTablo.length - 1; i++) {
        if (z >= baslar[i] && z < baslar[i + 1]) {
          kovalar.set(gunTablo[i], [...(kovalar.get(gunTablo[i]) ?? []), z - tarihDakika(gunTablo[i])]);
          break;
        }
      }
    }
    const gunler: GunSonucu[] = [];
    for (const t of tarihler(bas, son)) {
      if ((p.ise_giris && t < p.ise_giris) || (p.isten_cikis && t > p.isten_cikis)) continue;
      const pl = plan(p, t);
      gunler.push(
        gunHesapla(
          {
            tarih: t,
            mesai: pl.mesai !== null ? (tablolar.get(pl.mesai) ?? null) : null,
            tatil: pl.tatil !== null ? (tatiller.get(pl.tatil) ?? null) : null,
            izinler: izinMap.get(`${p.id}|${t}`) ?? [],
            okumalar: kovalar.get(t) ?? [],
          },
          alanlar,
          ayar,
          yuv,
        ),
      );
    }
    return { personel: p, gunler };
  });
}

/** Puantajı hesaplayıp kaydeder (DigiAccess "Puantaj → Hesapla") */
export function puantajKaydet(bas: string, son: string, filtre: PersonelFiltresi = {}): { personel: number; gun: number } {
  const sonuc = puantajHesapla(bas, son, filtre);
  const d = db();
  const sil = d.prepare(`DELETE FROM puantaj WHERE personel_id = ? AND tarih BETWEEN ? AND ?`);
  const ekle = d.prepare(
    `INSERT INTO puantaj (personel_id, tarih, mesai_tablo, tatil_tablo, durum, giris, cikis, okumalar, alanlar, gunler, gec, erken, eksik,
       devamsizlik, devamsiz_gun, gec_ceza, erken_ceza, eksik_ceza, devamsizlik_ceza, eksik_okuma)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  );
  let gun = 0;
  d.transaction(() => {
    for (const { personel: p, gunler } of sonuc) {
      sil.run(p.id, bas, son);
      for (const g of gunler) {
        ekle.run(
          p.id, g.tarih, g.mesaiTablo, g.tatilTablo, g.durum, g.giris, g.cikis, JSON.stringify(g.okumalar), JSON.stringify(g.alanlar),
          JSON.stringify(g.gunler), g.gec, g.erken, g.eksik, g.devamsizlik, g.devamsizGun, g.gecCeza, g.erkenCeza, g.eksikCeza,
          g.devamsizlikCeza, g.eksikOkuma ? 1 : 0,
        );
        gun++;
      }
    }
  })();
  return { personel: sonuc.length, gun };
}

interface PuantajSatiri {
  personel_id: number;
  tarih: string;
  mesai_tablo: number | null;
  tatil_tablo: number | null;
  durum: string | null;
  giris: number | null;
  cikis: number | null;
  okumalar: string | null;
  alanlar: string;
  gunler: string;
  gec: number;
  erken: number;
  eksik: number;
  devamsizlik: number;
  devamsiz_gun: number;
  gec_ceza: number;
  erken_ceza: number;
  eksik_ceza: number;
  devamsizlik_ceza: number;
  eksik_okuma: number;
  hesaplama: string;
}

function satirdanSonuc(r: PuantajSatiri): GunSonucu {
  return {
    tarih: r.tarih,
    mesaiTablo: r.mesai_tablo,
    tatilTablo: r.tatil_tablo,
    durum: r.durum ?? "",
    giris: r.giris,
    cikis: r.cikis,
    okumalar: JSON.parse(r.okumalar ?? "[]"),
    alanlar: JSON.parse(r.alanlar),
    gunler: JSON.parse(r.gunler),
    gec: r.gec,
    erken: r.erken,
    eksik: r.eksik,
    devamsizlik: r.devamsizlik,
    devamsizGun: r.devamsiz_gun,
    gecCeza: r.gec_ceza,
    erkenCeza: r.erken_ceza,
    eksikCeza: r.eksik_ceza,
    devamsizlikCeza: r.devamsizlik_ceza,
    eksikOkuma: !!r.eksik_okuma,
  };
}

/** Kaydedilmiş puantaj sonuçları (DigiAccess "Puantaj Sonuçları") */
export function puantajSonuclari(bas: string, son: string, filtre: PersonelFiltresi = {}): HesapSonucu[] {
  const personeller = personelListesi({ calisma: "hepsi", ...filtre, bas, son });
  const idler = personeller.map((p) => p.id);
  if (!idler.length) return [];
  const satirlar = db()
    .prepare(`SELECT * FROM puantaj WHERE tarih BETWEEN ? AND ? AND personel_id IN (${idler.join(",")}) ORDER BY tarih`)
    .all(bas, son) as PuantajSatiri[];
  const m = new Map<number, GunSonucu[]>();
  for (const r of satirlar) m.set(r.personel_id, [...(m.get(r.personel_id) ?? []), satirdanSonuc(r)]);
  return personeller.map((p) => ({ personel: p, gunler: m.get(p.id) ?? [] }));
}

export function sonHesaplama(): string | null {
  return (db().prepare(`SELECT MAX(hesaplama) m FROM puantaj`).get() as { m: string | null }).m;
}

/** Aralıkta hesaplanmamış gün sayısı (uyarı için) */
export function hesaplanmamisVarMi(bas: string, son: string): boolean {
  const r = db().prepare(`SELECT COUNT(*) n FROM puantaj WHERE tarih BETWEEN ? AND ?`).get(bas, son) as { n: number };
  return r.n === 0;
}

/** Kayıtlı puantaj güncel mi, eksik okuma var mı (bordro ve pusula uyarıları) */
export function puantajDurumu(bas: string, son: string, filtre: PersonelFiltresi = {}): PuantajDurumu {
  return puantajDurumuBul(puantajHesapla(bas, son, filtre), puantajSonuclari(bas, son, filtre), bugun());
}

export interface BordroSatiri {
  personel: PersonelSatiri;
  toplam: DonemToplami;
  ucret: UcretSonucu;
  /** `ucret.maasOdenen` içindeki bankaya yatan kısım (kuruş); kalanı elden ödenmiştir. BANKA kesinti türü varsa 0 (bkz. bankaKesinti) */
  bankaOdenen: number;
  /** Mali müşavir bordrosundan aktarılıp BANKA kesinti türüne (`avansTurleri`, `ucret.ekKesinti`) işlenen tutar (kuruş) */
  bankaKesinti: number;
  avansTurleri: Record<number, number>;
  eksikGunler: string;
  /** Eksik Günler raporu için ayrı listeler */
  eksikParcalar: EksikGunParcalari;
  /** Kaydedilmiş günlük puantaj (Mesai raporunun gün dökümü) */
  gunler: GunSonucu[];
}

/** Bankaya yatanların girildiği kesinti türü ("BANKA", eksi işaretli); yoksa null */
function bankaKesintiTuru(): number | null {
  const t = kazancKesintiTurleri().find((x) => x.isaret === "-" && x.ad.toLocaleUpperCase("tr-TR").includes("BANKA"));
  return t ? t.kod : null;
}

/** Dönem bordrosu (DigiAccess "Genel Maaş Bordrosu" / "Pusula") */
export function donemBordrosu(bas: string, son: string, filtre: PersonelFiltresi = {}): BordroSatiri[] {
  const alanlar = bordroAlanlari();
  const gruplar = new Map(calismaGruplari().map((g) => [g.kod, g]));
  const av = donemAvanslari(bas, son);
  const od = donemOdemeleri(bas, son);
  const ceza = cezaAyarlari();
  const bankaTuru = bankaKesintiTuru();
  // Bordro tarihleri bir Çalışma Dönemi ile birebir aynıysa o dönemin çalışma eksiği / fazlası uygulanır (grup başına)
  const donemFarki = new Map(donemler().filter((d) => d.baslangic === bas && d.bitis === son).map((d) => [d.grup, d]));
  return puantajSonuclari(bas, son, filtre).map(({ personel: p, gunler }) => {
    // DigiAccess aylık puantajı: bordro alanlarına ceza kesintileri işlenir, ücret bu dakikalardan hesaplanır
    const ham = donemTopla(gunler);
    let alanDk = cezaUygula(ham, ceza);
    // Ay 300 saate getirilir (31 gün: 10:00 düşülür, Şubat: eksik günler eklenir). DigiAccess gibi herkese uygulanır,
    // dönem içinde işe giren / işten çıkan personele de (kullanıcı kararı).
    const d = donemFarki.get(p.grup);
    let gunSay = ham.gunler;
    if (d) {
      const f = { eksikSure: d.eksik_sure ?? 0, eksikAlan: d.eksik_alan, fazlaSure: d.fazla_sure ?? 0, fazlaAlan: d.fazla_alan };
      alanDk = donemFarkiUygula(alanDk, f);
      // Gün de aynı düzeltmeyi alır ("SSK Günü"): 31 günlük ay 30 gün, Şubat 30 gün (DigiAccess UCRETLER.GUN1)
      gunSay = donemGunFarkiUygula(gunSay, { ...f, eksikGun: d.eksik_ssk ?? 0, fazlaGun: d.fazla_ssk ?? 0 });
    }
    const toplam = { ...ham, alanlar: alanDk, gunler: gunSay };
    const a = av.get(p.id);
    const o = od.get(p.id);
    // Aktarılan banka maaşı: DigiAccess'te bankaya yatan "BANKA" kesinti türüyle girilirdi; o tür varsa oraya işlenir
    // (bordroda BANKA sütunu, hakediş o kadar azalır). Yoksa ödenen maaşa eklenir. İkisinde de ödenecek aynıdır.
    const banka = o?.banka_odenen ?? 0;
    const bankaKesinti = bankaTuru !== null ? banka : 0;
    const turler = { ...(a?.turler ?? {}) };
    if (bankaKesinti) turler[bankaTuru!] = (turler[bankaTuru!] ?? 0) + bankaKesinti;
    const ucret = ucretHesapla(
      toplam,
      {
        maas: p.maas,
        saatUcreti: p.saat_ucreti,
        mesaiSaatUcreti: p.mesai_saat_ucreti,
        yol: p.yol_ucreti,
        yemek: p.yemek_ucreti,
        donemSaati: gruplar.get(p.grup ?? -1)?.donemSure ?? 18000,
        ekKazanc: a?.kazanc ?? 0,
        ekKesinti: (a?.kesinti ?? 0) + bankaKesinti,
        maasOdenen: (o?.maas_odenen ?? 0) + (banka - bankaKesinti),
        mesaiOdenen: o?.mesai_odenen ?? 0,
        devir: o?.devir ?? 0,
      },
      alanlar,
    );
    return { personel: p, toplam, ucret, bankaOdenen: banka - bankaKesinti, bankaKesinti, avansTurleri: turler, eksikGunler: eksikGunMetni(gunler), eksikParcalar: eksikGunParcalari(gunler), gunler };
  });
}
