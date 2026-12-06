"use client";

import { useMemo, useState } from "react";
import { gcTopluGunEkleIslem } from "@/app/(uygulama)/personel/actions";
import { topluGunPlani, type GunBilgisi } from "@/lib/pdks/topluGun";
import { Pencerecik } from "./Pencerecik";
import { Alan, Buton, Girdi } from "./ui";

const GUNLER = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

/**
 * Personel kartı → Giriş ve Çıkışları → "Toplu Gün Ekle" (DigiAccess'e ek): tarih aralığı ve haftanın günleri seçilir,
 * aralıktaki günler tek tek işaretlenip kaldırılabilir; işaretli her güne aynı giriş ve çıkış saati yazılır.
 * Okuması olan günler kapalıdır; bayram / resmi tatil ve izinli günler işaretsiz gelir, istenirse işaretlenir.
 */
export function TopluGunEkleDugmesi({
  kart,
  adSoyad,
  bilgi,
  varsayilanBas,
  varsayilanSon,
  enErken,
  enGec,
  donus,
}: {
  kart: string;
  adSoyad: string;
  bilgi: Record<string, GunBilgisi>;
  varsayilanBas: string;
  varsayilanSon: string;
  /** Gün bilgisinin bilindiği aralık; tarih kutuları bunun dışına çıkamaz */
  enErken: string;
  enGec: string;
  donus: string;
}) {
  const [acik, setAcik] = useState(false);
  const [bas, setBas] = useState(varsayilanBas);
  const [son, setSon] = useState(varsayilanSon);
  const [haftaGunleri, setHaftaGunleri] = useState([1, 2, 3, 4, 5]);
  // Kullanıcının elle değiştirdiği günler (varsayılan seçimin tersi)
  const [degisen, setDegisen] = useState<Set<string>>(new Set());
  const plan = useMemo(() => topluGunPlani(bas, son, haftaGunleri, bilgi), [bas, son, haftaGunleri, bilgi]);
  const secili = (g: (typeof plan)[number]) => !g.kapali && g.secili !== degisen.has(g.tarih);
  const seciliSayi = plan.filter(secili).length;

  const haftaGunuDegis = (n: number) => {
    setHaftaGunleri(haftaGunleri.includes(n) ? haftaGunleri.filter((x) => x !== n) : [...haftaGunleri, n]);
    setDegisen(new Set());
  };
  const gunDegis = (t: string) => {
    const y = new Set(degisen);
    if (y.has(t)) y.delete(t);
    else y.add(t);
    setDegisen(y);
  };
  // Takvim: ilk günden önce haftanın başına kadar boşluk
  const bosluk = plan.length ? plan[0].haftaGunu - 1 : 0;

  return (
    <>
      <Buton type="button" onClick={() => setAcik(true)}>Toplu Gün Ekle</Buton>
      <Pencerecik baslik="Toplu Gün Ekleme" acik={acik} kapat={() => setAcik(false)} genislik="max-w-2xl">
        <form action={gcTopluGunEkleIslem} className="space-y-4">
          <input type="hidden" name="donus" value={donus} />
          <input type="hidden" name="kart" value={kart} />
          <div className="text-sm text-murekkep">{adSoyad}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Alan etiket="Başlangıç Tarihi">
              <Girdi type="date" value={bas} min={enErken} max={enGec} onChange={(e) => (setBas(e.target.value), setDegisen(new Set()))} required />
            </Alan>
            <Alan etiket="Bitiş Tarihi">
              <Girdi type="date" value={son} min={enErken} max={enGec} onChange={(e) => (setSon(e.target.value), setDegisen(new Set()))} required />
            </Alan>
            <Alan etiket="Giriş Saati"><Girdi type="time" name="gsaat" defaultValue="08:00" required /></Alan>
            <Alan etiket="Çıkış Saati"><Girdi type="time" name="csaat" defaultValue="19:00" required /></Alan>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[13px] font-medium text-slate-700">Günler:</span>
            {GUNLER.map((ad, i) => (
              <label key={ad} className="inline-flex cursor-pointer items-center gap-1.5 text-sm">
                <input type="checkbox" checked={haftaGunleri.includes(i + 1)} onChange={() => haftaGunuDegis(i + 1)} className="h-4 w-4 accent-damga" />
                {ad}
              </label>
            ))}
          </div>

          <div>
            <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-soluk">
              {GUNLER.map((g) => <div key={g}>{g}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: bosluk }, (_, i) => <div key={`b${i}`} />)}
              {plan.map((g) => {
                const s = secili(g);
                return (
                  <label
                    key={g.tarih}
                    title={g.not}
                    className={`flex min-h-12 flex-col items-center justify-center rounded-[4px] border px-1 py-1 text-center text-xs ${
                      g.kapali ? "cursor-not-allowed border-cizgi bg-slate-100 text-slate-400" : s ? "cursor-pointer border-damga/50 bg-damga-acik text-damga" : "cursor-pointer border-cizgi bg-white text-murekkep hover:border-cizgi-koyu"
                    }`}
                  >
                    <input type="checkbox" name="gun" value={g.tarih} checked={s} disabled={g.kapali} onChange={() => gunDegis(g.tarih)} className="sr-only" />
                    <span className="rakam text-[13px] font-semibold">{g.tarih.slice(8, 10)}.{g.tarih.slice(5, 7)}</span>
                    {g.not && <span className="mt-0.5 line-clamp-1 text-[10px] leading-tight text-k-uyari">{g.not}</span>}
                  </label>
                );
              })}
            </div>
            {!plan.length && <p className="text-sm text-soluk">Geçerli bir tarih aralığı seçin.</p>}
          </div>

          <p className="text-xs text-soluk">
            Günlere tıklayarak ekleyip çıkarabilirsiniz. Okuması olan günler kapalıdır (üst üste kayıt olmasın). Bayram, resmi tatil ve izinli günler
            işaretsiz gelir; isterseniz işaretleyin. Eklenen saatler &quot;E&quot; (elle) olarak işaretlenir. Çıkış girişten erkense ertesi güne yazılır.
          </p>
          <div className="flex items-center justify-end gap-2">
            <span className="mr-auto text-sm text-murekkep">{seciliSayi} gün seçili</span>
            <Buton type="button" onClick={() => setAcik(false)}>İptal</Buton>
            <Buton tur="ana" disabled={!seciliSayi}>Ekle</Buton>
          </div>
        </form>
      </Pencerecik>
    </>
  );
}
