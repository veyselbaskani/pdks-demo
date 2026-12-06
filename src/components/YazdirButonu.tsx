"use client";

import { butonSinifi } from "./ui";

export function YazdirButonu({ etiket = "Yazdır" }: { etiket?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={butonSinifi("ikincil")}>
      {etiket}
    </button>
  );
}
