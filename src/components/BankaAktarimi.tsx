"use client";

import { useActionState, useMemo, useState } from "react";
import { bankaKaydetIslem, bankaOnizleIslem, type OnizlemeDurumu } from "@/app/(uygulama)/banka-maasi/actions";
import type { OnizlemeSatiri } from "@/lib/veri/bankaOdeme";
import { tlYaz } from "@/lib/pdks/para";
import { Alan, Bildirim, Buton, Etiket, Grup, type EtiketRengi } from "./ui";

const NEDEN: Record<string, { ad: string; renk: EtiketRengi }> = {
  hatirlanan: { ad: "Önceki seçim", renk: "yesil" },
  tckn: { ad: "TCKN eşleşti", renk: "yesil" },
  kart: { ad: "Kart no eşleşti", renk: "yesil" },
  ad: { ad: "Ad eşleşti", renk: "yesil" },
};

const dosyaSinifi =
  "block w-full text-sm text-soluk file:mr-3 file:h-[34px] file:cursor-pointer file:rounded-[4px] file:border file:border-cizgi file:bg-white file:px-3.5 file:text-sm file:font-medium file:text-murekkep hover:file:bg-slate-50";

/**
 * Banka maaşı aktarımı: 1) Excel'i seç → 2) satırları personelle eşleştir (otomatik eşleşmeyenleri seç) → 3) kaydet.
 * Önizleme sunucuda hazırlanır, hiçbir şey kaydedilmez; kaydetmede yalnız personel seçilmiş satırlar gider.
 */
export function BankaAktarimi({ varsayilanAy, yaz }: { varsayilanAy: string; yaz: boolean }) {
  const [durum, oku, okunuyor] = useActionState<OnizlemeDurumu, FormData>(bankaOnizleIslem, {});
  const o = durum.onizleme;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Grup baslik="1. Dosyayı seçin">
        <form action={oku} className="grid gap-3">
          <p className="text-[13px] text-soluk">
            Mali müşavirin gönderdiği maaş bordrosu (.xlsx). Program &quot;Adı Soyadı&quot;, &quot;TCKN&quot; ve &quot;N.Ödenen&quot; sütunlarını ve bordronun ayını kendisi bulur.
            Bordronuz yoksa sağ üstteki <b>Şablon İndir</b> ile listeyi indirip tutarları yazın.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <Alan etiket="Bordro dosyası" className="min-w-0 flex-1 sm:max-w-md">
              <input type="file" name="dosya" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className={dosyaSinifi} />
            </Alan>
            <Buton tur={o ? "ikincil" : "ana"} disabled={!yaz || okunuyor}>
              {okunuyor ? "Okunuyor…" : o ? "Başka Dosya Oku" : "Dosyayı Oku"}
            </Buton>
          </div>
          {!yaz && <Bildirim tur="uyari">Bu işlem için &quot;Personel Bilgisi&quot; yetkisi gerekir.</Bildirim>}
          {durum.hata && <Bildirim tur="hata">{durum.hata}</Bildirim>}
        </form>
      </Grup>
      {/* Yeni dosya okununca eşleştirme baştan başlasın */}
      {o && <Eslestirme key={durum.surum} o={o} varsayilanAy={o.ay ?? varsayilanAy} />}
    </div>
  );
}

function Eslestirme({ o, varsayilanAy }: { o: NonNullable<OnizlemeDurumu["onizleme"]>; varsayilanAy: string }) {
  const [secim, setSecim] = useState<(number | null)[]>(() => o.satirlar.map((s) => (s.neden && s.neden !== "oneri" ? s.personelId : null)));
  const [ay, setAy] = useState(varsayilanAy);
  const adi = useMemo(() => new Map(o.personeller.map((p) => [p.id, p.ad])), [o.personeller]);
  const secilen = new Set(secim.filter((x): x is number => x !== null));
  const eslesen = secim.filter((x) => x !== null).length;
  const toplam = o.satirlar.reduce((a, s, i) => a + (secim[i] !== null ? s.net : 0), 0);
  const kayit = o.satirlar.flatMap((s, i) => (secim[i] !== null ? [{ personelId: secim[i]!, net: s.net, anahtar: s.anahtar }] : []));
  const sec = (i: number, id: number | null) => setSecim((l) => l.map((x, j) => (j === i ? id : x)));
  const aktifler = o.personeller.filter((p) => p.aktif);
  const ayrilanlar = o.personeller.filter((p) => !p.aktif);

  const secenekler = (i: number) => (
    <>
      <option value="">— Aktarılmasın —</option>
      <optgroup label="Çalışanlar">
        {aktifler.map((p) => (
          <option key={p.id} value={p.id} disabled={secilen.has(p.id) && secim[i] !== p.id}>
            {p.ad}
          </option>
        ))}
      </optgroup>
      {ayrilanlar.length > 0 && (
        <optgroup label="İşten ayrılanlar">
          {ayrilanlar.map((p) => (
            <option key={p.id} value={p.id} disabled={secilen.has(p.id) && secim[i] !== p.id}>
              {p.ad}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );

  return (
    <Grup baslik="2. Personelle eşleştirin ve kaydedin" eylem={<span className="text-xs text-soluk">{o.dosyaAdi}</span>}>
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-2 text-[13px]" role="status">
          <Etiket renk="gri">{o.satirlar.length} satır</Etiket>
          <Etiket renk="yesil">{eslesen} eşleşti</Etiket>
          {o.satirlar.length - eslesen > 0 && <Etiket renk="sari">{o.satirlar.length - eslesen} satır seçilmedi (aktarılmaz)</Etiket>}
          <Etiket renk="mor">Aktarılacak toplam: {tlYaz(toplam)} TL</Etiket>
        </div>
        {o.uyarilar.map((u) => (
          <Bildirim key={u} tur="uyari">{u}</Bildirim>
        ))}
        {o.satirlar.length - eslesen > 0 && (
          <p className="text-[13px] text-soluk">
            Mali müşavirdeki resmî ad programdaki adla aynı değilse kişiyi listeden seçin. Seçiminiz hatırlanır; sonraki aylarda bu kişi kendiliğinden eşleşir.
            Programda karşılığı olmayan satırları &quot;Aktarılmasın&quot; bırakın.
          </p>
        )}
        <div className="overflow-auto rounded-[6px] border border-cizgi">
          <table className="w-full border-collapse text-[13px] [&_td]:border-b [&_td]:border-cizgi [&_td]:px-3 [&_td]:py-1.5 [&_th]:border-b [&_th]:border-cizgi [&_th]:bg-kagit [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-medium [&_th]:text-soluk">
            <thead>
              <tr>
                <th>Bordrodaki ad</th>
                <th>TCKN</th>
                <th className="text-right">Bankaya yatan</th>
                <th>Programdaki personel</th>
                <th>Durum</th>
              </tr>
            </thead>
            <tbody>
              {o.satirlar.map((s: OnizlemeSatiri, i) => {
                const oneri = s.neden === "oneri" && s.personelId !== null && secim[i] === null && !secilen.has(s.personelId) ? s.personelId : null;
                const n = secim[i] !== null ? (secim[i] === s.personelId && s.neden && s.neden !== "oneri" ? NEDEN[s.neden] : { ad: "Elle seçildi", renk: "mor" as const }) : null;
                return (
                  <tr key={s.satirNo} className={secim[i] === null ? "bg-k-uyari-acik/40" : ""}>
                    <td className="font-medium whitespace-nowrap">{s.ad}</td>
                    <td className="rakam text-soluk">{s.tckn ?? "—"}</td>
                    <td className="rakam text-right whitespace-nowrap">{tlYaz(s.net)}</td>
                    <td className="min-w-64">
                      <select
                        aria-label={`${s.ad} için programdaki personel`}
                        value={secim[i] ?? ""}
                        onChange={(e) => sec(i, e.target.value ? Number(e.target.value) : null)}
                        className="h-[32px] w-full rounded-[4px] border border-cizgi bg-white px-2 text-[13px] focus:border-damga focus:outline-none focus:ring-2 focus:ring-damga/15"
                      >
                        {secenekler(i)}
                      </select>
                      {oneri !== null && (
                        <button type="button" onClick={() => sec(i, oneri)} className="mt-1 cursor-pointer rounded-[4px] border border-dashed border-damga/50 px-1.5 py-0.5 text-xs text-damga hover:bg-damga-acik" title="Adı benzeyen personel; doğruysa tıklayın">
                          Öneri: {adi.get(oneri)} — seç
                        </button>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      {n ? (
                        <Etiket renk={n.renk}>{n.ad}</Etiket>
                      ) : (
                        <Etiket renk="sari">Seçilmedi</Etiket>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <form action={bankaKaydetIslem} className="flex flex-wrap items-end gap-3 border-t border-cizgi pt-3">
          <input type="hidden" name="satirlar" value={JSON.stringify(kayit)} />
          <input type="hidden" name="dosya_adi" value={o.dosyaAdi} />
          <Alan etiket="Bordro ayı" ipucu={o.ay ? "Dosyadan okundu; gerekirse değiştirin" : "Dosyada ay bulunamadı; seçin"} zorunlu>
            <input type="month" name="ay" required value={ay} onChange={(e) => setAy(e.target.value)} className="h-[34px] rounded-[4px] border border-cizgi bg-white px-2.5 text-sm focus:border-damga focus:outline-none focus:ring-2 focus:ring-damga/15" />
          </Alan>
          <Buton tur="ana" disabled={!kayit.length}>
            {kayit.length} Personeli Kaydet ve Alacaktan Düş
          </Buton>
          <p className="basis-full text-xs text-soluk">
            Tutarlar personelin o ayki dönemine &quot;bankaya yatan&quot; olarak yazılır; bordro, pusula ve personel kartındaki ödenecek tutar bu kadar azalır, kalan elden ödenir.
            Aynı ay yeniden yüklenirse önceki banka tutarlarının yerine bu dosya geçer. Elle girilen ödemeler değişmez.
          </p>
        </form>
      </div>
    </Grup>
  );
}
