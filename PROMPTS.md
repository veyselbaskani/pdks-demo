# Prompt günlüğü

Bu dosya, programın yapay zekâ ile nasıl geliştirildiğini ve bu demo sürümünün nasıl çıkarıldığını anlatır.

## 1. Kalıcı talimatlar

Program, sohbet ederek çalışan bir kodlama asistanıyla (Claude Code) geliştirildi. Her oturumda yeniden anlatmak yerine, kurallar proje klasöründeki iki dosyaya yazıldı; asistan her oturumun başında bunları okur:

- [belgeler/CLAUDE.md](belgeler/CLAUDE.md): kullanıcıyla çalışma biçimi, sunucuyu çalıştırma, tarayıcıda test, değişiklik sonrası kontrol listesi
- [belgeler/AGENTS.md](belgeler/AGENTS.md): projenin yapısı, kodlama kuralları, test beklentisi, güvenlik kuralları

Bu iki dosya birlikte bir **sistem talimatı** gibi çalışır. Kullanılan teknikler ve dosyalardaki karşılıkları:

| Teknik | Talimat (alıntı) | Amaç |
|---|---|---|
| Rol ve dil | "**Türkçe** yazın; teknik terimleri gerektiği kadar kullanın, sade anlatın. Kullanıcı yazılımcı değil, işletme sahibidir." | Açıklamaların kullanıcının anlayacağı dilde olması |
| Kapsam sınırı | "**Faz 1 birebir karşılıktır.** 'Daha iyi olur' diye DigiAccess'ten farklı davranış eklemeyin; fikirleri not edip sonraki faz için önerin." | Asistanın kapsam dışına çıkıp istenmeyen özellik eklemesini önlemek |
| Kanıta dayalı çalışma | "**Bilgi istemeyin, bulun.** […] DigiAccess'in nasıl davrandığını oradaki dosyalardan […] çıkarın. Yalnızca gerçekten kullanıcının vereceği bir karar varsa sorun." | Tahmin yerine eski programın kendi verisine dayanan kod |
| Doğrulama döngüsü | "'Sayfa açılıyor' yeterli değildir. […] Formu gerçekten gönderin […] ve sonucu veritabanında doğrulayın." · "'Çalışıyor' demeden önce gerçekten deneyin." | Denenmemiş kodun "bitti" diye sunulmasını engellemek |
| Kabul ölçütü | Her değişiklikten sonra: `npx tsc --noEmit`, `npx eslint src --max-warnings=0`, `npm test`, `npm run build` | "Bitti"nin ölçülebilir tanımı |
| Güvenlik kısıtı | "Kullanıcı şifrelerini, ajan anahtarlarını, DigiAccess şifresini koda, belgeye, commit'e veya sohbete yazmayın." | Gizli bilgilerin kod ve kayıtlara sızmasını önlemek |
| Dürüst raporlama | "**Dürüst raporlayın.** Neyi test ettiğinizi, neyi edemediğinizi açıkça söyleyin." | Denenemeyen şeylerin gizlenmemesi |

## 2. Sonucu iyileştirmek için yapılanlar

- Kurallar her oturumda geçerli olsun diye sohbete değil kalıcı dosyalara yazıldı.
- "Aynı veriyle aynı sonuç" ölçülebilsin diye yeni puantaj hesabı eski programın kayıtlı sonuçlarıyla karşılaştırıldı. 2026 yılının günlük puantajında 5.011 günün 5.005'i aynı çıktı (%99,88). Ayrıntı: [belgeler/DIGIACCESS-KARSILASTIRMA.md](belgeler/DIGIACCESS-KARSILASTIRMA.md).
- Her değişiklikten sonra dört denetim zorunlu tutuldu: tip denetimi, lint, testler, derleme.

## 3. Bu demo sürümü için verilen istek

Özgün depo gerçek personel verisiyle çalıştığı için açılamıyordu. Demo için verilen istek (yazım düzeltilerek):

> PDKS projesini baz alarak, örnek verilerle, başka bir depoda herkese açık bir proje oluşturalım ve yayına alalım. Mali İşler tarafı olmayacak.

Bu kısa istek, ilk bakışta açık görünse de birkaç soruyu boş bırakıyordu: örnek veri nereden gelecek, herkese açık bir sitede hangi işlemler kapalı olmalı, özgün depodaki gerçek kişi bilgileri ne olacak, program nerede barındırılacak. Bu yüzden istek, yapay zekâya yazdırılan yapılandırılmış bir prompt'a çevrildi:

**Bağlam.** PDKS, özel bir depoda gerçek personel ve maaş verisiyle çalışıyor. Ders için herkesin açıp deneyebileceği bir sürüm gerekiyor.

**Görev.** PDKS bölümünü ayrı, herkese açık bir depoya çıkar ve canlı bir adreste yayına al.

**Gereksinimler.**
1. Mali İşler'i ekran, sorgu ve veritabanı tablosu düzeyinde çıkar; PDKS ekranlarının tamamı kalsın.
2. Kurgusal bir firma ve personelle örnek veri üret. Veri açılış gününe göre üretilsin ki demo eskimesin.
3. Giriş sayfasında demo hesabı ve tek tıkla giriş olsun; ziyaretçi veriyi ilk hâline döndürebilsin.
4. Herkese açık olduğu için hesabı ve sunucuyu etkileyen işlemleri kapat: kullanıcı yönetimi, yedekten geri yükleme, dışarıdan veri aktarımı, cihaz bağlantısı.
5. Kodda, testlerde ve belgelerde geçen gerçek kişi adlarını, kimlik numaralarını ve ağ adreslerini ayıkla.

**Kısıtlar.** Özgün depoya dokunma. Gerçek veri kullanma. Ücretsiz bir barındırma servisi seç. Derleme dış adreslere bağlı kalmasın.

**Doğrulama.** Tip denetimi, birim testleri ve derleme hatasız olmalı. Tarayıcıda giriş, bütün sayfalar, bordro, Excel'e aktarma, kapalı işlemlerin reddi ve veriyi sıfırlama denenmeli. Denenemeyenler ayrıca yazılmalı.

**Çıktı.** Açık depo, canlı adres, README ve bu günlük.

Bu prompt'a göre verilen kararlar:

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
