import { connection } from "next/server";
import { Suspense } from "react";
import { GezinmeCubugu } from "@/components/GezinmeCubugu";
import { DemoSeridi } from "@/components/DemoSeridi";
import { AnaMenu } from "@/components/Menu";
import { OnayKutusu } from "@/components/Onay";
import { yetki } from "@/lib/auth";
import { DEMO } from "@/lib/demo";
import { demoHazirla } from "@/lib/demo/tohum";
import { yillariHazirla } from "@/lib/veri/plan";
import { firmaAdi } from "@/lib/veri/tanimlar";

export default async function UygulamaLayout({ children }: LayoutProps<"/">) {
  // Derleme sırasında veritabanına dokunulmasın: sayfa yalnızca istek geldiğinde üretilir
  await connection();
  // Demo: veritabanı boşsa örnek veriyi yazar, sunucu açık kaldıkça geçen günleri tamamlar
  demoHazirla();
  const k = await yetki();
  // Yeni yıla girildiğinde dönemler ve yıllık plan kendiliğinden açılır (yılda bir kez çalışır)
  yillariHazirla();
  return (
    // Masaüstünde solda menü (kenar çubuğu), sağda içerik; dar ekranda üstte "Menü" çubuğu
    <div className="flex min-h-screen flex-col md:flex-row">
      <a href="#icerik" className="sr-only z-50 rounded-[4px] bg-damga px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        İçeriğe geç
      </a>
      <Suspense>
        <GezinmeCubugu />
      </Suspense>
      <OnayKutusu />
      {/* Etkin menü öğesi arama parametrelerine de bakar (useSearchParams) */}
      <Suspense>
        <AnaMenu firma={firmaAdi()} kullanici={k.ad_soyad} />
      </Suspense>
      <main id="icerik" tabIndex={-1} className="min-w-0 flex-1 outline-none">
        {DEMO && <DemoSeridi />}
        {children}
      </main>
    </div>
  );
}
