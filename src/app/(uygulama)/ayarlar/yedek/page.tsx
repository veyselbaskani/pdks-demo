import fs from "node:fs";
import { OnayliButon } from "@/components/OnayliButon";
import path from "node:path";
import { Mesajlar } from "@/components/Mesajlar";
import { BagButon, Bildirim, Grup, Pencere } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { veritabaniYolu } from "@/lib/db";
import type { AramaParametreleri } from "@/lib/form";
import { yedektenDonIslem } from "../actions";

export const metadata = { title: "Yedekleme" };

export default async function Yedek({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki("yonetici");
  const sp = await searchParams;
  const yol = veritabaniYolu();
  let boyut = 0;
  try {
    boyut = fs.statSync(/*turbopackIgnore: true*/ yol).size;
  } catch {}
  return (
    <Pencere baslik="Yedekleme">
      <Mesajlar sp={sp} />
      <div className="grid gap-3 lg:grid-cols-2">
        <Grup baslik="Yedek Al">
          <p className="text-sm">Bütün personel, hareket, puantaj, tanım ve kullanıcı bilgileri tek bir dosyaya indirilir.</p>
          <p className="mt-1 text-xs text-slate-500">Veritabanı: {path.basename(yol)} · {(boyut / 1024 / 1024).toFixed(1)} MB</p>
          <div className="mt-3"><BagButon tur="ana" href="/api/yedek" prefetch={false}>Yedeği İndir</BagButon></div>
        </Grup>
        <form action={yedektenDonIslem}>
          <Grup baslik="Yedekten Geri Yükle">
            <Bildirim tur="uyari">Geri yükleme şu anki bütün verinin yerine yedekteki veriyi koyar. Mevcut veri sunucuda ayrıca saklanır.</Bildirim>
            <input type="file" name="dosya" accept=".db,.sqlite,application/octet-stream" required aria-label="Geri yüklenecek yedek dosyası" className="mt-2 block text-sm file:mr-3 file:h-[34px] file:cursor-pointer file:rounded-[4px] file:border file:border-cizgi file:bg-white file:px-3.5 file:text-sm file:font-medium file:text-murekkep hover:file:bg-slate-50" />
            <div className="mt-3"><OnayliButon tur="tehlike" soru="Programdaki bütün veriler seçilen yedektekilerle değiştirilecek (şimdiki veriler ayrıca saklanır). Devam edilsin mi?">Geri Yükle</OnayliButon></div>
          </Grup>
        </form>
      </div>
    </Pencere>
  );
}
