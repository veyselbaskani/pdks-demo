import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { butonSinifi, type ButonTuru } from "./butonSinifi";
import { gunKisaAdi, tarihYaz } from "@/lib/pdks/zaman";

/*
 * "Mesai Kartı" tasarım sisteminin temel bileşenleri (DESIGN-SYSTEM.md).
 * Renkler globals.css'teki belirteçlerden gelir: kağıt zemin, mürekkep yazı, çizgi kenarlık, damga moru vurgu.
 */

export const girdiSinifi =
  "h-[34px] w-full rounded-[4px] border border-cizgi bg-white px-2.5 text-sm text-murekkep outline-none placeholder:text-slate-400 transition-colors hover:border-cizgi-koyu focus:border-damga focus:ring-2 focus:ring-damga/15 disabled:bg-slate-100 disabled:text-slate-500";

export { Buton } from "./Buton";
export { butonSinifi, type ButonTuru } from "./butonSinifi";

export function BagButon({ tur = "ikincil", kucuk, className = "", ...p }: ComponentProps<typeof Link> & { tur?: ButonTuru; kucuk?: boolean }) {
  return <Link {...p} className={`${butonSinifi(tur, kucuk)} ${className}`} />;
}

/** Sayfa: başlık, isteğe bağlı açıklama ve sağda eylemler; içerik kağıt zemin üzerinde */
export function Pencere({ baslik, aciklama, eylemler, children, genis }: { baslik: string; aciklama?: ReactNode; eylemler?: ReactNode; children: ReactNode; genis?: boolean }) {
  return (
    <div className={`w-full ${genis ? "max-w-none" : "max-w-[1440px]"} px-4 py-5 md:px-6 md:py-6 print:p-0`}>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div className="min-w-0">
          <h1 className="font-dar text-[22px] leading-tight font-semibold text-murekkep">{baslik}</h1>
          {aciklama && <p className="mt-1 text-sm text-soluk">{aciklama}</p>}
        </div>
        {eylemler && <div className="flex flex-wrap items-center gap-2">{eylemler}</div>}
      </header>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

/** Başlıklı bölüm (DigiAccess grup kutusu) */
export function Grup({ baslik, children, className = "", eylem }: { baslik?: ReactNode; children: ReactNode; className?: string; eylem?: ReactNode }) {
  return (
    <section className={`rounded-[6px] border border-cizgi bg-white print:border-0 ${className}`}>
      {baslik && (
        <div className="flex items-center justify-between gap-2 border-b border-cizgi px-4 py-2.5 print:px-0">
          <h2 className="font-dar text-[15px] font-semibold text-murekkep">{baslik}</h2>
          {eylem}
        </div>
      )}
      <div className="p-4 print:px-0">{children}</div>
    </section>
  );
}

export function Alan({ etiket, children, ipucu, className = "", zorunlu }: { etiket: string; children: ReactNode; ipucu?: string; className?: string; zorunlu?: boolean }) {
  return (
    <label className={`grid content-start gap-1 text-[13px] ${className}`}>
      <span className="font-medium text-slate-700">
        {etiket}
        {zorunlu && <span className="ml-0.5 text-damga" aria-hidden>*</span>}
      </span>
      {children}
      {ipucu && <span className="text-xs leading-snug text-soluk">{ipucu}</span>}
    </label>
  );
}

export function Girdi(p: ComponentProps<"input">) {
  return <input {...p} className={`${girdiSinifi} ${p.className ?? ""}`} />;
}

export function SaatGirdi({ deger, ...p }: ComponentProps<"input"> & { deger?: number | null }) {
  const v = deger === null || deger === undefined ? "" : `${String(Math.floor(deger / 60)).padStart(2, "0")}:${String(deger % 60).padStart(2, "0")}`;
  return <input {...p} defaultValue={v} placeholder="SS:DD" inputMode="numeric" className={`${girdiSinifi} rakam w-20 ${p.className ?? ""}`} />;
}

export function Secim({ secenekler, bos, ...p }: ComponentProps<"select"> & { secenekler: { deger: string | number; ad: string }[]; bos?: string }) {
  return (
    <select {...p} className={`${girdiSinifi} pr-7 ${p.className ?? ""}`}>
      {bos !== undefined && <option value="">{bos}</option>}
      {secenekler.map((s) => (
        <option key={s.deger} value={s.deger}>
          {s.ad}
        </option>
      ))}
    </select>
  );
}

export function Onay({ etiket, ...p }: ComponentProps<"input"> & { etiket: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" {...p} className="h-4 w-4 rounded-[3px] accent-damga" />
      {etiket}
    </label>
  );
}

export function Radyo({ etiket, ...p }: ComponentProps<"input"> & { etiket: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input type="radio" {...p} className="h-4 w-4 accent-damga" />
      {etiket}
    </label>
  );
}

/** Defter çizgili tablo (DigiAccess ızgarası) */
export function Tablo({ children, className = "", yukseklik }: { children: ReactNode; className?: string; yukseklik?: string }) {
  return (
    <div className={`overflow-auto rounded-[6px] border border-cizgi bg-white print:overflow-visible print:rounded-none ${yukseklik ?? ""} print:max-h-none ${className}`}>
      <table className="w-full border-collapse text-[13px] [&_td]:border-b [&_td]:border-cizgi [&_td]:px-3 [&_td]:py-[7px] [&_th]:sticky [&_th]:top-0 [&_th]:z-[1] [&_th]:border-b [&_th]:border-cizgi [&_th]:bg-kagit [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-medium [&_th]:whitespace-nowrap [&_th]:text-soluk [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-damga-acik/40 print:text-[9px] print:[&_td]:py-[3px] print:[&_th]:static">
        {children}
      </table>
    </div>
  );
}

const ETIKET = {
  gri: "bg-slate-100 text-slate-700",
  yesil: "bg-k-tatil-acik text-k-tatil",
  kirmizi: "bg-k-devamsiz-acik text-k-devamsiz",
  sari: "bg-k-uyari-acik text-k-uyari",
  mavi: "bg-k-izin-acik text-k-izin",
  mor: "bg-damga-acik text-damga",
};
export type EtiketRengi = keyof typeof ETIKET;

export function Etiket({ renk = "gri", children }: { renk?: EtiketRengi; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-[4px] px-1.5 py-px text-xs font-medium whitespace-nowrap ${ETIKET[renk]}`}>{children}</span>;
}

/** Giriş-çıkış saatini saat damgası gibi gösterir; elle girilmiş okumada küçük "E" işareti */
/**
 * Giriş-çıkış saati. `eksik` verilirse saat yerine boş bir damga yuvası çizilir: aynı günün öbür okuması
 * var ama bu yok (kart basılmamış) — tamamlanması gereken yer bir bakışta görünsün.
 */
export function Damga({ saat, elle, soluk, eksik }: { saat: string | null | undefined; elle?: boolean; soluk?: boolean; eksik?: boolean }) {
  if (!saat && eksik)
    return (
      <span
        title="Kart basılmamış"
        className="inline-flex rounded-[3px] border border-dashed border-k-uyari/60 bg-k-uyari-acik px-1.5 font-dar text-[12px] leading-[20px] font-semibold text-k-uyari"
      >
        eksik
      </span>
    );
  if (!saat) return <span className="text-slate-400">—</span>;
  return (
    <span
      className={`inline-flex items-baseline gap-0.5 rounded-[3px] border px-1.5 font-dar text-[13px] leading-[20px] font-semibold tabular-nums ${
        soluk ? "border-cizgi text-soluk" : "border-damga/40 bg-white text-damga"
      }`}
    >
      {saat}
      {elle && <sup className="text-[9px] font-semibold" title="Elle girilmiş">E</sup>}
    </span>
  );
}

/** "01.10.2026 Per": tarih ve yanında soluk kısa gün adı (listelerde haftayı okumayı kolaylaştırır) */
export function TarihGun({ tarih }: { tarih: string | null | undefined }) {
  if (!tarih) return null;
  return (
    <span className="whitespace-nowrap">
      <span className="rakam">{tarihYaz(tarih)}</span> <span className="text-xs text-soluk">{gunKisaAdi(tarih)}</span>
    </span>
  );
}

export function Bos({ children }: { children: ReactNode }) {
  return <div className="rounded-[6px] border border-dashed border-cizgi-koyu bg-white/60 px-6 py-8 text-center text-sm text-soluk">{children}</div>;
}

export function Bildirim({ tur = "bilgi", children }: { tur?: "bilgi" | "hata" | "basari" | "uyari"; children: ReactNode }) {
  const r = {
    bilgi: "border-k-izin/25 bg-k-izin-acik text-[#1f4a99]",
    hata: "border-k-devamsiz/25 bg-k-devamsiz-acik text-[#8f2414]",
    basari: "border-k-tatil/25 bg-k-tatil-acik text-[#0a5c57]",
    uyari: "border-k-uyari/25 bg-k-uyari-acik text-[#6e4c00]",
  }[tur];
  return <div role={tur === "hata" ? "alert" : "status"} className={`rounded-[4px] border px-3 py-2 text-[13px] print:hidden ${r}`}>{children}</div>;
}

/** Sekmeler (DigiAccess sayfa denetimi); bağlantılarla çalışır */
export function Sekmeler({ sekmeler, aktif }: { sekmeler: { anahtar: string; ad: string; href: string }[]; aktif: string }) {
  return (
    <nav className="flex flex-wrap gap-x-5 border-b border-cizgi print:hidden">
      {sekmeler.map((s) => (
        <Link
          key={s.anahtar}
          href={s.href}
          aria-current={s.anahtar === aktif ? "page" : undefined}
          className={`-mb-px border-b-2 pt-1 pb-2 text-sm transition-colors ${
            s.anahtar === aktif ? "border-damga font-semibold text-murekkep" : "border-transparent text-soluk hover:border-cizgi-koyu hover:text-murekkep"
          }`}
        >
          {s.ad}
        </Link>
      ))}
    </nav>
  );
}

export function Durum({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-soluk print:hidden">{children}</div>;
}
