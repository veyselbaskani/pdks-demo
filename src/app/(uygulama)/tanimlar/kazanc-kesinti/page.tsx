import { Mesajlar } from "@/components/Mesajlar";
import { TanimDugmeleri, TanimDuzeni } from "@/components/TanimDuzeni";
import { Alan, Girdi, Grup, Onay, Pencere } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { kazancKesintiTurleri } from "@/lib/veri/tanimlar";
import { kazancKesintiIslem } from "../actions";

export const metadata = { title: "Personel Kesinti Türleri" };

export default async function KazancKesinti({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const l = kazancKesintiTurleri();
  const kod = Number(param(sp, "kod")) || undefined;
  const t = l.find((x) => x.kod === kod);
  return (
    <Pencere baslik="Personel Kesinti Türleri">
      <Mesajlar sp={sp} />
      <TanimDuzeni liste={l.map((x) => ({ anahtar: x.kod, ad: x.ad, href: `/tanimlar/kazanc-kesinti?kod=${x.kod}`, ek: x.isaret === "-" ? "kesinti (−)" : "kazanç (+)" }))} secili={kod} yeniHref="/tanimlar/kazanc-kesinti">
        <form action={kazancKesintiIslem}>
          {t && <input type="hidden" name="kod" value={t.kod} />}
          <Grup baslik="Kesinti Türü">
            <Alan etiket="Kesinti Türünün Adı"><Girdi name="ad" defaultValue={t?.ad} required /></Alan>
            <div className="mt-2"><Onay name="eksi" defaultChecked={t ? t.isaret === "-" : true} etiket="Hesaplamada eksi ( - ) değer olarak göster" /></div>
          </Grup>
          <TanimDugmeleri secili={!!t} ad="kesinti ve kazanç türü" yaz={yetkiliMi(k, "ekkk")} />
        </form>
      </TanimDuzeni>
    </Pencere>
  );
}
