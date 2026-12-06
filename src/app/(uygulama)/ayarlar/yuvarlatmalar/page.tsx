import Link from "next/link";
import { OnayliButon } from "@/components/OnayliButon";
import { Mesajlar } from "@/components/Mesajlar";
import { Alan, Buton, Girdi, Grup, Pencere, Radyo, SaatGirdi, Secim, Sekmeler, Tablo } from "@/components/ui";
import { yetki, yetkiliMi } from "@/lib/auth";
import { ayarOku } from "@/lib/db";
import { param, type AramaParametreleri } from "@/lib/form";
import { saatDk } from "@/lib/pdks/hesap";
import { tlYaz } from "@/lib/veri/islemler";
import { saatYuvarlamalari } from "@/lib/veri/tanimlar";
import { ucretYuvarlamaIslem, yuvarlamaIslem } from "../actions";

export const metadata = { title: "Yuvarlatmalar" };

export default async function Yuvarlatmalar({ searchParams }: { searchParams: AramaParametreleri }) {
  const k = await yetki();
  const sp = await searchParams;
  const sekme = param(sp, "sekme") === "saat" ? "saat" : "puantaj";
  const yaz = yetkiliMi(k, "hesaplamat");
  const l = saatYuvarlamalari();
  const id = Number(param(sp, "id")) || undefined;
  const y = l.find((x) => x.id === id);
  return (
    <Pencere baslik="Yuvarlatmalar">
      <Mesajlar sp={sp} />
      <Sekmeler
        aktif={sekme}
        sekmeler={[
          { anahtar: "puantaj", ad: "Puantaj Sonuçları", href: "/ayarlar/yuvarlatmalar" },
          { anahtar: "saat", ad: "Giriş Çıkış Saatleri", href: "/ayarlar/yuvarlatmalar?sekme=saat" },
        ]}
      />
      {sekme === "puantaj" ? (
        <form action={ucretYuvarlamaIslem} className="max-w-lg">
          <Grup baslik="Puantaj Sonuçları">
            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <Alan etiket="Ücret Yuvarlaması (TL)" ipucu="0,01 = kuruşa; 1,00 = tam liraya"><Girdi name="ucret" defaultValue={tlYaz(Number(ayarOku("ucret_yuvarlama") ?? 1))} className="rakam w-28" /></Alan>
              <Alan etiket="Yön"><Secim name="ucret_yon" defaultValue={ayarOku("ucret_yuvarlama_yon") ?? "+"} secenekler={[{ deger: "+", ad: "+" }, { deger: "-", ad: "-" }]} /></Alan>
              <Alan etiket="Fazla Mesai Saat Yuvarlaması (dakika)" ipucu="Günlük fazla mesai bu adıma aşağı yuvarlanır (DigiAccess: 10)"><Girdi type="number" name="saat" min={1} max={60} defaultValue={ayarOku("mesai_yuvarlama") ?? "10"} className="w-24" /></Alan>
              <Alan etiket="Yön"><Secim name="saat_yon" defaultValue="-" secenekler={[{ deger: "-", ad: "-" }]} disabled /></Alan>
            </div>
            {yaz && <div className="mt-3"><Buton tur="ana">Kaydet</Buton></div>}
          </Grup>
        </form>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
          <Tablo yukseklik="max-h-[60vh]">
            <thead>
              <tr><th>Başla</th><th>Bitir</th><th>Y.Saat</th><th>Tür</th></tr>
            </thead>
            <tbody>
              {l.map((x) => (
                <tr key={x.id} className={x.id === id ? "bg-blue-100" : ""}>
                  <td className="rakam"><Link href={`/ayarlar/yuvarlatmalar?sekme=saat&id=${x.id}`} className="block">{saatDk(x.bas)}</Link></td>
                  <td className="rakam">{saatDk(x.bit)}</td>
                  <td className="rakam">{saatDk(x.yeni)}</td>
                  <td>{x.tur === "giris" ? "Giriş" : "Çıkış"}</td>
                </tr>
              ))}
              {!l.length && <tr><td colSpan={4} className="text-center text-slate-500">Yuvarlama tanımlı değil.</td></tr>}
            </tbody>
          </Tablo>
          <form action={yuvarlamaIslem}>
            {y && <input type="hidden" name="id" value={y.id} />}
            <Grup baslik={y ? "Yuvarlamayı Değiştir" : "Yeni Yuvarlama"}>
              <div className="flex flex-wrap items-end gap-2">
                <Alan etiket="Saat"><SaatGirdi name="bas" deger={y?.bas} /></Alan>
                <span className="pb-1.5 text-sm">ile</span>
                <Alan etiket="Saat"><SaatGirdi name="bit" deger={y?.bit} /></Alan>
                <span className="pb-1.5 text-sm">arası</span>
                <Alan etiket="Yuv. Saat"><SaatGirdi name="yeni" deger={y?.yeni} /></Alan>
              </div>
              <div className="mt-2 flex gap-4">
                <Radyo name="tur" value="giris" defaultChecked={(y?.tur ?? "giris") === "giris"} etiket="Giriş" />
                <Radyo name="tur" value="cikis" defaultChecked={y?.tur === "cikis"} etiket="Çıkış" />
              </div>
              <p className="mt-2 text-xs text-slate-500">Örnek: giriş 07:45 ile 08:00 arası okumalar 08:00 sayılsın.</p>
              {yaz && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Buton tur="ana" name="islem" value="kaydet">{y ? "Değiştir" : "Kaydet"}</Buton>
                  {y && <OnayliButon tur="tehlike" name="islem" value="sil" formNoValidate soru="Seçili olan yuvarlama tanımlamasını silmek istediğinizden emin misiniz ?">Sil</OnayliButon>}
                  <OnayliButon tur="tehlikeCizgi" name="islem" value="tumunu_sil" formNoValidate soru="Tüm yuvarlama tanımlamalarını silmek istediğinizden emin misiniz ?">Tümünü Sil</OnayliButon>
                  {y && <Link className="self-center text-sm text-blue-700 underline" href="/ayarlar/yuvarlatmalar?sekme=saat">Yeni</Link>}
                </div>
              )}
            </Grup>
          </form>
        </div>
      )}
    </Pencere>
  );
}
