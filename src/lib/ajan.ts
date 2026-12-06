import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { ayarOku } from "@/lib/db";
import { DEMO } from "@/lib/demo";

/** Ajan istekleri "Authorization: Bearer <anahtar>" taşır; sunucuda yalnızca özeti saklanır */
export function ajanAnahtariGecerli(request: Request): boolean {
  if (DEMO) return false; // demo sürümüne cihaz ajanı bağlanamaz
  const kayitli = ayarOku("ajan_anahtari_ozet");
  const gelen = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!kayitli || !gelen) return false;
  const a = Buffer.from(createHash("sha256").update(gelen).digest("hex"));
  const b = Buffer.from(kayitli);
  return a.length === b.length && timingSafeEqual(a, b);
}
