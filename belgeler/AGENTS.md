<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AGENTS.md — Yapay zekâ kodlama asistanları için proje rehberi

Bu dosya, bu depoda çalışan her kodlama asistanının (Claude Code, Codex, Cursor vb.) projeyi nasıl anlayacağını ve nasıl değiştireceğini anlatır. Önce bunu, sonra ihtiyaca göre şunları okuyun:

- [PRD.md](PRD.md) — ne yapıyoruz, neden, hangi kurallar
- [ARCHITECTURE.md](ARCHITECTURE.md) — parçalar ve bağlantıları
- [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) — arayüz kuralları ve bileşenler
- [README.md](README.md) — kurulum ve kullanım

## Proje bir bakışta

**PDKS**: Personel devam kontrol, puantaj ve bordro web uygulaması. İşletmenin kullandığı eski masaüstü programı **DigiAccess 3.1.0**'ın birebir web karşılığıdır. Faz 1'in kuralı: **DigiAccess'te ne varsa aynı adla, aynı hesapla.** İyileştirmeler sonraki fazlarda.

- Next.js 16 App Router + React 19 + Tailwind v4, SQLite (better-sqlite3), exceljs, Vitest.
- Bütün veri tek dosyada: `veri/pdks.db` (git'e girmez; **gerçek işletme verisidir**).
- İşyerindeki cihazdan okumaları `ajan/pdks-cihaz-ajan.ps1` alır ve sunucuya gönderir.
- DigiAccess'in orijinal kurulumu ve verisi: `C:\DigiAccess` (`DigiAccess300\Data\DATABASE.GDB`, `Bilgi Aktar\dll\SBXPCDLL_API.h`). Davranıştan emin olmadığınızda referans budur.

## Komutlar

```bash
npm run dev          # http://localhost:3000
npm test             # Vitest (DigiAccess karşılaştırması dahil)
npx tsc --noEmit     # tip denetimi
npx eslint src       # lint (uyarı da kabul edilmez: --max-warnings=0)
npm run build        # üretim derlemesi
npm run digiaccess -- "<DATABASE.GDB>" "<Backup klasörü>"   # komut satırından aktarım
```

Örnek (deneme) sistem — gerçek verinin kopyasına "ÖRNEK PERSONEL" ve her mesai kuralını deneyen giriş-çıkışlar ekler, sonucu beklenenle karşılaştırır:

```bash
node -e "require('better-sqlite3')('veri/pdks.db').backup('veri/ornek.db')"
PDKS_VERITABANI=veri/ornek.db npx tsx --conditions=react-server scripts/ornek-sistem.ts
```

Bir değişikliği bitmiş saymadan önce: `tsc`, `eslint`, `npm test`, `npm run build` temiz olmalı.

## Kod düzeni

| Yer | İçerik | Kural |
|---|---|---|
| `src/lib/pdks/` | Saf iş kuralları (puantaj ve ücret motoru `hesap.ts`) | Veritabanı / Next.js içe aktarmaz; testi burada yazın |
| `src/lib/veri/` | SQL ve veri erişimi | `import "server-only"`; ekran başına bir modül |
| `src/lib/mali/` | Mali İşler (gelir-gider) saf okuyucuları: ekstre, fatura PDF/XML, ZIP, kural | DigiAccess'e ek; veritabanı içe aktarmaz, göreli import (`../pdks/para`), testi `mali.test.ts` |
| `src/lib/raporlar/` | `Rapor` nesnesi üreten fonksiyonlar | Ekran ve `/api/excel` aynı fonksiyonu kullanır; yeni rapor `RAPORLAR` kaydına eklenir |
| `src/lib/db/` | Bağlantı, şema (`sema.ts`), `ayarOku/ayarYaz`, `kayitEkle` | Şema değişikliği = `GOCLER` dizisine yeni göç |
| `src/lib/auth.ts` | Oturum, roller, 12 DigiAccess yetkisi + `mali` | Her sayfa `yetki()` / her action `yetkiGerekli()` çağırır |
| `src/lib/form.ts` | `metin`, `sayi`, `kurus`, `saatGirdisi`, `islem`, `sonucaGit` | FormData'yı elle ayrıştırmayın |
| `src/app/(uygulama)/` | Oturumlu ekranlar | Sayfa dosyası yalnızca `default` ve `metadata` dışa aktarır |
| `src/components/ui.tsx` | Tasarım sistemi | Yeni ekran bu bileşenlerle yapılır |
| `ajan/` | İşyeri PC'sinde çalışan ajanlar | `.ps1` UTF-8 **BOM'lu** ve CRLF kaydedilmeli (PowerShell 5.1) |

## Adlandırma ve dil

- Kod, değişken, fonksiyon, dosya, arayüz metni ve yorumlar **Türkçe**dir (`personelListesi`, `gunHesapla`, `kayitEkle`). Bu düzeni koruyun.
- Ekran/alan/düğme adları DigiAccess ile aynıdır (DigiAccess'teki "Filitre" yazımı dahil).
- Birimler: para **kuruş** (tam sayı), süre **dakika**, tarih `YYYY-MM-DD`, zaman `YYYY-MM-DD HH:MM:SS`. Gösterim için `tlYaz`, `saatDk`, `tarihYaz`, `kartGoster` kullanın.
- Kart numarası veritabanında 6 hane (`000084`), ekranda 5 hane (`00084`): `kartNoDuzelt` / `kartGoster`.

## Kalıplar

**Sayfa**
```tsx
export const metadata = { title: "Ekran Adı" };
export default async function Ekran({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();                 // veya await yetkiGerekli("izin")
  const sp = await searchParams;
  const f = filtreOku(sp);                 // Grup/Bölüm/... süzgeçleri
  return <Pencere baslik="Ekran Adı"><Mesajlar sp={sp} /> … </Pencere>;
}
```

**Server Action** (`actions.ts` başında `"use server"`)
```ts
export async function ornekIslem(fd: FormData) {
  const k = await yetkiGerekli("perbilgi");
  await islem(metin(fd, "donus") ?? "/ekran", () => {
    // doğrula → throw new Error("Kullanıcıya gösterilecek Türkçe mesaj")
    // lib/veri fonksiyonunu çağır, kayitEkle(...) ile iz bırak
    return "Kaydedildi.";                  // ?mesaj= olarak döner
  });
}
```

**Rapor**: `src/lib/raporlar/` içine `(sp) => Rapor` yazın, `RAPORLAR` kaydına ekleyin; ekranda `<RaporTablosu r={…} />`, Excel için `/api/excel?rapor=<ad>&…`.

## Dokunmadan önce bilin

- **Hesap motoru DigiAccess ile doğrulanmıştır.** `src/lib/pdks/hesap.ts`'de yaptığınız her değişiklikten sonra `npm test` çalıştırın. `karsilastirma.test.ts` 2026 sonuçlarında ≥ %99,5 uyum ister; `ucret.test.ts` bilinen bordro rakamlarını (65.000,00 / 1.733,33) denetler.
- **Ücret:** maaşlı personelde saat ücreti = maaş ÷ dönem süresi (tam değer); karttaki yuvarlanmış saat ücreti yalnızca maaşı olmayanlarda kullanılır.
- **0 geçerli bir değerdir.** 00:00 saati = 0 dakika. `a?.x && …` gibi doğruluk denetimleri 0'ı boş sayar; `!= null` kullanın.
- **Boş bırakılamayan sütunlar:** `personel.soyad` (`""`), `alt_grup` (1), para alanları (0). Formdan gelen `null` buna göre düzeltilmeli.
- **Server Action formlarına `encType` veya `method` yazmayın**; React kendisi ayarlar (konsol hatası verir).
- **İç içe form yok.** `Pencerecik` içindeki formlu pencereler (ör. `GcDuzeltDugmesi`) başka bir `<form>`un içinde render edilmez; dıştaki form gerekiyorsa ayrı bir `<form id>` açıp düğme/onay kutularını `form="id"` ile bağlayın. İç içe formda Kaydet sessizce hiçbir şey yapmaz.
- **Okuma saatleri dakikayla eşleştirilir.** Cihaz saniyeyle yazar (19:02:04), ekran ve Bilgi Aktar dosyaları dakikayla (19:02). Okuma silme/düzeltme ve aktarımdaki tekrar denetimi `substr(zaman,1,16)` ile yapılır; iptal edilmiş okuma yeniden aktarımla geri gelmez.
- **Kullanıcıya gösterilecek hata düz `new Error("Türkçe mesaj")` ile fırlatılır.** `hataMesaji` (`src/lib/hataMesaji.ts`) yalnız bunları aynen gösterir; SQLite, `TypeError` ve dosya hataları sunucu günlüğüne yazılır, kullanıcı genel mesaj görür. Alt sınıf (`class X extends Error`) kullanırsanız metni görünmez.
- **Tutarlar `tlOku` ile okunur** (`src/lib/pdks/para.ts`): "31.000" = otuz bir bin, "65.000,00", okunamayan yazım hata verir. Formda `kurus(fd, ad)` kullanın.
- **Silme düğmeleri onay ister**: `OnayliButon` (DigiAccess'in "... silmek istediğinizden emin misiniz ?" metinleriyle); tanım ekranlarında `TanimDugmeleri ad="…"`.
- **Dış erişim kapısı** (`src/lib/disKapi.ts`, `src/proxy.ts`, `/kapi`): `….ts.net` adresinden (Tailscale Funnel) gelen her istek önce kapı çerezini ister; ofis içi istekler ve ajan etkilenmez. Proxy `server-only` modül içe aktaramaz, ayarı veritabanından salt okunur okur. Deneme için `PDKS_DIS_ERISIM_TESTI=1` ile açılan test sunucusunda her istek dışarıdan sayılır (gerçek sunucuda kullanmayın).
- **Yetki**: sayfada `sayfaYetkisi(y)` (yetkisizi uyarıyla Ana Pencere'ye gönderir), Server Action'da `yetkiGerekli(y)` (aynı ekrana `?hata=` ile döner). Sayfada `yetkiGerekli` kullanmayın.
- **Okumalar silinmez**: `hareket.silindi = 1` ile işaretlenir, düzeltme yeni satır ekler. Bu izi bozmayın.
- **Kapalı dönem** (`kilitli_donem`) kayıtları değiştirilemez; yeni veri yazan her fonksiyon `kilitliMi()` denetler.
- **DigiAccess aktarımı yeniden çalıştırılabilir olmalı**: bir tabloyu silmeden önce ona bağlı tabloları silin (ör. `avans` → `kazanc_kesinti_turu`), hiçbir şeyi iki kez eklemeyin.
- **Yükleme sınırı**: `src/proxy.ts` kullanıldığı için `experimental.proxyClientMaxBodySize` de gereklidir (varsayılan 10 MB; aşan gövde sessizce kesilir).
- **Yazdırma**: raporlar A4 yatay; süzgeç ve düğmelere `print:hidden`.
- **Görünüm "Mesai Kartı"** ([DESIGN-SYSTEM.md](DESIGN-SYSTEM.md)): yalnızca açık tema, `dark:` sınıfı eklemeyin. Renkleri adlı belirteçlerle verin (`bg-damga`, `border-cizgi`, `text-soluk`, `bg-k-m50-acik`); `blue-*`/`slate-*` paletleri globals.css'te bu sisteme yeniden tanımlıdır. Saatler `Damga`, günler `GunCizgisi`, ücret kategorisi `alanKategorisi()` ile gösterilir.
- **Ekranın çalışma biçimi de DigiAccess gibi olmalı**, yalnız alanları değil: DigiAccess'te küçük pencerede açılan işler (ör. Giriş Çıkış Düzeltme/Ekleme) burada da listenin üstünde `Pencerecik` ile açılır, ayrı sayfa yapılmaz; liste pencerelerinde satır seçme, çift tık, sağ tık menüsü ve pencerenin kendi "İşlemler" menüsü bulunur. Bir ekranı yazmadan önce `C:\DigiAccess` içindeki form tanımına (menüler, sekmeler, ızgara sütunları, açılır pencereler) bakın.
- **Listeler işten ayrılanları da gösterir** (Personel Bilgileri, Giriş ve Çıkışlar, puantaj, bordro); yalnız giriş formları (izin, avans, toplu ekleme) varsayılan olarak çalışanları listeler. `filtreOku()` çalışma durumunu boş bırakır, her ekran kendi varsayılanını verir.
- **Mali İşler bölümü** (`/mali`, `/secim`) DigiAccess'te yoktur: kendi layout'u ve menüsü (`MALI_MENU`) vardır, PDKS ekranlarına eklenmez; yetki `mali` (yönetici her zaman). Gelir bankaya giren paradır, faturalar yalnız KDV/tevkifat bilgisidir (kullanıcı kararı). Ekstre hareketinin `anahtar`ı ve faturanın ETTN'si çift kaydı önler; bu anahtarların yapısını değiştirirseniz eski kayıtlar yeniden yüklemede çoğalır. Elle seçilen kalem (`mali_dagilim.kaynak = 'elle'`) kurallarla ezilmez. "GİB'den Al" (`src/lib/mali/gib.ts`) GİB e-Arşiv portalının resmî olmayan servisini kullanır; GİB şifresi hiçbir yere (veritabanı, günlük, işlem kaydı) yazılmaz, testler sahte `fetch` ile yapılır, gerçek portala test için giriş yapılmaz (`PDKS_GIB_TEST=1` test portalını seçer).
- **Türkçe büyük/küçük harf**: "İzin" gibi metinleri `/izin/i` ile aramayın (İ eşleşmez); `toLocaleLowerCase("tr-TR")` kullanın (`izinMi()`).
- **Yeni yıl** kendiliğinden hazırlanır: `yillariHazirla()` uygulama düzeninde yılda bir kez dönemleri açar ve yıllık planı önceki yılın haftalık düzeninden kopyalar (Aralık'ta gelecek yılı da). Elle: Tanımlamalar → Dönemler → Dönem Oluştur.

## Güvenlik ve veri kuralları

- `veri/pdks.db` gerçek personel ve maaş verisidir. **Test için kopya kullanın**:
  ```bash
  node -e "require('better-sqlite3')('veri/pdks.db').backup('veri/test-kopya.db')"
  ```
  sonra `PDKS_VERITABANI=veri/test-kopya.db` ile ayrı sunucu açın. İş bitince kopyayı silin.
- Kullanıcı şifrelerini, ajan anahtarlarını, DigiAccess şifresini koda, belgeye, commit'e veya sohbete yazmayın. Test hesabı gerekirse geçici oluşturup sonra silin.
- `cihaz-ajan.json`, `ajan.json`, `veri/` git'e girmez (`.gitignore`). Bunu değiştirmeyin.
- Cihazda kayıt silen komutlar (`yedekleri_sil`, `yetkilileri_sil`, `EmptyGeneralLogData`) gerçek cihazı etkiler; kullanıcı istemeden tetiklemeyin.

## Test etme beklentisi

İş akışlarının tam listesi ve son sonuçları: [TEST-SENARYOLARI.md](TEST-SENARYOLARI.md). Bir ekranı ya da ortak bileşeni değiştirdiyseniz ilgili senaryoları kopya veritabanında yeniden çalıştırıp tabloyu güncelleyin.

"Sayfa açılıyor" yeterli değildir. Bir ekranı değiştirdiyseniz:
1. Tarayıcıda açın, konsolda hata olmadığını görün.
2. Formu gerçekten gönderin (kopya veritabanında) ve sonucu veritabanında doğrulayın.
3. Değiştirmeden kaydetmenin veriyi bozmadığını karşılaştırın (özellikle personel kartı ve tanımlar).
4. Excel ve baskı çıktısı olan ekranlarda ikisini de deneyin.
