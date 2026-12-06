# CLAUDE.md

@AGENTS.md

Yukarıdaki AGENTS.md projenin ortak kurallarıdır ve her zaman geçerlidir. Bu dosya Claude Code'a özel çalışma biçimini ekler.

## Kullanıcıyla çalışma

- **Türkçe** yazın; teknik terimleri gerektiği kadar kullanın, sade anlatın. Kullanıcı yazılımcı değil, işletme sahibidir.
- **Bilgi istemeyin, bulun.** Kodun tamamı, DigiAccess kurulumu (`C:\DigiAccess`) ve veritabanı elinizde. DigiAccess'in nasıl davrandığını oradaki dosyalardan (GDB, Bilgi Aktar, SDK başlığı) çıkarın. Yalnızca gerçekten kullanıcının vereceği bir karar varsa sorun.
- **Faz 1 birebir karşılıktır.** "Daha iyi olur" diye DigiAccess'ten farklı davranış eklemeyin; fikirleri not edip sonraki faz için önerin.
- **Dürüst raporlayın.** Neyi test ettiğinizi, neyi edemediğinizi açıkça söyleyin. "Çalışıyor" demeden önce gerçekten deneyin (AGENTS.md → Test etme beklentisi).
- **Commit ve push yalnızca kullanıcı isteyince.** Kullanıcı önce kendisi bakmak istiyor.

## Sunucuyu çalıştırma

- Kullanıcının kullanacağı sunucuyu **Terminal panelinde** başlatın (`npm run dev`); önizleme paneline bağlı sunucu panel kapanınca durur ve kullanıcı "localhost ayakta değil" der.
- Test için ayrı sunucu: gerçek veritabanının kopyasıyla, başka portta. `next dev` aynı klasörde iki kez çalışamaz; gerekirse kullanıcının sunucusunu kısa süre durdurun ve test bitince **mutlaka yeniden başlatın**.
- Konsol uyarıları (React/Next) yalnızca geliştirme modunda görünür; arayüz testini `next dev` ile yapın.
- Klasörde başka bir `next dev` çalışıyorsa (`.next/dev/lock`) ve durduramıyorsanız projeyi geçici klasöre kopyalayıp orada çalıştırın: `node_modules` gerçekten kopyalanmalı (Turbopack junction kabul etmez); `robocopy /XD veri` `src/lib/veri`'yi de atlar, `src`'yi ayrıca kopyalayın. Oturum yokken `public/` dosyaları da giriş kapısına takılır. İş bitince kopyayı silin.

## Tarayıcıda test

- Formları gerçekten gönderin, sonucu `?mesaj=` / `?hata=` ve veritabanında doğrulayın.
- Kullanıcının şifresini tarayıcıya girmeyin ve hiçbir yere yazmayın. Gerekirse kopya veritabanında geçici test hesabı açın, iş bitince silin.
- Yükleme testleri için tarayıcıda `DataTransfer` ile dosya oluşturulabilir; GDB gibi büyük dosyaları geçici olarak `public/` altına koyduysanız hemen silin.

## Değişiklik sonrası kontrol listesi

```bash
npx tsc --noEmit
npx eslint src --max-warnings=0
npm test
npm run build
```

- `src/lib/pdks/hesap.ts` veya `src/lib/veri/puantaj.ts` değiştiyse DigiAccess karşılaştırma testinin uyum oranına bakın.
- Ajan (`ajan/*.ps1`) değiştiyse PowerShell ayrıştırıcısıyla sözdizimini denetleyin ve dosyayı UTF-8 BOM + CRLF kaydedin. Cihaz bu geliştirme bilgisayarının ağında değildir; gerçek cihaz testi yalnızca işyerinde yapılabilir.
- Şema değiştiyse yeni göç ekleyin; mevcut `veri/pdks.db` kullanıcının gerçek verisidir, yeniden oluşturmayın.

## Belgeleri güncel tutun

Davranış, ekran veya yapı değiştiğinde ilgili belgeyi de güncelleyin: [PRD.md](PRD.md) (gereksinim / kural), [ARCHITECTURE.md](ARCHITECTURE.md) (yapı / akış), [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) (bileşen / görünüm), [README.md](README.md) (kurulum / kullanım), bu dosya ve AGENTS.md (çalışma kuralları).
