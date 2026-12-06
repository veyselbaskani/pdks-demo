/**
 * Veritabanı şeması. DigiAccess'in veri yapısını birebir karşılar.
 * Her sürüm bir öncekinin üzerine uygulanır; değişiklik gerekirse listenin sonuna yeni sürüm eklenir.
 * Para alanları kuruş (tamsayı), süreler dakika, tarihler "YYYY-MM-DD",
 * zamanlar "YYYY-MM-DD HH:MM:SS" (yerel saat) olarak tutulur.
 */
export const GOCLER: string[] = [
  /* sql */ `
  CREATE TABLE ayar (
    anahtar TEXT PRIMARY KEY,
    deger   TEXT NOT NULL
  );

  -- Kullanıcılar ve DigiAccess'teki 12 yetki
  CREATE TABLE kullanici (
    id             INTEGER PRIMARY KEY,
    kullanici_adi  TEXT NOT NULL UNIQUE COLLATE NOCASE,
    ad_soyad       TEXT NOT NULL,
    sifre_ozeti    TEXT NOT NULL,
    rol            TEXT NOT NULL CHECK (rol IN ('yonetici','kullanici','izleyici')),
    yetkiler       TEXT NOT NULL DEFAULT '{}',
    aktif          INTEGER NOT NULL DEFAULT 1,
    son_giris      TEXT,
    olusturma      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE oturum (
    belirtec     TEXT PRIMARY KEY,
    kullanici_id INTEGER NOT NULL REFERENCES kullanici(id) ON DELETE CASCADE,
    bitis        TEXT NOT NULL,
    ip           TEXT
  );

  CREATE TABLE islem_kaydi (
    id           INTEGER PRIMARY KEY,
    zaman        TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    kullanici_id INTEGER REFERENCES kullanici(id) ON DELETE SET NULL,
    tur          TEXT NOT NULL DEFAULT 'genel',
    islem        TEXT NOT NULL,
    detay        TEXT
  );
  CREATE INDEX islem_kaydi_zaman ON islem_kaydi(zaman);

  -- Firma bilgileri
  CREATE TABLE firma (
    kod        INTEGER PRIMARY KEY,
    ad         TEXT NOT NULL,
    adres      TEXT,
    tel1       TEXT,
    tel2       TEXT,
    fax        TEXT,
    il         TEXT,
    ilce       TEXT,
    ssk_no     TEXT,
    varsayilan INTEGER NOT NULL DEFAULT 0
  );

  -- Bölüm, servis, durum, görev tanımları (Çalışma Sistemleri)
  CREATE TABLE tanim (
    tur TEXT NOT NULL CHECK (tur IN ('bolum','servis','durum','gorev')),
    kod INTEGER NOT NULL,
    ad  TEXT NOT NULL,
    PRIMARY KEY (tur, kod)
  );

  -- Bordro alanları: N = normal çalışma, M = fazla mesai, B = bilgi (ücrete girmez)
  CREATE TABLE bordro_alani (
    kod           INTEGER PRIMARY KEY,
    ad            TEXT NOT NULL,
    kisa_ad       TEXT NOT NULL,
    tur           TEXT NOT NULL CHECK (tur IN ('N','M','B')),
    katsayi       INTEGER NOT NULL DEFAULT 0,  -- yüzde: %50 mesai için 50
    calisma_alani INTEGER NOT NULL DEFAULT 1   -- 1 normal çalışma, 2 fazla mesai
  );

  -- Günlük Çalışma Saatleri (puantaj / mesai tabloları). Saatler gün başından dakika; 24:00 sonrası 1440+.
  CREATE TABLE puantaj_tablosu (
    kod                  INTEGER PRIMARY KEY,
    ad                   TEXT NOT NULL,
    giris                INTEGER,        -- İçeri giriş saati
    gec_gelme_tol        INTEGER,        -- Bu saate kadar gelen geç sayılmaz
    erken_gelme_tol      INTEGER,        -- Erken gelme toleransı
    cikis                INTEGER,        -- Dışarı çıkış saati
    erken_cikma_tol      INTEGER,        -- Bu saatten sonra çıkan erken sayılmaz
    gec_cikma_tol        INTEGER,        -- Bu saate kadar çıkan mesaiye kalmış sayılmaz
    gun_donum            INTEGER,        -- Günün başladığı saat
    gun_bitis            INTEGER,        -- Günün bittiği saat
    calisilmasi_gereken  INTEGER NOT NULL DEFAULT 0, -- dakika; gelmezse devamsızlık
    devamsizlik_ceza     INTEGER NOT NULL DEFAULT 0, -- dakika
    gec_ceza             INTEGER NOT NULL DEFAULT 0, -- %
    eksik_ceza           INTEGER NOT NULL DEFAULT 0, -- %
    erken_ceza           INTEGER NOT NULL DEFAULT 0, -- %
    dilimler             TEXT NOT NULL DEFAULT '[]', -- [{alan, bas, bit, min, mak}] en çok 6
    molalar              TEXT NOT NULL DEFAULT '[]', -- [{ad, bas, bit}] en çok 8
    sonraki_gune_say     INTEGER NOT NULL DEFAULT 0,
    once_normal          INTEGER NOT NULL DEFAULT 0,
    ssk_alani            INTEGER,
    ssk_sure             INTEGER
  );

  -- Tatil ve izin tabloları
  CREATE TABLE tatil_tablosu (
    kod           INTEGER PRIMARY KEY,
    ad            TEXT NOT NULL,
    hakedilen     INTEGER NOT NULL DEFAULT 0,  -- dakika
    bordro_alani  INTEGER,
    ssk_gun       INTEGER NOT NULL DEFAULT 0,
    -- 1: çalışmasını görme, yalnız tatil hakkını ver  2: tatil hakkı + plana uygun çalışma
    -- 3: tatil hakkını görme, yalnız çalışmasını ver   4: çalışmışsa plana uygun tatilini de ver
    hesap_turu    INTEGER NOT NULL DEFAULT 2
  );

  -- Çalışma grupları (5 alt gruba kadar)
  CREATE TABLE calisma_grubu (
    kod           INTEGER PRIMARY KEY,
    ad            TEXT NOT NULL,
    alt_gruplar   TEXT NOT NULL DEFAULT '[]',  -- [{ad, giris, cikis, gun_donum}]
    gunluk_sure   INTEGER NOT NULL DEFAULT 0,  -- dakika
    donem_sure    INTEGER NOT NULL DEFAULT 0,  -- dakika (saat ücreti = maaş / dönem saati)
    terminal_kod  TEXT
  );

  -- Yıllık çalışma planı: grubun her günü için mesai tablosu ve tatil tablosu
  CREATE TABLE plan_mesai (
    grup     INTEGER NOT NULL,
    alt_grup INTEGER NOT NULL DEFAULT 1,
    tarih    TEXT NOT NULL,
    tablo    INTEGER NOT NULL,
    PRIMARY KEY (grup, alt_grup, tarih)
  );
  CREATE TABLE plan_tatil (
    grup  INTEGER NOT NULL,
    tarih TEXT NOT NULL,
    tablo INTEGER NOT NULL,
    PRIMARY KEY (grup, tarih)
  );

  -- Dönemler
  CREATE TABLE donem (
    kod        INTEGER PRIMARY KEY,
    ad         TEXT NOT NULL,
    grup       INTEGER,
    baslangic  TEXT NOT NULL,
    bitis      TEXT NOT NULL,
    eksik_sure INTEGER, eksik_ssk INTEGER, eksik_alan INTEGER,
    fazla_sure INTEGER, fazla_ssk INTEGER, fazla_alan INTEGER
  );

  CREATE TABLE personel (
    id                INTEGER PRIMARY KEY,
    kart_no           TEXT NOT NULL UNIQUE,   -- cihazdaki numara, 6 hane (DigiAccess'te 5 hane)
    sicil_no          TEXT,
    ad                TEXT NOT NULL,
    soyad             TEXT NOT NULL DEFAULT '',
    grup              INTEGER,
    alt_grup          INTEGER NOT NULL DEFAULT 1,
    bolum             INTEGER,
    servis            INTEGER,
    durum             INTEGER,
    gorev             INTEGER,
    firma             INTEGER,
    ise_giris         TEXT,
    isten_cikis       TEXT,
    cikis_sebebi      TEXT,
    maas              INTEGER NOT NULL DEFAULT 0,  -- kuruş
    eski_maas         INTEGER NOT NULL DEFAULT 0,
    saat_ucreti       INTEGER NOT NULL DEFAULT 0,  -- kuruş; boşsa maaş / dönem saati
    mesai_saat_ucreti INTEGER NOT NULL DEFAULT 0,
    yol_ucreti        INTEGER NOT NULL DEFAULT 0,  -- günlük
    yemek_ucreti      INTEGER NOT NULL DEFAULT 0,  -- günlük
    -- Kimlik bilgileri
    tc_kimlik TEXT, nufus_il TEXT, nufus_ilce TEXT, dogum_tarihi TEXT, dogum_yeri TEXT,
    baba_adi TEXT, ana_adi TEXT, medeni_hal TEXT, uyruk TEXT, cinsiyet TEXT, kan_grubu TEXT,
    cilt_no TEXT, sayfa_no TEXT, kayit_no TEXT, kutuk_sira_no TEXT,
    nc_verildigi_yer TEXT, nc_verilis_tarihi TEXT, nc_verilis_nedeni TEXT, es_durumu TEXT,
    -- Kişisel bilgiler
    vergi_no TEXT, sgk_no TEXT, askerlik TEXT, egitim TEXT, yabanci_dil TEXT, uzmanlik TEXT,
    ehliyet_sinif TEXT, ehliyet_il_ilce TEXT, ehliyet_belge_no TEXT, ehliyet_tarih TEXT,
    kullandigi_cihaz TEXT, banka_hesap TEXT, elbise_no TEXT, ayakkabi_no TEXT,
    kullandigi_izin INTEGER, cocuk_sayisi INTEGER, ev_tel TEXT, cep_tel TEXT, adres TEXT,
    resim BLOB,
    olusturma TEXT NOT NULL DEFAULT (datetime('now','localtime'))
  );

  -- Süreli personel kaydırma: personele özel mesai / tatil tablosu
  CREATE TABLE personel_plan_mesai (
    personel_id INTEGER NOT NULL REFERENCES personel(id) ON DELETE CASCADE,
    tarih TEXT NOT NULL, tablo INTEGER NOT NULL,
    PRIMARY KEY (personel_id, tarih)
  );
  CREATE TABLE personel_plan_tatil (
    personel_id INTEGER NOT NULL REFERENCES personel(id) ON DELETE CASCADE,
    tarih TEXT NOT NULL, tablo INTEGER NOT NULL,
    PRIMARY KEY (personel_id, tarih)
  );

  -- Terminal (cihaz) okumaları. Aynı kart + aynı saniye bir kez saklanır.
  CREATE TABLE hareket (
    id           INTEGER PRIMARY KEY,
    kart_no      TEXT NOT NULL,
    zaman        TEXT NOT NULL,
    cihaz_no     TEXT,
    kaynak       TEXT NOT NULL DEFAULT 'cihaz' CHECK (kaynak IN ('cihaz','elle')),
    silindi      INTEGER NOT NULL DEFAULT 0,
    aciklama     TEXT,
    aktarim_id   INTEGER,
    kullanici_id INTEGER REFERENCES kullanici(id) ON DELETE SET NULL,
    UNIQUE (kart_no, zaman)
  );
  CREATE INDEX hareket_zaman ON hareket(zaman);

  CREATE TABLE aktarim (
    id           INTEGER PRIMARY KEY,
    zaman        TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    kaynak       TEXT NOT NULL,
    dosya        TEXT,
    toplam       INTEGER NOT NULL DEFAULT 0,
    eklenen      INTEGER NOT NULL DEFAULT 0,
    tekrar       INTEGER NOT NULL DEFAULT 0,
    tanimsiz     INTEGER NOT NULL DEFAULT 0,
    hatali       INTEGER NOT NULL DEFAULT 0,
    hatalar      TEXT,
    kullanici_id INTEGER REFERENCES kullanici(id) ON DELETE SET NULL
  );

  -- Ek kazanç ve kesinti türleri
  CREATE TABLE kazanc_kesinti_turu (
    kod    INTEGER PRIMARY KEY,
    ad     TEXT NOT NULL,
    isaret TEXT NOT NULL CHECK (isaret IN ('+','-'))
  );

  CREATE TABLE avans (
    id             INTEGER PRIMARY KEY,
    personel_id    INTEGER NOT NULL REFERENCES personel(id) ON DELETE CASCADE,
    islem_tarihi   TEXT NOT NULL,   -- hangi dönemin bordrosuna girdiği
    verilis_tarihi TEXT,
    tur            INTEGER NOT NULL REFERENCES kazanc_kesinti_turu(kod),
    tutar          INTEGER NOT NULL, -- kuruş, her zaman pozitif; işaret türden gelir
    aciklama       TEXT
  );
  CREATE INDEX avans_p ON avans(personel_id, islem_tarihi);

  -- İzinler (günlük kayıt; saatlik veya tam gün)
  CREATE TABLE izin (
    id           INTEGER PRIMARY KEY,
    personel_id  INTEGER NOT NULL REFERENCES personel(id) ON DELETE CASCADE,
    tarih        TEXT NOT NULL,
    ucretli      INTEGER NOT NULL DEFAULT 1,
    saatlik      INTEGER NOT NULL DEFAULT 0,
    bas          INTEGER,
    bit          INTEGER,
    sure         INTEGER NOT NULL DEFAULT 0,  -- hak edilen süre (dakika)
    bordro_alani INTEGER,
    mazeret      TEXT,
    oto_cikis    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX izin_p ON izin(personel_id, tarih);

  -- Özel geçiş kartları (mazeret / izin kartı, bölümler arası geçiş kartı)
  CREATE TABLE ozel_kart (
    kart_no      TEXT PRIMARY KEY,
    tur          TEXT NOT NULL CHECK (tur IN ('izin','gecis')),
    bordro_alani INTEGER,
    mazeret      TEXT,
    maks_sure    INTEGER,
    ucretli      INTEGER NOT NULL DEFAULT 1,
    tam_gun      INTEGER NOT NULL DEFAULT 1,
    oto_cikis    INTEGER NOT NULL DEFAULT 0,
    bolum        INTEGER,
    tolerans     INTEGER
  );

  -- Maaş ve mesai ödemeleri
  CREATE TABLE odeme (
    id            INTEGER PRIMARY KEY,
    personel_id   INTEGER NOT NULL REFERENCES personel(id) ON DELETE CASCADE,
    baslangic     TEXT NOT NULL,
    bitis         TEXT NOT NULL,
    maas_odenen   INTEGER NOT NULL DEFAULT 0,
    maas_tarihi   TEXT,
    mesai_odenen  INTEGER NOT NULL DEFAULT 0,
    mesai_tarihi  TEXT,
    devir         INTEGER NOT NULL DEFAULT 0
  );

  -- Giriş-çıkış saat yuvarlamaları
  CREATE TABLE saat_yuvarlama (
    id        INTEGER PRIMARY KEY,
    bas       INTEGER NOT NULL,
    bit       INTEGER NOT NULL,
    yeni      INTEGER NOT NULL,
    tur       TEXT NOT NULL CHECK (tur IN ('giris','cikis'))
  );

  -- Hesaplanmış günlük puantaj (Puantaj → Hesapla)
  CREATE TABLE puantaj (
    personel_id INTEGER NOT NULL REFERENCES personel(id) ON DELETE CASCADE,
    tarih       TEXT NOT NULL,
    mesai_tablo INTEGER,
    tatil_tablo INTEGER,
    durum       TEXT,             -- Devamsız, tatil adı, izin mazereti…
    giris       INTEGER,          -- dakika (gün başından)
    cikis       INTEGER,
    okumalar    TEXT,             -- JSON epoch dakikaları
    alanlar     TEXT NOT NULL,    -- JSON {bordroAlani: dakika}
    gunler      TEXT NOT NULL,    -- JSON {bordroAlani: gün}
    gec INTEGER NOT NULL DEFAULT 0,
    erken INTEGER NOT NULL DEFAULT 0,
    eksik INTEGER NOT NULL DEFAULT 0,
    devamsizlik INTEGER NOT NULL DEFAULT 0,
    devamsiz_gun INTEGER NOT NULL DEFAULT 0,
    gec_ceza INTEGER NOT NULL DEFAULT 0,
    erken_ceza INTEGER NOT NULL DEFAULT 0,
    eksik_ceza INTEGER NOT NULL DEFAULT 0,
    devamsizlik_ceza INTEGER NOT NULL DEFAULT 0,
    ssk_gun INTEGER NOT NULL DEFAULT 0,
    eksik_okuma INTEGER NOT NULL DEFAULT 0,
    hesaplama TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    PRIMARY KEY (personel_id, tarih)
  );
  CREATE INDEX puantaj_tarih ON puantaj(tarih);

  -- Cihazlar ve aktarım ajanına gönderilen komutlar
  CREATE TABLE cihaz (
    no          INTEGER PRIMARY KEY,
    ad          TEXT NOT NULL,
    makine_no   INTEGER NOT NULL DEFAULT 1,
    baglanti    TEXT NOT NULL DEFAULT 'tcp' CHECK (baglanti IN ('tcp','seri','usb')),
    ip          TEXT,
    port        INTEGER NOT NULL DEFAULT 5005,
    parola      INTEGER NOT NULL DEFAULT 0,
    com_port    INTEGER,
    yon         TEXT NOT NULL DEFAULT 'karisik' CHECK (yon IN ('karisik','giris','cikis')),
    aciklama    TEXT,
    son_aktarim TEXT,
    durum       TEXT
  );
  CREATE TABLE ajan_komut (
    id        INTEGER PRIMARY KEY,
    zaman     TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    komut     TEXT NOT NULL,
    cihaz_no  INTEGER,
    parametre TEXT,
    durum     TEXT NOT NULL DEFAULT 'bekliyor' CHECK (durum IN ('bekliyor','calisiyor','tamam','hata')),
    sonuc     TEXT,
    bitis     TEXT,
    kullanici_id INTEGER REFERENCES kullanici(id) ON DELETE SET NULL
  );

  -- Kapatılan aylar
  CREATE TABLE kilitli_donem (
    ay           TEXT PRIMARY KEY,
    kapanma      TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    kullanici_id INTEGER REFERENCES kullanici(id) ON DELETE SET NULL
  );
  `,
  /* sql */ `
  -- Yıllık izin bakiyesine elle eklenen/düşülen gün (kayıtlı olmayan geçmiş izinler, devreden hak)
  ALTER TABLE personel ADD COLUMN izin_duzeltme REAL NOT NULL DEFAULT 0;
  `,
  /* sql */ `
  -- Mali müşavir bordrosundan (Excel) aktarılan, bankaya yatan net maaş. Elle girilen maaş ödemesinden (maas_odenen)
  -- ayrı tutulur; yeniden aktarım yalnız bunu değiştirir. Hesapta ikisi birlikte "Ödenen Maaş" olarak düşülür.
  ALTER TABLE odeme ADD COLUMN banka_odenen INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE odeme ADD COLUMN banka_tarihi TEXT;
  -- Mali müşavir bordrosundaki kişinin (TCKN, yoksa resmî adı) hangi personel olduğu; bir kez seçilir, sonraki aylarda hatırlanır
  CREATE TABLE banka_eslesme (
    anahtar     TEXT PRIMARY KEY,
    personel_id INTEGER NOT NULL REFERENCES personel(id) ON DELETE CASCADE
  );
  `,
];
