import { redirect } from "next/navigation";
import { param, type AramaParametreleri } from "@/lib/form";

/** Eski adres: düzeltme artık Giriş ve Çıkışlar listesinin üstünde açılan pencerede yapılır */
export default async function GcDuzelt({ searchParams }: { searchParams: AramaParametreleri }) {
  const sp = await searchParams;
  const kart = param(sp, "kart");
  const g = param(sp, "g") ?? param(sp, "c") ?? "";
  const gun = g.slice(0, 10);
  redirect(kart ? `/giris-cikis?kbas=${kart}&kbit=${kart}${gun ? `&bas=${gun}&son=${gun}` : ""}` : "/giris-cikis");
}
