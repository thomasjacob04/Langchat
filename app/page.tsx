"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => ALPHABET[b % ALPHABET.length]).join("");

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <main className="home">
      <h1>LangChat</h1>
      <p className="sub">中文 · English · 한국어, translated live.<br />Type in your language. Everyone reads theirs.</p>
      <button className="primary" onClick={() => router.push(`/r/${newCode()}`)}>
        Start a chat · 开始聊天
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) router.push(`/r/${code.trim().toUpperCase()}`);
        }}
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Room code · 房间号"
          maxLength={12}
          autoCapitalize="characters"
        />
        <button>Join</button>
      </form>
    </main>
  );
}
