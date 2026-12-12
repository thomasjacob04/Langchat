"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

type Msg = {
  id: number;
  name: string;
  text: string;
  translations: Partial<Record<"en" | "zh" | "ko", string>> | null;
  from: "en" | "zh" | "ko";
  ts: number;
  pending?: boolean;
};

export default function Chat({ code }: { code: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [name, setName] = useState("");
  const [joined, setJoined] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [qr, setQr] = useState("");
  const [showQr, setShowQr] = useState(false);
  const lastId = useRef(0);
  const composing = useRef(false); // Chinese IME: Enter while composing must not send
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setName(localStorage.getItem("lc-name") || "");
    QRCode.toDataURL(`${location.origin}/r/${code}`, { width: 480, margin: 1 }).then(setQr);
  }, [code]);

  const merge = useCallback((incoming: Msg[]) => {
    if (!incoming.length) return;
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id));
    setMsgs((cur) => {
      const ids = new Set(cur.map((m) => m.id));
      return [...cur, ...incoming.filter((m) => !ids.has(m.id))].sort((a, b) => a.ts - b.ts);
    });
  }, []);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`/api/rooms/${code}/messages?after=${lastId.current}`, { cache: "no-store" });
        const d = await r.json();
        if (!stop && d.messages) merge(d.messages);
      } catch {}
    };
    tick();
    const t = setInterval(tick, 1500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [code, merge]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length]);

  async function send() {
    const t = text.trim();
    if (!t) return;
    setText("");
    const tempId = -Date.now();
    setMsgs((c) => [...c, { id: tempId, name, text: t, translations: null, from: "en", ts: Date.now(), pending: true }]);
    try {
      const r = await fetch(`/api/rooms/${code}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, text: t }),
      });
      const d = await r.json().catch(() => ({}));
      setMsgs((c) => c.filter((m) => m.id !== tempId));
      if (d.message) {
        merge([d.message]);
        setNotice("");
      } else {
        setText(t); // keep what they typed
        setNotice(d.error || "Couldn't send");
      }
    } catch {
      setMsgs((c) => c.filter((m) => m.id !== tempId));
      setText(t);
    }
  }

  if (!joined) {
    return (
      <main className="home">
        <h1>Room {code}</h1>
        <p className="sub">What's your name? · 你叫什么名字？ · 이름이 뭐예요?</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const n = name.trim();
            if (!n) return;
            setName(n);
            localStorage.setItem("lc-name", n);
            setJoined(true);
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name · 名字"
            maxLength={30}
            autoFocus
          />
          <button className="primary">Join · 加入</button>
        </form>
      </main>
    );
  }

  return (
    <div className="chat">
      <header>
        <div>
          <b>Room {code}</b>
          <input
            className="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              localStorage.setItem("lc-name", e.target.value);
            }}
            maxLength={30}
            aria-label="Your name"
          />
        </div>
        <button onClick={() => setShowQr(true)}>QR 二维码</button>
      </header>

      <div className="list">
        {msgs.length === 0 && qr && (
          <div className="invite">
            <img src={qr} alt="Join QR" width={220} height={220} />
            <p>Scan to join · 扫码加入</p>
          </div>
        )}
        {msgs.map((m) => {
          const mine = m.name === name;
          return (
            <div key={m.id} className={`msg ${mine ? "mine" : ""} ${m.pending ? "pending" : ""}`}>
              <small>{m.name}</small>
              <div className="bubble">
                <div>{m.text}</div>
                {m.translations ? (
                  (["en", "zh", "ko"] as const)
                    .filter((l) => m.translations![l])
                    .map((l) => (
                      <div className="tr" key={l}>
                        <span className="lg">{l.toUpperCase()}</span> {m.translations![l]}
                      </div>
                    ))
                ) : m.pending ? (
                  <div className="tr">…</div>
                ) : null}
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {notice && <div className="notice">{notice}</div>}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          value={text}
          maxLength={500}
          onChange={(e) => setText(e.target.value)}
          onCompositionStart={() => (composing.current = true)}
          onCompositionEnd={() => (composing.current = false)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (composing.current || e.nativeEvent.isComposing)) e.preventDefault();
          }}
          placeholder="Message · 输入消息 · 메시지"
          autoFocus
        />
        <button>Send</button>
      </form>

      {showQr && (
        <div className="modal" onClick={() => setShowQr(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <img src={qr} alt="Join QR" width={280} height={280} />
            <p>Scan to join · 扫码加入 · 스캔해서 참여</p>
            <code>{code}</code>
            <button onClick={() => navigator.clipboard?.writeText(location.href)}>Copy link</button>
            <button onClick={() => setShowQr(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
