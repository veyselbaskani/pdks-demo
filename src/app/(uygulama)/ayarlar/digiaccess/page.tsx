import { Mesajlar } from "@/components/Mesajlar";
import { Bildirim, Buton, Grup, Pencere } from "@/components/ui";
import { yetki } from "@/lib/auth";
import type { AramaParametreleri } from "@/lib/form";
import { digiAccessIslem } from "../actions";

export const metadata = { title: "DigiAccess Aktarımı" };

export default async function DigiAccess({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki("yonetici");
  const sp = await searchParams;
  return (
    <Pencere baslik="DigiAccess Verilerini Aktar">
      <Mesajlar sp={sp} />
      <form action={digiAccessIslem} className="max-w-2xl">
        <Grup baslik="DigiAccess Veritabanı">
          <p className="text-sm">
            DigiAccess klasöründeki veritabanı dosyasını (genellikle <code>DIGIACCESS.GDB</code>) seçin. Program kapalıyken alınmış bir kopya kullanın.
          </p>
          <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
            <li>Bölüm, servis, durum, görev, firma, bordro alanları, tatil ve çalışma saati tabloları, gruplar, yıllık plan ve dönemler</li>
            <li>Personel kartları (bütün alanlarıyla), ek kazanç/kesintiler, izinler, ödemeler, özel kartlar, personel kaydırmaları</li>
            <li>Giriş-çıkış okumaları ve DigiAccess&apos;te elle yapılmış düzeltmeler</li>
          </ul>
          <Bildirim tur="uyari">Aynı kayıtlar tekrar aktarılırsa güncellenir; mevcut okumalar çoğaltılmaz.</Bildirim>
          <input type="file" name="dosya" accept=".gdb,.GDB,.fdb" required aria-label="DigiAccess veritabanı dosyası (DATABASE.GDB)" className="mt-2 block text-sm file:mr-3 file:h-[34px] file:cursor-pointer file:rounded-[4px] file:border file:border-cizgi file:bg-white file:px-3.5 file:text-sm file:font-medium file:text-murekkep hover:file:bg-slate-50" />
          <div className="mt-3"><Buton tur="ana">Aktar</Buton></div>
        </Grup>
      </form>
    </Pencere>
  );
}
