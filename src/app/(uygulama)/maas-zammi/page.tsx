import { CalismaDurumu, filtreOku, OrganizasyonFiltresi } from "@/components/Filtre";
import { Mesajlar } from "@/components/Mesajlar";
import { PersonelSecici } from "@/components/PersonelSecici";
import { Alan, BagButon, Buton, Girdi, Grup, Pencere } from "@/components/ui";
import { yetkiGerekli, sayfaYetkisi } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { donusAdresi, islem, metin, sayi, sayilar, type AramaParametreleri } from "@/lib/form";
import { tlYaz } from "@/lib/veri/islemler";
import { adSoyad, kartGoster, maasZammi, personelListesi } from "@/lib/veri/personel";

export const metadata = { title: "Maaş Artırımı" };

async function zamYap(fd: FormData) {
  "use server";
  const k = await yetkiGerekli("perbilgi");
  await islem(metin(fd, "donus") ?? "/maas-zammi", () => {
    const idler = sayilar(fd, "personel");
    if (!idler.length) throw new Error("En az bir personel seçin.");
    const oran = sayi(fd, "oran");
    if (!oran) throw new Error("Artış oranını girin.");
    const once = metin(fd, "once");
    const uygun = once ? personelListesi({ idler, calisma: "hepsi" }).filter((p) => !p.ise_giris || p.ise_giris < once).map((p) => p.id) : idler;
    const s = maasZammi(uygun, oran);
    const eski = s.reduce((a, x) => a + x.eski, 0);
    const yeni = s.reduce((a, x) => a + x.yeni, 0);
    kayitEkle("Maaş artırımı", `%${oran}, ${s.length} personel`, k.id, "personel");
    return `${s.length} personelin maaşı %${oran} artırıldı. Toplam: ${tlYaz(eski)} → ${tlYaz(yeni)} TL. Eski maaşlar "Eski Maaş" alanında saklandı.`;
  });
}

export default async function MaasZammi({ searchParams }: { searchParams: AramaParametreleri }) {
  await sayfaYetkisi("perbilgi");
  const sp = await searchParams;
  const f = filtreOku(sp);
  const liste = personelListesi(f);
  return (
    <Pencere baslik="Maaş Artırımı">
      <Mesajlar sp={sp} />
      <form className="mb-3">
        <Grup baslik="Seçenekler">
          <OrganizasyonFiltresi f={f} />
          <div className="mt-2 flex items-end justify-between">
            <CalismaDurumu f={f} />
            <Buton>Listele</Buton>
          </div>
        </Grup>
      </form>
      <form action={zamYap} className="grid gap-3">
        <input type="hidden" name="donus" value={donusAdresi("/maas-zammi", sp)} />
        <PersonelSecici personeller={liste.map((p) => ({ id: p.id, kart: kartGoster(p.kart_no), ad: `${adSoyad(p)} — ${tlYaz(p.maas)}` }))} />
        <Grup baslik="Artırım">
          <div className="flex flex-wrap items-end gap-2">
            <Alan etiket="Artış Oranı %"><Girdi name="oran" inputMode="decimal" required className="rakam w-24" /></Alan>
            <Alan etiket="Bu tarihten önce işe girenler" ipucu="Boşsa seçilen herkes"><Girdi type="date" name="once" /></Alan>
          </div>
          <p className="mt-2 text-xs text-slate-500">Maaş ve saat ücreti birlikte artırılır; önceki maaş &quot;Eski Maaş&quot; alanına yazılır.</p>
        </Grup>
        <div className="flex gap-2">
          <Buton tur="ana">Artır</Buton>
          <BagButon href="/">Kapat</BagButon>
        </div>
      </form>
    </Pencere>
  );
}
