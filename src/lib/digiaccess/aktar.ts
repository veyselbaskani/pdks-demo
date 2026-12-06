import "server-only";
import { demodaKapali } from "@/lib/demo";
import { ayarYaz, db } from "@/lib/db";
import { kartNoDuzelt } from "@/lib/pdks/hareketDosyasi";
import { DIGIACCESS_CIHAZ, DIGIACCESS_ELLE, digiAccessGunleriniUzlastir, elleDuzeltmeleriUzlastir } from "@/lib/veri/hareket";
import { bordroAlanlari, puantajTablolari, tatilTablolari } from "./donustur";
import { GdbOkuyucu, type Satir } from "./gdb";

export interface DigiAktarimSonucu {
  tablolar: Record<string, number>;
  hareketEklenen: number;
  hareketElle: number;
  hareketDuzeltilen: number;
  kullanicilar: string[];
  uyarilar: string[];
}

const s = (x: unknown) => (typeof x === "string" ? x.trim() : x == null ? "" : String(x));
const n = (x: unknown) => (typeof x === "number" ? x : null);
const bos = (x: unknown) => !s(x) || /^[.\s()-]*$/.test(s(x));
const metin = (x: unknown) => (bos(x) ? null : s(x));
const kurus = (x: unknown) => Math.round((n(x) ?? 0) * 100);
const saat = (dk: number) => `${String(Math.floor(dk / 60) % 24).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}`;

/**
 * DigiAccess veritabanındaki bütün tanımları, personeli, planları, giriş-çıkışları, izinleri,
 * ek kazanç/kesintileri ve ödemeleri aktarır. Aynı kodlu kayıtlar güncellenir.
 */
export function digiAccessAktar(veri: Buffer): DigiAktarimSonucu {
  demodaKapali("DigiAccess'ten veri aktarımı");
  const g = new GdbOkuyucu(veri);
  const d = db();
  const say: Record<string, number> = {};
  const uyarilar: string[] = [];
  const kaydet = (ad: string, k: number) => (say[ad] = (say[ad] ?? 0) + k);

  d.transaction(() => {
    // --- Çalışma sistemleri
    for (const [tablo, tur] of [["BOLUM", "bolum"], ["SERVIS", "servis"], ["DURUM", "durum"], ["GOREV", "gorev"]] as const) {
      d.prepare(`DELETE FROM tanim WHERE tur = ?`).run(tur);
      for (const r of g.tablo(tablo)) {
        if (bos(r.AD) || n(r.KOD) === null) continue;
        d.prepare(`INSERT OR REPLACE INTO tanim (tur, kod, ad) VALUES (?, ?, ?)`).run(tur, r.KOD, s(r.AD));
        kaydet("Tanım", 1);
      }
    }
    d.prepare(`DELETE FROM firma`).run();
    for (const r of g.tablo("FIRMA")) {
      if (n(r.KOD) === null) continue;
      d.prepare(`INSERT INTO firma (kod, ad, adres, tel1, tel2, fax, il, ilce, ssk_no, varsayilan) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
        r.KOD, s(r.AD) || "Firma", metin(r.ADRES), metin(r.TEL1), metin(r.TEL2), metin(r.FAX), metin(r.IL), metin(r.ILCE), metin(r.SSK), s(r.AKTIF) === "1" ? 1 : 0,
      );
      kaydet("Firma", 1);
    }

    // --- Bordro alanları, tatil ve mesai tabloları
    d.prepare(`DELETE FROM bordro_alani`).run();
    for (const a of bordroAlanlari(g)) {
      d.prepare(`INSERT INTO bordro_alani (kod, ad, kisa_ad, tur, katsayi, calisma_alani) VALUES (?,?,?,?,?,?)`).run(a.kod, a.ad, a.kisaAd, a.tur, a.katsayi, a.tur === "M" ? 2 : 1);
      kaydet("Bordro alanı", 1);
    }
    d.prepare(`DELETE FROM tatil_tablosu`).run();
    for (const t of tatilTablolari(g)) {
      d.prepare(`INSERT INTO tatil_tablosu (kod, ad, hakedilen, bordro_alani, ssk_gun, hesap_turu) VALUES (?,?,?,?,?,?)`).run(t.kod, t.ad, t.hakedilen, t.bordroAlani, t.sskGun, t.hesapTuru);
      kaydet("Tatil tablosu", 1);
    }
    d.prepare(`DELETE FROM puantaj_tablosu`).run();
    for (const t of puantajTablolari(g)) {
      d.prepare(
        `INSERT INTO puantaj_tablosu (kod, ad, giris, gec_gelme_tol, erken_gelme_tol, cikis, erken_cikma_tol, gec_cikma_tol, gun_donum, gun_bitis,
           calisilmasi_gereken, devamsizlik_ceza, gec_ceza, eksik_ceza, erken_ceza, dilimler, molalar)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(
        t.kod, t.ad, t.giris, t.gecGelmeTol, t.erkenGelmeTol, t.cikis, t.erkenCikmaTol, t.gecCikmaTol, t.gunDonum, t.gunBitis,
        t.calisilmasiGereken, t.devamsizlikCeza, t.gecCeza, t.eksikCeza, t.erkenCeza, JSON.stringify(t.dilimler), JSON.stringify(t.molalar),
      );
      kaydet("Günlük çalışma saati tablosu", 1);
    }

    // --- Çalışma grupları ve yıllık plan
    d.prepare(`DELETE FROM calisma_grubu`).run();
    for (const r of g.tablo("GRUP")) {
      const alt = [1, 2, 3, 4, 5]
        .map((i) => ({ ad: s(r[`VAD${i}`]), giris: n(r[`BASSAAT${i}`]), cikis: n(r[`BITSAAT${i}`]), gunDonum: n(r[`GDSAAT${i}`]) }))
        .filter((a) => a.ad || (a.giris !== null && a.giris >= 0));
      d.prepare(`INSERT INTO calisma_grubu (kod, ad, alt_gruplar, gunluk_sure, donem_sure, terminal_kod) VALUES (?,?,?,?,?,?)`).run(
        r.KOD, s(r.AD), JSON.stringify(alt), n(r.GSAAT) ?? 0, n(r.TSAAT) ?? 0, metin(r.MKOD),
      );
      kaydet("Çalışma grubu", 1);
    }
    d.prepare(`DELETE FROM plan_mesai`).run();
    for (const r of g.tablo("PLANA")) {
      d.prepare(`INSERT OR REPLACE INTO plan_mesai (grup, alt_grup, tarih, tablo) VALUES (?,?,?,?)`).run(r.GKOD, n(r.AGKOD) ?? 1, r.TARIH, r.MTKOD);
      kaydet("Yıllık plan (mesai)", 1);
    }
    d.prepare(`DELETE FROM plan_tatil`).run();
    for (const r of g.tablo("PLANG")) {
      d.prepare(`INSERT OR REPLACE INTO plan_tatil (grup, tarih, tablo) VALUES (?,?,?)`).run(r.GKOD, r.TARIH, r.TTKOD);
      kaydet("Yıllık plan (tatil)", 1);
    }
    d.prepare(`DELETE FROM donem`).run();
    for (const r of g.tablo("DONEM")) {
      d.prepare(
        `INSERT INTO donem (kod, ad, grup, baslangic, bitis, eksik_sure, eksik_ssk, eksik_alan, fazla_sure, fazla_ssk, fazla_alan) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      ).run(r.KOD, s(r.AD), n(r.GRUP), r.BASTAR, r.BITTAR, n(r.ACESAAT), n(r.SSKACE), n(r.EBALAN), n(r.ACFSAAT), n(r.SSKACF), n(r.CBALAN));
      kaydet("Dönem", 1);
    }
    // Kayıtlar türlere bağlı olduğu için önce ek kazanç/kesinti kayıtları silinir (aşağıda yeniden aktarılır)
    d.prepare(`DELETE FROM avans`).run();
    d.prepare(`DELETE FROM kazanc_kesinti_turu`).run();
    for (const r of g.tablo("AVTUR")) {
      d.prepare(`INSERT INTO kazanc_kesinti_turu (kod, ad, isaret) VALUES (?,?,?)`).run(r.KOD, s(r.TUR), s(r.ISARET) === "+" ? "+" : "-");
      kaydet("Kazanç/kesinti türü", 1);
    }
    for (const r of g.tablo("MKART")) {
      if (bos(r.KART)) continue;
      d.prepare(
        `INSERT OR REPLACE INTO ozel_kart (kart_no, tur, bordro_alani, mazeret, maks_sure, ucretli, tam_gun, oto_cikis, bolum, tolerans) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      ).run(kartNoDuzelt(s(r.KART)), s(r.KTUR) === "1" ? "gecis" : "izin", n(r.ALAN), metin(r.MAZERET), n(r.MAK), s(r.ITIP) === "1" ? 0 : 1, s(r.ITUR) === "1" ? 0 : 1, s(r.CIKIS) === "1" ? 1 : 0, n(r.ALAN), n(r.TOLERANS));
      kaydet("Özel kart", 1);
    }
    d.prepare(`DELETE FROM saat_yuvarlama`).run();
    for (const r of g.tablo("SAATYUV")) {
      d.prepare(`INSERT INTO saat_yuvarlama (bas, bit, yeni, tur) VALUES (?,?,?,?)`).run(r.DAKBAS, r.DAKBIT, r.DEGBASDAK, s(r.TUR) === "C" ? "cikis" : "giris");
      kaydet("Saat yuvarlama", 1);
    }
    // Ceza kesintileri (GCEZA: tek satır; 0 = alan seçilmemiş)
    const gc = g.tablo("GCEZA")[0];
    if (gc) {
      const alanlar = [["ceza_alani_1", "KESAL1"], ["ceza_alani_2", "KESAL2"], ["ceza_alani_3", "KESAL3"], ["devamsizlik_alani", "DEVKESAL"], ["ceza_ekleme_alani", "EKAL"]];
      for (const [ayar, sutun] of alanlar) ayarYaz(ayar, n(gc[sutun]) ? String(gc[sutun]) : "");
      ayarYaz("ceza_alani", "");
      kaydet("Ceza kesintileri", 1);
    }

    // --- Personel
    const bugun = new Date().toISOString().slice(0, 10);
    for (const r of g.tablo("KIMLIK")) {
      if (bos(r.PKNO) || bos(r.AD)) continue;
      const kart = kartNoDuzelt(s(r.PKNO));
      const v: Record<string, unknown> = {
        kart_no: kart, sicil_no: metin(r.SICILNO), ad: s(r.AD), soyad: s(r.SOYAD), grup: n(r.GRUP), bolum: n(r.BOLUM), servis: n(r.SERVIS),
        durum: n(r.DURUM), gorev: n(r.GOREV), firma: n(r.SIRKET), ise_giris: r.IGTARIH,
        // DigiAccess'te ileri tarihli çıkış (sözleşme bitişi) personeli bugünden ayrılmış saymaz
        isten_cikis: r.ICTARIH, cikis_sebebi: metin(r.ICIKSEBEB),
        maas: kurus(r.MAAS), eski_maas: kurus(r.EMAAS), saat_ucreti: kurus(r.NSUCRET), mesai_saat_ucreti: kurus(r.MSUCRET),
        yol_ucreti: kurus(r.GYUCRET), yemek_ucreti: kurus(r.GYEMUCRET),
        tc_kimlik: metin(r.UKNO), nufus_il: metin(r.IL), nufus_ilce: metin(r.ILCE), dogum_tarihi: r.DTARIH, dogum_yeri: metin(r.DYER),
        baba_adi: metin(r.BABAAD), ana_adi: metin(r.ANAAD), medeni_hal: metin(r.MEDHAL), uyruk: metin(r.UYRUK), cinsiyet: metin(r.CINSIYET),
        kan_grubu: metin(r.KGB), cilt_no: metin(r.CILTNO), sayfa_no: metin(r.SAYFANO), kayit_no: metin(r.KAYITNO), kutuk_sira_no: metin(r.KSIRANO),
        nc_verildigi_yer: metin(r.VYER), nc_verilis_tarihi: r.NCVTAR, nc_verilis_nedeni: metin(r.NCVNED),
        es_durumu: n(r.ESDRM) === 1 ? "Çalışıyor" : n(r.ESDRM) === 0 ? "Çalışmıyor" : null,
        vergi_no: metin(r.VKNO), sgk_no: metin(r.SSKNO), askerlik: metin(r.ASDURUM), egitim: metin(r.EGTDURUM), yabanci_dil: metin(r.YDIL),
        uzmanlik: metin(r.UALAN), ehliyet_sinif: metin(r.ESINIF), ehliyet_il_ilce: metin(r.EVILILCE), ehliyet_belge_no: metin(r.EBELGENO),
        ehliyet_tarih: r.EVTAR, kullandigi_cihaz: metin(r.EKC), banka_hesap: metin(r.BHNO), elbise_no: metin(r.ELBNO), ayakkabi_no: metin(r.AYNO),
        kullandigi_izin: n(r.KULIZIN), cocuk_sayisi: n(r.CCKSAY), ev_tel: metin(r.EVTEL), cep_tel: metin(r.GSM), adres: metin(r.ADRES),
      };
      void bugun;
      const alanlar = Object.keys(v);
      const var_ = d.prepare(`SELECT id FROM personel WHERE kart_no = ?`).get(kart) as { id: number } | undefined;
      if (var_) d.prepare(`UPDATE personel SET ${alanlar.map((a) => `${a} = ?`).join(", ")} WHERE id = ?`).run(...alanlar.map((a) => v[a] ?? null), var_.id);
      else d.prepare(`INSERT INTO personel (${alanlar.join(", ")}) VALUES (${alanlar.map(() => "?").join(", ")})`).run(...alanlar.map((a) => v[a] ?? null));
      kaydet("Personel", 1);
    }

    // --- Personele bağlı kayıtlar
    const pid = (pk: unknown) => (d.prepare(`SELECT id FROM personel WHERE kart_no = ?`).get(kartNoDuzelt(s(pk))) as { id: number } | undefined)?.id;
    d.prepare(`DELETE FROM avans`).run();
    for (const r of g.tablo("AVANS")) {
      const id = pid(r.PKNO);
      const tarih = s(r.TARIH) || s(r.VTARIH);
      if (!id || !tarih || !n(r.MIKTAR)) continue;
      d.prepare(`INSERT INTO avans (personel_id, islem_tarihi, verilis_tarihi, tur, tutar, aciklama) VALUES (?,?,?,?,?,?)`).run(
        id, tarih, metin(r.VTARIH), n(r.TURKOD) ?? 1, Math.abs(kurus(r.MIKTAR)), `DigiAccess #${r.KOD}`,
      );
      kaydet("Ek kazanç/kesinti", 1);
    }
    d.prepare(`DELETE FROM izin`).run();
    for (const r of g.tablo("OZELIZIN")) {
      const id = pid(r.PKNO);
      if (!id || !r.TARIH) continue;
      d.prepare(`INSERT INTO izin (personel_id, tarih, ucretli, saatlik, bas, bit, sure, bordro_alani, mazeret, oto_cikis) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(
        id, r.TARIH, s(r.TIP) === "Ücretsiz" ? 0 : 1, n(r.BASDAKIKA) !== null ? 1 : 0, n(r.BASDAKIKA), n(r.BITDAKIKA), n(r.SUREDAKIKA) ?? 0,
        n(r.EBALAN), metin(r.MAZERET), s(r.OTOCIK) === "1" ? 1 : 0,
      );
      kaydet("İzin", 1);
    }
    // Mali müşavir bordrosundan aktarılan banka ödemeleri DigiAccess'te yok; yeniden aktarımda korunur
    const bankaOdemeleri = d
      .prepare(`SELECT personel_id, baslangic, bitis, banka_odenen, banka_tarihi FROM odeme WHERE banka_odenen <> 0`)
      .all() as { personel_id: number; baslangic: string; bitis: string; banka_odenen: number; banka_tarihi: string | null }[];
    d.prepare(`DELETE FROM odeme`).run();
    for (const r of g.tablo("ODEME")) {
      const id = pid(r.PKNO);
      if (!id) continue;
      d.prepare(`INSERT INTO odeme (personel_id, baslangic, bitis, maas_odenen, maas_tarihi, mesai_odenen, mesai_tarihi) VALUES (?,?,?,?,?,?,?)`).run(
        id, r.BASTAR, r.BITTAR, kurus(r.NODENEN), r.NOTARIH, kurus(r.FMODENEN), r.FMOTARIH,
      );
      kaydet("Ödeme", 1);
    }
    for (const b of bankaOdemeleri) {
      if (!d.prepare(`SELECT 1 FROM personel WHERE id = ?`).get(b.personel_id)) continue;
      const g2 = d.prepare(`UPDATE odeme SET banka_odenen = ?, banka_tarihi = ? WHERE personel_id = ? AND baslangic = ? AND bitis = ?`).run(b.banka_odenen, b.banka_tarihi, b.personel_id, b.baslangic, b.bitis);
      if (!g2.changes) d.prepare(`INSERT INTO odeme (personel_id, baslangic, bitis, banka_odenen, banka_tarihi) VALUES (?,?,?,?,?)`).run(b.personel_id, b.baslangic, b.bitis, b.banka_odenen, b.banka_tarihi);
    }
    for (const tablo of ["PERPLANMES", "PERPLANTAT"] as const) {
      for (const r of g.tablo(tablo)) {
        const id = pid(r.PKNO);
        if (!id) continue;
        const kod = tablo === "PERPLANMES" ? r.MESAIKOD : r.TATILKOD;
        d.prepare(`INSERT OR REPLACE INTO ${tablo === "PERPLANMES" ? "personel_plan_mesai" : "personel_plan_tatil"} (personel_id, tarih, tablo) VALUES (?,?,?)`).run(id, r.TARIH, kod);
        kaydet("Süreli personel kaydırma", 1);
      }
    }
  })();

  // --- Giriş-çıkışlar (DigiAccess GIRCIK): cihaz okumaları ve "E" işaretli elle düzeltmeler
  const ekle = d.prepare(`INSERT OR IGNORE INTO hareket (kart_no, zaman, cihaz_no, kaynak, aciklama) VALUES (?, ?, ?, ?, ?)`);
  let hareketEklenen = 0;
  let hareketElle = 0;
  let hareketDuzeltilen = 0;
  d.transaction(() => {
    const elleler: [string, string][] = [];
    for (const r of g.tablo("GIRCIK") as Satir[]) {
      if (bos(r.PKNO)) continue;
      const kart = kartNoDuzelt(s(r.PKNO));
      const cihaz = s(r.MKOD).split(",")[0]?.padStart(3, "0") || null;
      for (const [tarih, dk, tur] of [
        [r.GTARIH, r.GDAKIKA, r.GTUR],
        [r.CTARIH, r.CDAKIKA, r.CTUR],
      ] as const) {
        if (!tarih || typeof dk !== "number" || dk < 0 || dk >= 1440) continue;
        const zaman = `${tarih} ${saat(dk)}:00`;
        if (s(tur).toUpperCase() === "E") elleler.push([kart, zaman]);
        else hareketEklenen += ekle.run(kart, zaman, cihaz, "cihaz", DIGIACCESS_CIHAZ).changes;
      }
    }
    for (const [kart, zaman] of elleler) hareketElle += ekle.run(kart, zaman, null, "elle", DIGIACCESS_ELLE).changes;
    hareketDuzeltilen = elleDuzeltmeleriUzlastir() + digiAccessGunleriniUzlastir();
  })();

  const kullanicilar = g.tablo("KULLANICI").map((r) => s(r.KAD)).filter(Boolean);
  if (kullanicilar.length) ayarYaz("digiaccess_kullanicilari", JSON.stringify(kullanicilar));
  ayarYaz("mesai_yuvarlama", "10");
  ayarYaz("tekrar_tolerans", "5");
  uyarilar.push("Personel fotoğrafları aktarılmadı; personel kartından yeniden yüklenebilir.");
  return { tablolar: say, hareketEklenen, hareketElle, hareketDuzeltilen, kullanicilar, uyarilar };
}
