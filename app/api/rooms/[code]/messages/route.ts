import { NextRequest, NextResponse } from "next/server";
import { addMessage, allow, getMessages } from "@/lib/store";
import { detect, translate } from "@/lib/translate";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const okCode = (c: string) => /^[A-Za-z0-9]{4,12}$/.test(c);

export async function GET(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!okCode(code)) return NextResponse.json({ error: "bad room" }, { status: 400 });
  const after = Number(req.nextUrl.searchParams.get("after") || 0) || 0;
  return NextResponse.json({ messages: await getMessages(code.toUpperCase(), after) });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!okCode(code)) return NextResponse.json({ error: "bad room" }, { status: 400 });
  const body = await req.json().catch(() => null);
  const text = String(body?.text ?? "").trim().slice(0, 1000);
  const name = String(body?.name ?? "").trim().slice(0, 30) || "Anon";
  if (!text) return NextResponse.json({ error: "empty" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!(await allow(`${ip}`, 30, 60))) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }

  const from = detect(text);
  const translations = await translate(text, from);
  const message = await addMessage(code.toUpperCase(), { name, text, translations, from });
  return NextResponse.json({ message });
}
