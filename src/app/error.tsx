"use client";

import { BagButon, Buton, Pencere } from "@/components/ui";

/** Bir ekran açılırken sunucuda hata olursa (ör. veritabanına ulaşılamadı). Ayrıntı sunucu günlüğündedir. */
export default function HataEkrani({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <Pencere baslik="Ekran açılamadı" aciklama="Ekran görüntülenirken sunucuda bir hata oluştu. Yalnız görüntüleme durduğu için kayıtlı verileriniz değişmedi.">
      <div className="flex flex-wrap items-center gap-2">
        <Buton tur="ana" onClick={() => retry()}>Yeniden Dene</Buton>
        <BagButon href="/">Ana Pencere</BagButon>
      </div>
      {error.digest && <p className="text-xs text-soluk">Hata kodu: {error.digest}</p>}
    </Pencere>
  );
}
