# PDKS Demo – Personel Devam Kontrol Sistemi

Bir işletmede kullanılan personel devam kontrol, puantaj ve bordro programının, **kurgusal veriyle çalışan açık demo sürümü**.

Özgün program, işyerindeki eski masaüstü yazılımın (DigiAccess) yerine geçmek üzere yapay zekâ kodlama asistanıyla sohbet ederek geliştirildi ve gerçek personel verisiyle özel bir depoda duruyor. Bu depo o programın PDKS bölümünü içerir; gerçek veri, işyerine özel kurulum dosyaları ve Mali İşler bölümü yoktur.

## Demoyu denemek

**Canlı adres:** https://pdks-demo.onrender.com

Site ücretsiz bir serviste durduğu için bir süre kullanılmadıysa ilk açılış yaklaşık bir dakika sürebilir.

Giriş sayfasındaki **Demo hesabıyla gir** düğmesine basın (kullanıcı adı `demo`, şifre `demo2026`).

- Kişiler, firma ve bütün kayıtlar kurgusaldır.
- Veri, açıldığı güne göre üretilir: son üç ay ile içinde bulunulan ayın giriş-çıkışları, izinler, avanslar ve hesaplanmış puantaj.
- Her şeyi değiştirebilirsiniz. **Örnek veriyi sıfırla** düğmesi ilk hâle döndürür; sunucu yeniden başladığında da veri baştan üretilir.

## Neler var

- **Bugün:** kim geldi, kim geç kaldı, kimin okuması eksik; gün çizgisi
- **Giriş-çıkışlar:** kart okumaları, elle ekleme ve düzeltme, toplu gün ekleme
- **Personel:** kimlik ve ücret bilgileri, kişi bazında puantaj ve hakediş
- **İzinler, avanslar, ek kazanç ve kesintiler**
- **Puantaj:** günlük çalışma saatleri tablolarına göre normal çalışma, %50 ve %100 mesai, geç kalma, erken çıkma, devamsızlık
- **Bordro ve pusula:** dönem hakedişi, Excel'e aktarma, yazdırma
- **Raporlar:** personel listesi, izin bakiyesi, çalışma süresi, mesai, eksik günler
- **Tanımlar:** çalışma grupları, günlük çalışma saatleri, yıllık plan, tatiller, dönemler
- **Kullanıcılar ve yetkiler,** işlem kayıtları, yedek alma

## Demo sürümünün özgün programdan farkları

- Örnek veri sunucu açılırken üretilir (`src/lib/demo/tohum.ts`).
- Hesabı ve sunucuyu etkileyen işlemler kapalıdır: kullanıcı ekleme, değiştirme ve silme; yedekten geri yükleme; DigiAccess'ten veri aktarımı; cihaz ajanı bağlantısı; dışarıdan erişim kapısı ayarı.
- Parmak izi cihazına bağlanan ajan ve Windows kurulum betikleri bu depoda yoktur.
- Mali İşler (banka ekstresi, fatura, gelir-gider) bölümü çıkarılmıştır.
- Testlerdeki ve belgelerdeki gerçek kişi adları ile iç ağ adresleri kurgusal olanlarla değiştirilmiştir.

## Kendi bilgisayarınızda çalıştırma

Node.js 22 gerekir.

```
npm ci
npm run build
npm start
```

Tarayıcıda `http://localhost:3000` adresini açın. Veritabanı `veri/pdks.db` dosyasında oluşur; silerseniz örnek veri baştan üretilir. `PDKS_DEMO=0` ile demo davranışları kapanır ve program boş veritabanıyla ilk kurulum ekranından başlar.

Denetimler:

```
npx tsc --noEmit
npm test
```

## Yayına alma

Program bir Node.js sunucusu ve SQLite dosyasıyla çalışır; statik barındırmaya (GitHub Pages) konamaz. Depodaki `render.yaml`, [Render](https://render.com) üzerinde ücretsiz web servisi açmak için hazırdır. Ücretsiz servis 15 dakika istek almayınca uyur; sonraki ilk açılış yaklaşık bir dakika sürer ve örnek veri baştan üretilir.

## Nasıl geliştirildi

Kodun tamamı yapay zekâ kodlama asistanıyla yazıldı. Kullanılan araçlar:

| Araç | Kullanım amacı |
|---|---|
| Claude Code (Claude Opus) | Kod, veritabanı şeması, testler, tarayıcıda uçtan uca deneme, hata ayıklama, belgeler |
| Superdesign (Gemini 3.1 Pro) | Arayüz tasarımı: ana pencere için tasarım yönleri ve tasarım sistemi |
| Claude (Anthropic) | Bu demo sürümünün çıkarılması: Mali İşler'in ayrılması, kurgusal veri, demo korumaları, testler |

Asistana verilen kalıcı talimatlar ve bu sürümün nasıl çıkarıldığı [PROMPTS.md](PROMPTS.md) dosyasında, özgün talimat dosyaları [belgeler/](belgeler/) klasöründedir.

## Teknik yapı

Next.js 16 (App Router, sunucu bileşenleri ve sunucu işlemleri), React 19, TypeScript, SQLite (better-sqlite3), Tailwind CSS 4, ExcelJS, Vitest. Yazı tipleri Barlow ve Barlow Semi Condensed'dir (SIL Open Font License 1.1, `public/fonts/OFL.txt`) ve depoyla birlikte gelir.

| Klasör | İçerik |
|---|---|
| `src/app` | Ekranlar ve sunucu işlemleri |
| `src/lib/pdks` | Puantaj, mesai, ücret hesabı (veritabanına dokunmayan saf fonksiyonlar) ve testleri |
| `src/lib/veri` | Veritabanı sorguları |
| `src/lib/db` | Şema ve bağlantı |
| `src/lib/demo` | Demo verisi |
| `src/lib/digiaccess` | Eski programın veritabanından veri aktarımı (demoda kapalı) |

## Sınırlar

- Bordro brüt hakediş üzerindendir; gelir vergisi ve SGK kesintileri hesaplanmaz.
- Demo verisi kurgusaldır; ücretler ve çalışma düzeni örnek olsun diye seçilmiştir.
- Herkese açık bir demodur: gerçek kişisel veri girmeyin.
- DigiAccess, sahibinin ürünüdür; bu projenin o ürünle ya da üreticisiyle bir bağı yoktur.
