import { filtreOku, KartAraligi, OrganizasyonFiltresi } from "@/components/Filtre";
import { DonemSecici } from "@/components/DonemSecici";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, BagButon, Buton, Girdi, Grup, Pencere, Sekmeler } from "@/components/ui";
import { yetki, yetkiGerekli } from "@/lib/auth";
import { kayitEkle } from "@/lib/db";
import { islem, metin, param, sayi, zorunlu, type AramaParametreleri } from "@/lib/form";
import { buAy, ayinGunleri, bugun, tarihYaz } from "@/lib/pdks/zaman";
import { puantajKaydet, sonHesaplama } from "@/lib/veri/puantaj";
import { donemGetir, donemler } from "@/lib/veri/tanimlar";

export const metadata = { title: "Günlük ve Aylık Puantaj İşlemleri" };

async function hesapla(fd: FormData) {
  "use server";
  const k = await yetkiGerekli("puantaj");
  const sekme = metin(fd, "sekme") ?? "gunluk";
  await islem(`/puantaj?sekme=${sekme}`, () => {
    let bas: string;
    let son: string;
    if (sekme === "aylik" && sayi(fd, "donem")) {
      const d = donemGetir(sayi(fd, "donem")!);
      if (!d) throw new Error("Dönem bulunamadı.");
      bas = d.baslangic;
      son = d.bitis;
    } else {
      bas = zorunlu(fd, "bas", "Başlangıç tarihi");
      son = zorunlu(fd, "son", "Bitiş tarihi");
    }
    if (son < bas) throw new Error("Bitiş tarihi başlangıçtan önce olamaz.");
    const f = {
      grup: sayi(fd, "grup") ?? undefined,
      bolum: sayi(fd, "bolum") ?? undefined,
      servis: sayi(fd, "servis") ?? undefined,
      durum: sayi(fd, "durum") ?? undefined,
      gorev: sayi(fd, "gorev") ?? undefined,
      firma: sayi(fd, "firma") ?? undefined,
      kartBas: metin(fd, "kbas") ?? undefined,
      kartBit: metin(fd, "kbit") ?? undefined,
    };
    const t0 = Date.now();
    const r = puantajKaydet(bas, son, f);
    kayitEkle(sekme === "aylik" ? "Aylık puantaj hesaplandı" : "Günlük puantaj hesaplandı", `${tarihYaz(bas)} – ${tarihYaz(son)}: ${r.personel} personel, ${r.gun} gün`, k.id, "puantaj");
    return `İşlem yapılan personel sayısı = ${r.personel}, gün sayısı = ${r.gun} (${((Date.now() - t0) / 1000).toFixed(1)} sn). ${tarihYaz(bas)} – ${tarihYaz(son)}`;
  });
}

export default async function Puantaj({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki();
  const sp = await searchParams;
  const sekme = param(sp, "sekme") ?? "gunluk";
  const f = filtreOku(sp);
  const ay = buAy();
  const dl = donemler();
  const buDonem = dl.find((d) => d.baslangic <= bugun() && d.bitis >= bugun());
  const son = sonHesaplama();
  return (
    <Pencere baslik="Günlük ve Aylık Puantaj İşlemleri">
      <Mesajlar sp={sp} />
      <Sekmeler
        aktif={sekme}
        sekmeler={[
          { anahtar: "gunluk", ad: "Günlük Puantaj", href: "/puantaj?sekme=gunluk" },
          { anahtar: "aylik", ad: "Aylık Puantaj", href: "/puantaj?sekme=aylik" },
        ]}
      />
      <form action={hesapla} className="grid gap-3">
        <input type="hidden" name="sekme" value={sekme} />
        {sekme === "gunluk" ? (
          <Grup baslik="Tarih ve Kart Aralığı">
            <div className="flex flex-wrap items-end gap-2">
              <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas" defaultValue={`${ay}-01`} /></Alan>
              <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="son" defaultValue={bugun()} /></Alan>
              <KartAraligi f={f} />
            </div>
          </Grup>
        ) : (
          <Grup baslik="Dönem">
            <div className="flex flex-wrap items-end gap-2">
              {/* Hesaplama formu: dönem seçilince yalnızca tarihler dolar, Hesapla'ya basılınca hesaplanır */}
              <DonemSecici
                donemler={dl}
                secili={buDonem?.kod}
                bas={buDonem?.baslangic ?? `${ay}-01`}
                son={buDonem?.bitis ?? ayinGunleri(ay).at(-1)}
                gonder={false}
                etiketler={["Dönem", "Dönem Başlangıç Tarihi", "Dönem Bitiş Tarihi"]}
                bos="Tarih aralığı kullan"
                tarihliAd
                className="w-96"
              />
              <KartAraligi f={f} />
            </div>
          </Grup>
        )}
        <Grup baslik="Filitreler">
          <OrganizasyonFiltresi f={f} />
        </Grup>
        <div className="flex flex-wrap items-center gap-2">
          <Buton tur="ana">Hesapla</Buton>
          <BagButon href="/puantaj-sonuclari">Puantaj Sonuçları</BagButon>
          <span className="text-xs text-slate-500">Son hesaplama: {son ?? "henüz yok"}</span>
        </div>
      </form>
      <p className="mt-3 text-xs text-slate-500">
        Hesaplama; yıllık çalışma planındaki günlük çalışma saatleri tablolarına, tatil tablolarına, izinlere ve giriş-çıkışlara göre yapılır.
        Giriş-çıkış, izin veya plan değiştiğinde ilgili tarihleri yeniden hesaplayın.
      </p>
    </Pencere>
  );
}
