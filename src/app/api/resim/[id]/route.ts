import { NextResponse } from "next/server";
import { mevcutKullanici } from "@/lib/auth";
import { resimGetir } from "@/lib/veri/personel";

// Resim yoksa boş, şeffaf 1x1 GIF
const BOS = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

export async function GET(_: Request, ctx: RouteContext<"/api/resim/[id]">) {
  if (!(await mevcutKullanici())) return new NextResponse(null, { status: 401 });
  const veri = resimGetir(Number((await ctx.params).id));
  const tur = veri && veri[0] === 0x89 ? "image/png" : veri && veri[0] === 0x47 ? "image/gif" : "image/jpeg";
  return new NextResponse(new Uint8Array(veri ?? BOS), {
    headers: { "Content-Type": veri ? tur : "image/gif", "Cache-Control": "private, no-store" },
  });
}
