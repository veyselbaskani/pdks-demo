# Prompt günlüğü

Bu dosya, programın yapay zekâ ile nasıl geliştirildiğini ve bu demo sürümünün nasıl çıkarıldığını anlatır.

## 1. Kalıcı talimatlar

Program, sohbet ederek çalışan bir kodlama asistanıyla (Claude Code) geliştirildi. Her oturumda yeniden anlatmak yerine, kurallar proje klasöründeki iki dosyaya yazıldı; asistan her oturumun başında bunları okur:

- [belgeler/CLAUDE.md](belgeler/CLAUDE.md): kullanıcıyla çalışma biçimi, sunucuyu çalıştırma, tarayıcıda test, değişiklik sonrası kontrol listesi
- [belgeler/AGENTS.md](belgeler/AGENTS.md): projenin yapısı, kodlama kuralları, test beklentisi, güvenlik kuralları

`CLAUDE.md` dosyasından örnekler ve amaçları:

| Talimat | Amaç |
|---|---|
| "**Faz 1 birebir karşılıktır.** 'Daha iyi olur' diye DigiAccess'ten farklı davranış eklemeyin; fikirleri not edip sonraki faz için önerin." | Asistanın kapsam dışına çıkıp istenmeyen özellik eklemesini önlemek |
| "**Bilgi istemeyin, bulun.** […] DigiAccess'in nasıl davrandığını oradaki dosyalardan […] çıkarın. Yalnızca gerçekten kullanıcının vereceği bir karar varsa sorun." | Tahmin yerine eski programın kendi verisine dayanan kod |
| "**Dürüst raporlayın.** Neyi test ettiğinizi, neyi edemediğinizi açıkça söyleyin. 'Çalışıyor' demeden önce gerçekten deneyin." | Denenmemiş kodun "bitti" diye sunulmasını engellemek |
| "**Türkçe** yazın […] Kullanıcı yazılımcı değil, işletme sahibidir." | Açıklamaların kullanıcının anlayacağı dilde olması |
| "Formları gerçekten gönderin, sonucu `?mesaj=` / `?hata=` ve veritabanında doğrulayın." | Arayüz testinin gerçekten yapılması |

## 2. Sonucu iyileştirmek için yapılanlar

- Kurallar her oturumda geçerli olsun diye sohbete değil kalıcı dosyalara yazıldı.
- "Aynı veriyle aynı sonuç" ölçülebilsin diye yeni puantaj hesabı eski programın kayıtlı sonuçlarıyla karşılaştırıldı. 2026 yılının günlük puantajında 5.011 günün 5.005'i aynı çıktı (%99,88). Ayrıntı: [belgeler/DIGIACCESS-KARSILASTIRMA.md](belgeler/DIGIACCESS-KARSILASTIRMA.md).
- Her değişiklikten sonra dört denetim zorunlu tutuldu: tip denetimi, lint, testler, derleme.

## 3. Bu demo sürümü için verilen istek

Özgün depo gerçek personel verisiyle çalıştığı için açılamıyordu. Demo için verilen istek (yazım düzeltilerek):

> PDKS projesini baz alarak, örnek verilerle, başka bir depoda herkese açık bir proje oluşturalım ve yayına alalım. Mali İşler tarafı olmayacak.

Asistanın (Claude) bu isteği uygularken verdiği kararlar:

| Konu | Karar |
|---|---|
| Kapsam | Mali İşler ekranları, sorguları ve veritabanı tabloları çıkarıldı; PDKS ekranlarının tamamı kaldı |
| Örnek veri | 12 kurgusal personel, iki çalışma grubu; giriş-çıkışlar açılış gününe göre üretilir, böylece demo eskimez |
| Giriş | Giriş sayfasında demo hesabı ve tek tıkla giriş |
| Güvenlik | Herkese açık olduğu için hesabı ya da sunucuyu etkileyen işlemler kapatıldı; yüklenebilecek dosya boyutu 4 MB ile sınırlandı |
| Kişisel veri | Testlerde ve belgelerde geçen gerçek kişi adları, kimlik numarası ve iç ağ adresleri çıkarıldı ya da kurgusal olanlarla değiştirildi |
| Barındırma | Program sunucu ve veritabanı gerektirdiği için statik barındırma yerine Node.js servisi (`render.yaml`) |
| Yazı tipleri | Derleme dış adrese bağlı kalmasın diye yazı tipi dosyaları depoya alındı |

## 4. Demo sürümünün denenmesi

Yayın öncesinde yapılanlar:

- Tip denetimi ve derleme hatasız; 91 birim testi geçti (eski programın veritabanını isteyen bir test, veritabanı olmadığı için atlandı).
- Başsız tarayıcıda 19 kontrol: giriş, çıkış, yanlış şifrenin reddi, menüdeki 49 sayfanın açılması, bordro ve personel listesinde örnek verinin görünmesi, Excel'e aktarma, demoda kapalı işlemlerin reddi, kayıt ekleme, veriyi sıfırlama, telefon genişliği, tarayıcı konsolu.

Denenemeyenler: gerçek parmak izi cihazı (demoda yok); Chrome dışındaki tarayıcılar; barındırma servisindeki davranış yayından sonra ayrıca denenir.

## 5. Yayın sırasında bulunanlar

İlk iki yayın denemesi barındırma servisinde başarısız oldu, yayından sonra da bir hata bulundu; üçü de yerel denemede görünmeyen farklardan kaynaklandı:

| Hata | Neden | Düzeltme |
|---|---|---|
| Derleme, Tailwind eklentisini bulamadı | Servis üretim kipinde yalnızca çalışma paketlerini kuruyor; derleme paketleri kurulmuyordu | Kurulum komutu `npm ci --include=dev` yapıldı |
| "table ayar already exists" | Servis derlemede sayfaları 47 işçiyle aynı anda üretiyor; demo için eklenen satır veritabanını derleme sırasında açtırdığı için işçiler aynı tabloları aynı anda kurmaya çalıştı (yerelde tek işçi vardı) | Sayfa artık yalnızca istek geldiğinde veritabanına dokunuyor; ayrıca tablo kurulumu kilit altına alındı ve 12 sürecin aynı anda açtığı boş veritabanıyla denendi |
| Çıkış düğmesi hata sayfasına götürdü | Çıkıştan sonraki yönlendirme tam adresle kuruluyordu; serviste bu adres sunucunun iç adresi (`0.0.0.0`) çıkıyor. Kullanıcı canlı sitede fark etti; denemelerde çıkış adımı yoktu | Yönlendirme göreli adrese çevrildi; tarayıcı denemelerine çıkış adımları eklendi |
