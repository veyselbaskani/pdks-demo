"use client";

import { useRef, type ComponentProps } from "react";
import { onayIste } from "./Onay";
import { Buton } from "./ui";

/**
 * Basmadan önce onay soran düğme (DigiAccess'teki "... silmek istediğinizden emin misiniz ?" soruları).
 * Soru programın kendi penceresinde sorulur (`OnayKutusu`); onay düğmesinde bu düğmenin yazısı ("Sil") görünür.
 * Vazgeçilirse form gönderilmez; onaylanırsa düğme yeniden tıklanır, böylece adı/değeri formla birlikte gider.
 */
export function OnayliButon({ soru, onClick, ...p }: ComponentProps<typeof Buton> & { soru: string }) {
  const onaylandi = useRef(false);
  const evet = typeof p.children === "string" ? p.children : "Evet";
  return (
    <Buton
      {...p}
      onClick={(e) => {
        if (onaylandi.current) {
          onaylandi.current = false;
          onClick?.(e);
          return;
        }
        e.preventDefault();
        const dugme = e.currentTarget;
        void onayIste(soru, { evet, tehlike: p.tur === "tehlike" || p.tur === "tehlikeCizgi" || /sil|kapat/i.test(evet) }).then((ok) => {
          if (!ok) return;
          onaylandi.current = true;
          dugme.click();
        });
      }}
    />
  );
}
