import { Redis } from "@upstash/redis";

export type Msg = {
  id: number;
  name: string;
  text: string;
  translations: Partial<Record<"en" | "zh" | "ko", string>> | null;
  from: "en" | "zh" | "ko";
  ts: number;
};

const MAX_MSGS = 200;
const TTL = 60 * 60 * 24; // rooms vanish after 24h of inactivity

// Vercel's Upstash integration sets KV_REST_API_* (or UPSTASH_REDIS_REST_*).
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

// In-memory fallback so `npm run dev` works with no Redis configured.
const g = globalThis as unknown as { __mem?: Map<string, Msg[]>; __seq?: Map<string, number> };
const mem: Map<string, Msg[]> = (g.__mem ??= new Map());
const seqs: Map<string, number> = (g.__seq ??= new Map());

export async function addMessage(room: string, m: Omit<Msg, "id" | "ts">): Promise<Msg> {
  if (!redis) {
    const id = (seqs.get(room) ?? 0) + 1;
    seqs.set(room, id);
    const msg = { ...m, id, ts: Date.now() };
    mem.set(room, [...(mem.get(room) ?? []), msg].slice(-MAX_MSGS));
    return msg;
  }
  const id = await redis.incr(`room:${room}:seq`);
  const msg: Msg = { ...m, id, ts: Date.now() };
  const key = `room:${room}:msgs`;
  await Promise.all([
    redis.rpush(key, JSON.stringify(msg)),
    redis.expire(key, TTL),
    redis.expire(`room:${room}:seq`, TTL),
  ]);
  await redis.ltrim(key, -MAX_MSGS, -1);
  return msg;
}

export async function getMessages(room: string, after: number): Promise<Msg[]> {
  if (!redis) return (mem.get(room) ?? []).filter((m) => m.id > after);
  const raw = await redis.lrange<Msg | string>(`room:${room}:msgs`, -MAX_MSGS, -1);
  const msgs = raw.map((r) => (typeof r === "string" ? (JSON.parse(r) as Msg) : r));
  return msgs.filter((m) => m.id > after);
}

// Fixed-window counter. Returns the count after incrementing.
const memCounters = ((g as unknown as { __rl?: Map<string, { n: number; exp: number }> }).__rl ??= new Map());
export async function hit(key: string, windowSec: number): Promise<number> {
  if (!redis) {
    const now = Date.now();
    const cur = memCounters.get(key);
    if (!cur || cur.exp < now) {
      memCounters.set(key, { n: 1, exp: now + windowSec * 1000 });
      return 1;
    }
    return ++cur.n;
  }
  const k = `rl:${key}`;
  const n = await redis.incr(k);
  if (n === 1) await redis.expire(k, windowSec);
  return n;
}
