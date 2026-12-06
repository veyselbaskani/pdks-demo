# DigiAccess 3.1.0 ↔ PDKS karşılaştırması

Tarih: 17.10.2026 · İş bilgisayarı (DESKTOP-4VM5TLS) üzerindeki DigiAccess kurulumu ile yapıldı.

## Nasıl karşılaştırıldı

- **Ekranlar:** DigiAccess bir masaüstü programı olduğu için ekranlarına doğrudan bakılamadı. Bunun yerine `DigiAccess.exe` ve `BilgiAktar.exe` içinde gömülü olan form tanımları çıkarıldı: 98 + 12 form. Rapor tasarımcısı gibi üçüncü parti pencereler elendi; geriye 52 DigiAccess ekranı ve 12 Bilgi Aktar ekranı kaldı. Her ekranın başlıkları, alan adları, düğmeleri, sekmeleri, ızgara sütunları ve açılır liste seçenekleri PDKS kodunda arandı. Bulunamayanlar tek tek elle incelendi.
- **Hesap mantığı:** Projedeki DigiAccess karşılaştırma testi, bu bilgisayardaki **güncel** `DATABASE.GDB`'nin bir kopyasıyla çalıştırıldı. DigiAccess'in kendi kaydettiği 2026 günlük puantaj sonuçları, PDKS motorunun aynı girişlerle ürettiği sonuçlarla karşılaştırıldı.
- **Yapılmayan:** PDKS ekranları tarayıcıda gerçek veriyle gezilmedi, çünkü bu bilgisayardaki PDKS veritabanı henüz boş. DigiAccess ekranları da görüntü olarak karşılaştırılmadı.

## Sonuç özeti

| Konu | Durum |
|---|---|
| Ana menü (Ayarlar, Tanımlamalar, İşlemler, Raporlar, Transfer, Hakkında) | Birebir; yalnız Windows'a özgü öğeler yok (aşağıda) |
| Araç çubuğu (11 düğme) | Birebir; **WC** düğmesi yok |
| Ekran metinleri | 52 ekranın 13'ünde hiç eksik yok; büyük ekranlarda (Personel Bilgileri, Personel Listesi, Giriş ve Çıkışlar, Puantaj) eksik 1–3 metin |
| Günlük puantaj hesabı | **%99,88** (5011 günün 5005'i aynı) |
| Bordro rakamları (65.000,00 / 1.733,33) | Aynı (`ucret.test.ts`) |

### Hesap farkları (6 gün)

Altısı da DigiAccess'te elle düzeltilmiş ya da DigiAccess'in kendi tutarsızlığı gibi görünüyor. PDKS her birinde giriş-çıkışa göre beklenen sonucu veriyor:

| Kart | Tarih | Okumalar | DigiAccess | PDKS |
|---|---|---|---|---|
| 00087 | 01.01.2026 | 07:53–19:03 | 0 çalışma, 10 sa eksik | 10 sa normal |
| 00087 | 06.02.2026 | 07:52–19:01 | 0 çalışma, 10 sa eksik | 10 sa normal |
| 00087 | 14.01.2026 | 07:54–19:01 | 8:32 normal, 1:28 eksik | 10 sa normal |
| 00087 | 17.07.2026 | 07:51–19:02 | 20 sa normal | 10 sa normal |
| 00079 | 28.09.2026 | 08:00–13:02 | 15 sa normal, 5 sa erken çıkma | 5 sa normal, 5 sa erken çıkma |
| 00094 | 30.06.2026 | 08:17–19:01 | 9:42 normal, 1 dk eksik | 9:43 normal |

## Ekran ekran farklar

### A. PDKS'de olmayan işlevler (Faz 1 eksikleri)

1. **Ceza Kesintileri** (TDevcezaF) — **17.10.2026'da tamamlandı.**
   - Ekranda artık 5 alan var, aktarım `GCEZA` tablosunu alıyor.
   - Hesap, `DigiAccess.exe`'nin aylık puantaj kodundan çıkarıldı (PRD.md §5).
   - Bu sırada günlük ceza formülü de düzeltildi: ceza = süre + yüzde; eskiden yalnız yüzde alınıyordu.

2. **Günlük Çalışma Saatleri → Hesaplama Seçenekleri** (TPuanbilgiF)
   - DigiAccess'teki şu bölüm PDKS'de yok: "[alan] alanı büyükse [süre] → Çalışmaya 1 (Bir) Tam Gün Ekle / Çalışmayı Bir Sonraki Güne Say" ve "Önce Normal Çalışmasını Daha Sonra Fazla Mesaisini Ver".
   - Gerçek veride bu seçenek dolu (Normal Çalışma > 00:30 → 1 tam gün ekle).
   - Ancak DigiAccess'in 2026 sonuçlarında bunun yazıldığı SSK gün alanı hep 0 ve hesap uyumu %99,88. Etkisi gözlenmedi. Aktarım bu alanları da almıyor.

3. **Bilgi Aktar → Personel Kayıtları** (TPersonelForm / TPersonelSecimForm)
   - DigiAccess'te cihazdaki personel ve parmak izi kayıtları:
     - bilgisayara alınabiliyor ("Cihazdan Al", "Seçilenleri Bilgisayara Kopyala", "Değişiklikleri Diske Kaydet"),
     - başka cihazlara gönderilebiliyor ("Cihazlara Gönder"),
     - cihazdan silinebiliyor ("Sil").
   - PDKS yalnızca cihazdaki kayıtları **listeliyor**.
   - Yeni personelin parmak izini cihaza tanıtmak DigiAccess/Bilgi Aktar ile yapılmaya devam etmeli.
   - "Cihazlardan yedekleri al (… tarihinden … tarihine)" düğmesi de yok.

4. **Tarih / Saat Ayarla** (TZamanAyarForm)
   - DigiAccess ayarlamadan önce cihazın ve bilgisayarın saatini yan yana gösteriyor. PDKS doğrudan ayarlıyor.
   - Salt okunur kipte bu komut zaten reddediliyor.

5. **Kullanıcı Bilgileri** (TUserF)
   - Yetki listesinde "Tümünü Seç", "Tümünü İptal Et" ve "Seçimi Ters Çevir" düğmeleri yok. Yetkiler tek tek işaretleniyor.

6. **Personel Bilgileri → Görüntü Ayarları** (TPerScreenF)
   - DigiAccess'te personel listesinde hangi sütunların görüneceği 50'ye yakın alandan seçilebiliyor. PDKS'de sütunlar sabit.

7. **Rapor ve kağıt ayarları** (Genel Maaş Bordrosu → Kağıt Ayarları, Personel Listesi Düzenleme)
   - DigiAccess'te şunlar ayarlanabiliyor: yazı tipi, zemin rengi, alan genişlikleri, satır yüksekliği, kenar boşlukları, satır ve kolon çizgileri, kağıt tipi (A3, A4, A5, B4, Letter) ve yönü.
   - PDKS'de baskı A4 yatay sabit ve görünüm tasarım sistemine bağlı. Sayfa ayarlarını tarayıcının yazdırma penceresi veriyor.
   - "Personel Listesi Düzenleme"deki serbest "Alan 1–10" seçimi yok.

8. **Terminal Ayarları / Terminalden Gelen Bilgileri Aktar** (TSaatAyarF, TAktarF)
   - DigiAccess farklı terminal dosya biçimlerini tanıyor: AREK, AZ-6300, Parmak İzi, AV-100. Kart no, tarih, saat ve tuşun satırdaki yerleri ayarlanabiliyor.
   - PDKS yalnızca bu işyerinin kullandığı Bilgi Aktar / Parmak İzi biçimini ve cihazı doğrudan okuyor.
   - "Hatalı kayıt dosyasını aç", "Geçersiz Terminal" ve "Geçersiz Mazeret Kartı" sayaçları ile "Term. Okut" düğmesi yok.

9. **Logo transferi** (TTransferWinLogoF)
   - DigiAccess'te "Aktarılacak Dosya" (çıktı dosyası yolu) seçimi ve "Ayarları Kaydet" var. PDKS dosyayı indirme olarak veriyor.
   - Saat biçimi seçeneği (klasik / ondalık) PDKS'de var.

### B. Bilerek alınmayanlar (web'de karşılığı yok)

- Ayarlar → Yazıcı Ayarları, Windows Tarih ve Saat Ayarları, Windows Bölgesel Ayarlar, Veri Tabanı Hizmet Sağlayıcı (Interbase)
- Araçlar → Hesap Makinası, Yazı Editörü (Wordpad)
- Hakkında → Aktivasyon Kodu (DigiAccess'te de pasif), Yardım (F1)
- Araç çubuğundaki **WC** düğmesi (ne yaptığı form tanımından anlaşılamadı)
- Veritabanı giriş ve şifre pencereleri (Interbase/DevExpress'in kendi pencereleri)

### C. Farklı adla ya da farklı biçimde olanlar (işlev var)

| DigiAccess | PDKS |
|---|---|
| Ek Kesinti ve Kazanç Girişleri: "Toplu Giriş" ve "Seçili Kişi Girişi" sekmeleri, "Verilecek Miktar", "Verilecek Oran", "Oran Olarak Ver" | Tek ekran: personel seçici + "Miktar" / "Maaşın yüzdesi" |
| "Tarihinden Sonra İşe Girenleri Gösterme" (Ek Kesinti) | Yok; çalışma durumu ve organizasyon süzgeci var |
| Personel Maaş Zammı: "Maaş Zam Oranı %", "İşe Girişi … Tarihinden Önce Olanlara", "Zam Yap", "Önizleme" | "Maaş Artırımı": "Artış Oranı %", "Bu tarihten önce işe girenler", "Artır"; önizleme yok |
| Özel Kart Tanımları: "Kart Türü" (İzin Kartı / Bölümler Arası Geçiş Kartı), "Maksimum İzin Süresi", "GeçişToleransı", "Otomatik Çıkış Tamamla", "Geçiş Yapılan Bölüm" | "Özel Kart Tanımlamaları": İzin Kartı / Geçiş Kartı, "Maksimum Süre", "Tolerans", "Otomatik çıkış yap", "Bölüm" |
| İzin Girişi: "İzin Tipi" çerçevesi (Ücretli / Ücretsiz) | Aynı seçenekler, çerçeve başlığı yok |
| Kullanıcı Bilgileri (işlem kayıtları): "Tarih Aralığı Belirle", "Listeyi Güncelle", tür: Programa Giriş Çıkış / Personel Giriş Çıkışları / Personel Kart Bilgileri / Puantaj İşlemleri | "Kullanıcı İşlem Kayıtları": kullanıcı, işlem türü, tarih aralığı, arama, "Listele" |
| Yıllık Çalışma Planı: "Ana Grup" / "Alt Grup" | "Çalışma Grubu" / "Alt Grup" |
| Tanımlamalar: "Bölüm Adı", "Servis Adı" … | Aynı alanlar, sekme başlığından üretiliyor |
| Çıkışta Yedek Al (onay kutusu) | Yedekleme ekranına bağlantı |

## Önerilen sonraki adımlar

1. ~~Ceza Kesintileri~~ (tamamlandı). Yeni bulunan eksik: **Dönem Tanımlamaları'ndaki dönemlik çalışma eksiği/fazlası** (`donem.eksik_*`, `fazla_*`) saklanıyor ama bordroya uygulanmıyor. DigiAccess bunu aylık puantajda ceza adımından önce uyguluyor (UCRETLER.AYS).
2. **Hesaplama Seçenekleri**ni ekrana, veritabanına ve aktarıma eklemek. Hesaba etkisinin ne olduğunu DigiAccess'te tek bir günle deneyerek doğrulamak gerekiyor.
3. **Personel Kayıtları**na cihazdan al / cihaza gönder işlevi. Ajan değişikliği gerektirir; cihazla yalnız işyerinde denenebilir.
4. Kullanıcı yetkilerine "Tümünü Seç / İptal / Ters Çevir" ve Personel Bilgileri'ne "Görüntü Ayarları" (küçük işler).
5. Veriler yüklendikten sonra, iki program yan yana açılarak aynı ayın bordrosunun karşılaştırılması.
