"use client";

import { useState } from "react";

/** DigiAccess'teki iki listeli personel seçimi (>, >>, <, <<). Seçilenler "personel" adlı gizli alanlarla gönderilir. */
export function PersonelSecici({
  personeller,
  ad = "personel",
  baslangic = [],
  gorunur,
}: {
  personeller: { id: number; kart: string; ad: string }[];
  ad?: string;
  baslangic?: number[];
  /** Soldaki listede gösterilecekler (süzgeç); seçilenler süzgeç değişse de korunur */
  gorunur?: Set<number>;
}) {
  const [secili, setSecili] = useState<number[]>(baslangic);
  const [solSec, setSolSec] = useState<number[]>([]);
  const [sagSec, setSagSec] = useState<number[]>([]);
  const [ara, setAra] = useState("");
  const aranan = ara.trim().toLocaleLowerCase("tr-TR");
  const kalan = personeller.filter(
    (p) => !secili.includes(p.id) && (!gorunur || gorunur.has(p.id)) && (!aranan || `${p.kart} ${p.ad}`.toLocaleLowerCase("tr-TR").includes(aranan)),
  );
  const secilen = personeller.filter((p) => secili.includes(p.id));
  const sec = (e: React.ChangeEvent<HTMLSelectElement>) => [...e.target.selectedOptions].map((o) => Number(o.value));
  const btn = "h-7 w-10 rounded border border-slate-300 bg-white text-sm hover:bg-slate-50";

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      <div>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-slate-700">Personel ({kalan.length})</span>
        </div>
        <input
          type="search"
          value={ara}
          onChange={(e) => setAra(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          placeholder="Ad veya kart no ile ara"
          aria-label="Personel listesinde ara"
          className="mb-1 h-[30px] w-full rounded-[4px] border border-cizgi bg-white px-2 text-[13px] focus:border-damga focus:outline-none focus:ring-2 focus:ring-damga/15"
        />
        <select multiple size={12} aria-label="Seçilebilecek personel" className="w-full rounded-[6px] border border-cizgi bg-white p-1 text-[13px] focus:border-damga focus:outline-none [&>option]:rounded-[3px] [&>option]:px-2 [&>option]:py-1 [&>option:checked]:bg-damga-acik [&>option:checked]:text-damga" onChange={(e) => setSolSec(sec(e))} onDoubleClick={() => setSecili([...secili, ...solSec])}>
          {kalan.map((p) => (
            <option key={p.id} value={p.id}>{p.kart} {p.ad}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <button type="button" className={btn} title="Personel Seç" aria-label="Personel Seç" onClick={() => setSecili([...secili, ...solSec])}>&gt;</button>
        <button type="button" className={btn} title={aranan ? "Listedekilerin hepsini seç" : "Tüm Personeli Seç"} aria-label={aranan ? "Listedekilerin hepsini seç" : "Tüm Personeli Seç"} onClick={() => setSecili([...new Set([...secili, ...kalan.map((p) => p.id)])])}>&gt;&gt;</button>
        <button type="button" className={btn} title="Seçili Personeli Kaldır" aria-label="Seçili Personeli Kaldır" onClick={() => setSecili(secili.filter((x) => !sagSec.includes(x)))}>&lt;</button>
        <button type="button" className={btn} title="Tüm Personeli Kaldır" aria-label="Tüm Personeli Kaldır" onClick={() => setSecili([])}>&lt;&lt;</button>
      </div>
      <div>
        <div className="mb-1 text-[13px] font-medium text-slate-700">Seçilenler ({secilen.length})</div>
        <div className="mb-1 flex h-[30px] items-center text-xs text-soluk">Çift tıklayarak da ekleyip çıkarabilirsiniz.</div>
        <select multiple size={12} aria-label="Seçilen personel" className="w-full rounded-[6px] border border-cizgi bg-white p-1 text-[13px] focus:border-damga focus:outline-none [&>option]:rounded-[3px] [&>option]:px-2 [&>option]:py-1 [&>option:checked]:bg-damga-acik [&>option:checked]:text-damga" onChange={(e) => setSagSec(sec(e))} onDoubleClick={() => setSecili(secili.filter((x) => !sagSec.includes(x)))}>
          {secilen.map((p) => (
            <option key={p.id} value={p.id}>{p.kart} {p.ad}</option>
          ))}
        </select>
      </div>
      {secili.map((id) => (
        <input key={id} type="hidden" name={ad} value={id} />
      ))}
    </div>
  );
}
