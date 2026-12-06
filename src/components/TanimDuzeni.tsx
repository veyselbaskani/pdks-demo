import Link from "next/link";
import type { ReactNode } from "react";
import { OnayliButon } from "./OnayliButon";
import { BagButon, Buton } from "./ui";

/** DigiAccess tanım pencerelerindeki düzen: solda liste, sağda seçili kaydın bilgileri */
export function TanimDuzeni({
  liste,
  secili,
  yeniHref,
  children,
  genislik = "lg:grid-cols-[300px_1fr]",
}: {
  liste: { anahtar: string | number; ad: ReactNode; href: string; ek?: ReactNode }[];
  secili?: string | number;
  yeniHref: string;
  children: ReactNode;
  genislik?: string;
}) {
  return (
    <div className={`grid items-start gap-4 ${genislik}`}>
      <div>
        <div className="max-h-[70vh] overflow-auto rounded-[6px] border border-cizgi bg-white">
          {liste.map((x) => (
            <Link
              key={x.anahtar}
              href={x.href}
              aria-current={String(x.anahtar) === String(secili) ? "page" : undefined}
              className={`flex items-center justify-between gap-2 border-b border-l-[3px] border-b-cizgi px-3 py-[7px] text-[13px] last:border-b-0 ${
                String(x.anahtar) === String(secili) ? "border-l-damga bg-damga-acik font-medium text-damga" : "border-l-transparent hover:bg-slate-50"
              }`}
            >
              <span className="truncate">{x.ad}</span>
              {x.ek && <span className="shrink-0 text-xs opacity-70">{x.ek}</span>}
            </Link>
          ))}
          {!liste.length && <div className="p-4 text-center text-sm text-soluk">Kayıt yok. Sağdaki formdan ilk kaydı ekleyin.</div>}
        </div>
        <div className="mt-2">
          <BagButon href={yeniHref}>Yeni Ekle</BagButon>
        </div>
      </div>
      <div>{children}</div>
    </div>
  );
}

/**
 * Kaydet / Sil / Tümünü Sil düğmeleri (aynı formda "islem" değeriyle). Silmeler DigiAccess'teki gibi onay ister;
 * `ad` sorudaki tanım adıdır (ör. "bölüm" → "Seçili olan bölüm tanımlamasını silmek istediğinizden emin misiniz ?").
 */
export function TanimDugmeleri({ secili, tumunuSil = true, yaz = true, ad }: { secili: boolean; tumunuSil?: boolean; yaz?: boolean; ad?: string }) {
  if (!yaz) return null;
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <Buton tur="ana" name="islem" value="kaydet">{secili ? "Değiştir" : "Kaydet"}</Buton>
      {secili && (
        <OnayliButon tur="tehlike" name="islem" value="sil" formNoValidate soru={ad ? `Seçili olan ${ad} tanımlamasını silmek istediğinizden emin misiniz ?` : "Seçili olan kaydı silmek istediğinizden emin misiniz ?"}>
          Sil
        </OnayliButon>
      )}
      {tumunuSil && (
        <OnayliButon tur="tehlikeCizgi" name="islem" value="tumunu_sil" formNoValidate soru={ad ? `Tüm ${ad} tanımlamalarını silmek istediğinizden emin misiniz ?` : "Tüm tanımlamalarını silmek istediğinizden emin misiniz ?"}>
          Tümünü Sil
        </OnayliButon>
      )}
    </div>
  );
}
