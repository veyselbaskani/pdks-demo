import { filtreOku, KartAraligi, OrganizasyonFiltresi } from "@/components/Filtre";
import { Mesajlar } from "@/components/Mesajlar";
import { RaporTablosu } from "@/components/RaporTablosu";
import { Alan, BagButon, Buton, Girdi, Grup, Pencere, Radyo, Tablo } from "@/components/ui";
import { yetki } from "@/lib/auth";
import { ayarOku } from "@/lib/db";
import type { AramaParametreleri } from "@/lib/form";
import { tarihAraligi } from "@/lib/raporlar/genel";
import { logoEslesme, logoTransferRaporu } from "@/lib/raporlar/logo";
import { bordroAlaniKayitlari, firmaAdi } from "@/lib/veri/tanimlar";
import { logoAyarIslem } from "../../ayarlar/actions";

export const metadata = { title: "Bordro Transfer Modülü (Logo Windows)" };

export default async function LogoTransfer({ searchParams }: { searchParams: AramaParametreleri }) {
  await yetki();
  const sp = await searchParams;
  const f = filtreOku(sp);
  const { bas, son } = tarihAraligi(sp);
  const e = logoEslesme();
  const goster = !!sp.bas;
  const sorgu = new URLSearchParams(Object.entries(sp).filter((x): x is [string, string] => typeof x[1] === "string" && !["mesaj", "hata"].includes(x[0])));
  return (
    <Pencere baslik="Bordro Transfer Modülü (Logo Windows)" genis>
      <Mesajlar sp={sp} />
      <div className="grid gap-3 lg:grid-cols-[360px_1fr]">
        <form action={logoAyarIslem}>
          <Grup baslik="Bordro Alanları">
            <Tablo>
              <thead>
                <tr><th>Bordro Alanı</th><th>Logo Puantaj Kodu</th></tr>
              </thead>
              <tbody>
                {bordroAlaniKayitlari().map((a) => (
                  <tr key={a.kod}>
                    <td>{a.ad}</td>
                    <td><Girdi name={`kod_${a.kod}`} aria-label={`${a.ad} için Logo puantaj kodu`} defaultValue={e[a.kod] ?? ""} className="w-32" /></td>
                  </tr>
                ))}
              </tbody>
            </Tablo>
            <div className="mt-2 grid gap-1">
              <Radyo name="bicim" value="klasik" defaultChecked={(ayarOku("logo_saat_bicimi") ?? "klasik") === "klasik"} etiket="Klasik Saat Formatı (07:30)" />
              <Radyo name="bicim" value="ondalik" defaultChecked={ayarOku("logo_saat_bicimi") === "ondalik"} etiket="Ondalık Saat Formatı (07,50)" />
            </div>
            <div className="mt-3"><Buton>Ayarları Kaydet</Buton></div>
          </Grup>
        </form>
        <div>
          <form className="grid gap-2">
            <Grup baslik="Filitreleme">
              <div className="flex flex-wrap items-end gap-2">
                <KartAraligi f={f} />
                <Alan etiket="Başlangıç Tarihi"><Girdi type="date" name="bas" defaultValue={bas} /></Alan>
                <Alan etiket="Bitiş Tarihi"><Girdi type="date" name="son" defaultValue={son} /></Alan>
              </div>
              <div className="mt-2"><OrganizasyonFiltresi f={f} /></div>
            </Grup>
            <div className="flex gap-2">
              <Buton tur="ana">Göster</Buton>
              {goster && <BagButon href={`/api/excel?rapor=logo&${sorgu}`} prefetch={false}>Aktar (Excel)</BagButon>}
            </div>
          </form>
          {goster && (
            <div className="mt-3">
              {!Object.keys(e).length && <p className="mb-2 text-sm text-amber-700">Önce soldan bordro alanlarına Logo puantaj kodlarını yazıp kaydedin.</p>}
              <RaporTablosu r={logoTransferRaporu(sp)} firma={firmaAdi()} />
            </div>
          )}
        </div>
      </div>
    </Pencere>
  );
}
