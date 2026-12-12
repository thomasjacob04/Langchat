import { NextRequest, NextResponse } from "next/server";
import { hit } from "./store";

const num = (v: string | undefined, d: number) => Number(v) || d;

// Tunable via env. Defaults are generous for humans, painful for scripts.
const L = {
  sendPerMin: num(process.env.RL_SEND_PER_MIN, 10), // per IP; ~1 msg / 6s sustained, bursts ok
  sendPerDay: num(process.env.RL_SEND_PER_DAY, 400), // per IP
  roomPerMin: num(process.env.RL_ROOM_PER_MIN, 60), // per room, all users
  globalPerDay: num(process.env.RL_GLOBAL_PER_DAY, 5000), // total translations/day: caps your Anthropic bill
  readPerMin: num(process.env.RL_READ_PER_MIN, 120), // per IP; polling is ~40/min per tab
};

export function clientIp(req: NextRequest) {
  return req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

const limited = (msg: string, retry: number) =>
  NextResponse.json({ error: msg }, { status: 429, headers: { "retry-after": String(retry) } });

/** Returns a 429 response if the request should be rejected, otherwise null. */
export async function limitSend(req: NextRequest, room: string): Promise<NextResponse | null> {
  // Browsers always send Origin on cross-site POSTs; reject other sites using this API.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const ip = clientIp(req);
  const day = new Date().toISOString().slice(0, 10);
  if ((await hit(`send:min:${ip}`, 60)) > L.sendPerMin) return limited("Slow down · 请慢一点 · 천천히 해주세요", 30);
  if ((await hit(`send:day:${ip}:${day}`, 86400)) > L.sendPerDay) return limited("Daily limit reached · 今日已达上限 · 일일 한도 초과", 3600);
  if ((await hit(`send:room:${room}`, 60)) > L.roomPerMin) return limited("Room is too busy · 房间太忙 · 방이 너무 바빠요", 20);
  if ((await hit(`send:global:${day}`, 86400)) > L.globalPerDay) return limited("Service is at capacity today · 今日已满 · 오늘 한도 초과", 3600);
  return null;
}

export async function limitRead(req: NextRequest): Promise<NextResponse | null> {
  if ((await hit(`read:${clientIp(req)}`, 60)) > L.readPerMin) return limited("Too many requests", 15);
  return null;
}
