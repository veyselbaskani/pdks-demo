import { Mesajlar } from "@/components/Mesajlar";
import { Alan, BagButon, Buton, Grup, Pencere, Secim } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import type { AramaParametreleri } from "@/lib/form";
import { bordroAlaniKayitlari, cezaAyarlari } from "@/lib/veri/tanimlar";
import { cezaIslem } from "../actions";

export const metadata = { title: "Ceza Kesintileri" };

export default async function Ceza({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const c = cezaAyarlari();
  const alanlar = bordroAlaniKayitlari().map((a) => ({ deger: a.kod, ad: a.ad }));
  // DigiAccess TDevcezaF: yukarıdan aşağı aynı sıra
  const kutular: [string, string, number | null][] = [
    ["ceza_ekleme_alani", "Cezaların Ekleneceği Alan", c.eklemeAlani],
    ["devamsizlik_alani", "Devamsızlığın Kesileceği Alan", c.devamsizlikAlani],
    ["ceza_alani_1", "Cezanın Kesileceği Alan 1", c.kesintiAlanlari[0]],
    ["ceza_alani_2", "Cezanın Kesileceği Alan 2", c.kesintiAlanlari[1]],
    ["ceza_alani_3", "Cezanın Kesileceği Alan 3", c.kesintiAlanlari[2]],
  ];
  return (
    <Pencere baslik="Ceza Kesintileri">
      <Mesajlar sp={sp} />
      <form action={cezaIslem} className="max-w-xl">
        <Grup baslik="Ceza Kesintileri">
          <div className="grid gap-2">
            {kutular.map(([ad, etiket, deger]) => (
              <Alan key={ad} etiket={etiket}>
                <Secim name={ad} defaultValue={deger ?? ""} bos="" secenekler={alanlar} />
              </Alan>
            ))}
          </div>
        </Grup>
        <p className="mt-2 text-xs text-slate-500">
          Aylık puantajda devamsızlık, eksik, geç ve erken süreleri &quot;Cezaların Ekleneceği Alan&quot;a eklenir; devamsızlık cezası
          &quot;Devamsızlığın Kesileceği Alan&quot;dan, diğer cezalar sırayla Alan 1, 2 ve 3&apos;ten düşülür. Ceza yüzdeleri Günlük Çalışma
          Saatleri tablolarında tanımlanır.
        </p>
        <div className="mt-3 flex gap-2">
          {yetkiliMi(k, "bordro") && <Buton tur="ana">Kaydet</Buton>}
          <BagButon href="/">Kapat</BagButon>
        </div>
      </form>
    </Pencere>
  );
}
