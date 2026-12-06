import { Mesajlar } from "@/components/Mesajlar";
import { OnayliButon } from "@/components/OnayliButon";
import { Alan, BagButon, Buton, Girdi, Grup, Pencere, Secim, Sekmeler, Tablo } from "@/components/ui";
import { sayfaYetkisi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { bugun, gunEkle, tarihYaz } from "@/lib/pdks/zaman";
import { kartGoster, personelGetir, personelListesi } from "@/lib/veri/personel";
import { personelPlani } from "@/lib/veri/plan";
import { puantajTablolari, tatilTablolari } from "@/lib/veri/tanimlar";
import { kaydirmaIslem } from "../actions";

export const metadata = { title: "Süreli Personel Kaydırma" };

const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

export default async function Kaydirma({ searchParams }: { searchParams: AramaParametreleri }) {
  await sayfaYetkisi("yplan");
  const sp = await searchParams;
  const id = Number(param(sp, "id")) || undefined;
  const p = id ? personelGetir(id) : undefined;
  const sekme = param(sp, "sekme") === "tatil" ? "tatil" : "mesai";
  const tablolar = sekme === "mesai" ? puantajTablolari() : tatilTablolari();
  const secenekler = [{ deger: "0", ad: "(Kişiye özel planı kaldır)" }, ...tablolar.map((t) => ({ deger: t.kod, ad: `${t.kod} - ${t.ad}` }))];
  const plan = p ? personelPlani(sekme, p.id) : [];

  return (
    <Pencere baslik="Süreli Personel Kaydırma" eylemler={p && <BagButon kucuk href={`/personel?id=${p.id}`}>Personel Kartı</BagButon>}>
      <Mesajlar sp={sp} />
      <form className="mb-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="sekme" value={sekme} />
        <Alan etiket="Personel">
          <Secim name="id" defaultValue={id ?? ""} bos="" secenekler={personelListesi({ calisma: "aktif" }).map((x) => ({ deger: x.id, ad: `${kartGoster(x.kart_no)} ${x.ad} ${x.soyad}` }))} className="w-72" />
        </Alan>
        <Buton>Seç</Buton>
        {p && (
          <div className="ml-4 flex gap-4 pb-1.5 text-sm">
            <span>Kart No: <b className="rakam">{kartGoster(p.kart_no)}</b></span>
            <span>Adı: <b>{p.ad}</b></span>
            <span>Soyadı: <b>{p.soyad}</b></span>
          </div>
        )}
      </form>
      {p && (
        <>
          <Sekmeler
            aktif={sekme}
            sekmeler={[
              { anahtar: "tatil", ad: "Tatiller", href: `/personel/kaydirma?id=${p.id}&sekme=tatil` },
              { anahtar: "mesai", ad: "Çalışma Planı", href: `/personel/kaydirma?id=${p.id}&sekme=mesai` },
            ]}
          />
          <div className="grid gap-3 lg:grid-cols-[1fr_420px]">
            <form action={kaydirmaIslem}>
              <input type="hidden" name="personel_id" value={p.id} />
              <input type="hidden" name="tur" value={sekme} />
              <Grup baslik={sekme === "mesai" ? "Kullanılacak Mesai Tabloları" : "Kullanılacak Tatil Tabloları"}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {GUNLER.map((g, i) => (
                    <Alan key={g} etiket={g}><Secim name={`g${i + 1}`} defaultValue="" bos="(Grubun planı)" secenekler={secenekler} /></Alan>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas" defaultValue={bugun()} required /></Alan>
                  <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="son" defaultValue={gunEkle(bugun(), 6)} required /></Alan>
                  <Buton tur="ana">Aktar</Buton>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Seçilen tarihlerde personel kendi grubunun yıllık planı yerine burada seçilen tablolarla hesaplanır. &quot;(Grubun planı)&quot; bırakılan günler değişmez; &quot;(Kişiye özel planı kaldır)&quot; seçilen günler yeniden grubun planıyla hesaplanır.
                </p>
              </Grup>
            </form>
            <form action={kaydirmaIslem}>
              <input type="hidden" name="personel_id" value={p.id} />
              <input type="hidden" name="tur" value={sekme} />
              <Tablo yukseklik="max-h-[55vh]">
                <thead>
                  <tr><th></th><th>Planlama Tarihi</th><th>{sekme === "mesai" ? "Kullanılan Mesai Tablosu Adı" : "Kullanılan Tatil Tablosu"}</th></tr>
                </thead>
                <tbody>
                  {plan.map((x) => (
                    <tr key={x.tarih}>
                      <td><input type="checkbox" name="tarih" value={x.tarih} className="accent-blue-600" /></td>
                      <td className="rakam">{tarihYaz(x.tarih)}</td>
                      <td>{x.tablo ? `${x.tablo} - ${x.ad ?? "?"}` : "(Boş)"}</td>
                    </tr>
                  ))}
                  {!plan.length && <tr><td colSpan={3} className="text-center text-slate-500">Kaydırma yok.</td></tr>}
                </tbody>
              </Tablo>
              {!!plan.length && (
                <div className="mt-2 flex gap-1.5">
                  <OnayliButon tur="tehlike" name="sil" value="secili" soru="Personelin seçili tarihteki planını silmek istediğinizden emin misiniz ?">Sil</OnayliButon>
                  <OnayliButon tur="tehlikeCizgi" name="sil" value="hepsi" soru="Personelin tüm çalışma planını silmek istediğinizden emin misiniz ?">Tümünü Sil</OnayliButon>
                </div>
              )}
            </form>
          </div>
        </>
      )}
    </Pencere>
  );
}
