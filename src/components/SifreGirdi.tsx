"use client";

import { useState, type ComponentProps } from "react";
import { girdiSinifi } from "./ui";

/** Şifre kutusu + göster/gizle düğmesi (yanlış yazılan şifreyi görmek için). Şifre yöneticileri ve yapıştırma çalışır. */
export function SifreGirdi(p: Omit<ComponentProps<"input">, "type">) {
  const [goster, setGoster] = useState(false);
  return (
    <div className="relative">
      <input {...p} type={goster ? "text" : "password"} className={`${girdiSinifi} pr-20 ${p.className ?? ""}`} />
      <button
        type="button"
        onClick={() => setGoster(!goster)}
        aria-pressed={goster}
        aria-label={goster ? "Şifreyi gizle" : "Şifreyi göster"}
        className="absolute inset-y-0 right-0 my-auto mr-1 h-7 cursor-pointer rounded-[4px] px-2 text-xs font-medium text-soluk hover:bg-slate-100 hover:text-murekkep"
      >
        {goster ? "Gizle" : "Göster"}
      </button>
    </div>
  );
}
