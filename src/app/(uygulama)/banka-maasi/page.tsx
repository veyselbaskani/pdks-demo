import { BankaAktarimi } from "@/components/BankaAktarimi";
import { Mesajlar } from "@/components/Mesajlar";
import { OnayliButon } from "@/components/OnayliButon";
import { BagButon, Bos, butonSinifi, Grup, Pencere, Tablo } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { param, type AramaParametreleri } from "@/lib/form";
import { tlYaz } from "@/lib/pdks/para";
import { ayAdi, ayEkle, buAy, tarihYaz } from "@/lib/pdks/zaman";
import { bankaKayitlari } from "@/lib/veri/bankaOdeme";
import { bankaSilIslem } from "./actions";

export const metadata = { title: "Banka Maaşı Aktarımı" };

export default async function BankaMaasi({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const yaz = yetkiliMi(k, "perbilgi");
  // Bankaya yatan maaş ay bittikten sonra gelir: varsayılan geçen ay
  const istenen = param(sp, "ay");
  const ay = istenen && /^\d{4}-\d{2}$/.test(istenen) ? istenen : ayEkle(buAy(), -1);
  const kayitlar = bankaKayitlari(ay);
  const toplam = kayitlar.reduce((a, r) => a + r.net, 0);
  return (
    <Pencere
      baslik="Banka Maaşı Aktarımı"
      aciklama="Mali müşavir bordrosundaki bankaya yatan net maaşlar, personelin o ayki ödenecek tutarından kendiliğinden düşülür; kalan elden ödenir."
      eylemler={
        <a href="/api/banka-sablon" download className={butonSinifi("ikincil")}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
            <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
          </svg>
          Şablon İndir
        </a>
      }
    >
      <Mesajlar sp={sp} />
      <BankaAktarimi varsayilanAy={ay} yaz={yaz} />

      <Grup
        baslik={`Kayıtlı banka tutarları — ${ayAdi(ay)}`}
        eylem={
          <form className="flex items-center gap-2">
            <label className="text-xs text-soluk" htmlFor="banka-ay">Ay</label>
            <input id="banka-ay" type="month" name="ay" defaultValue={ay} className="h-7 rounded-[4px] border border-cizgi bg-white px-2 text-[13px]" />
            <button className={butonSinifi("ikincil", true)}>Göster</button>
          </form>
        }
      >
        {kayitlar.length ? (
          <div className="grid gap-3">
            <Tablo yukseklik="max-h-[50vh]">
              <thead>
                <tr><th>Personel</th><th>Dönem</th><th className="text-right">Bankaya yatan (TL)</th><th>Aktarım tarihi</th></tr>
              </thead>
              <tbody>
                {kayitlar.map((r) => (
                  <tr key={r.personelId}>
                    <td>{r.ad}</td>
                    <td className="rakam text-soluk">{tarihYaz(r.bas)} – {tarihYaz(r.son)}</td>
                    <td className="rakam text-right">{tlYaz(r.net)}</td>
                    <td className="rakam text-soluk">{tarihYaz(r.tarih)}</td>
                  </tr>
                ))}
                <tr className="font-semibold [&>td]:border-t-2 [&>td]:border-murekkep">
                  <td>Toplam ({kayitlar.length} personel)</td><td /><td className="rakam text-right">{tlYaz(toplam)}</td><td />
                </tr>
              </tbody>
            </Tablo>
            <div className="flex flex-wrap items-center gap-2">
              <BagButon href={`/bordro`}>Bordroda Gör</BagButon>
              <BagButon href={`/pusula`}>Pusulada Gör</BagButon>
              {yaz && (
                <form action={bankaSilIslem} className="ml-auto">
                  <input type="hidden" name="ay" value={ay} />
                  <OnayliButon tur="tehlikeCizgi" soru={`${ayAdi(ay)} için kayıtlı ${kayitlar.length} personelin banka tutarı silinecek; ödenecek tutarlar yeniden artar. Emin misiniz ?`}>
                    Bu Ayın Banka Tutarlarını Sil
                  </OnayliButon>
                </form>
              )}
            </div>
          </div>
        ) : (
          <Bos>{ayAdi(ay)} için henüz banka tutarı aktarılmamış. Yukarıdan mali müşavir bordrosunu yükleyin.</Bos>
        )}
      </Grup>
    </Pencere>
  );
}
