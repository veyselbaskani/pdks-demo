import { NextResponse } from "next/server";
import { oturumKapat } from "@/lib/auth";

export async function POST(request: Request) {
  await oturumKapat();
  return NextResponse.redirect(new URL("/giris", request.url), 303);
}
