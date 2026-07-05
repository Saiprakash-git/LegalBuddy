"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { ChatResponse } from "@/lib/types";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  {
    title: "Security deposit withheld",
    text: "My landlord isn't returning my ₹20,000 deposit after I moved out 2 months ago.",
  },
  {
    title: "Defective product, no refund",
    text: "I bought a phone online, it arrived broken, and the seller won't refund me.",
  },
  {
    title: "Unpaid final salary",
    text: "My company hasn't paid my last month's salary after I resigned.",
  },
];

function makeSessionId() {
  return "s_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function Markdown({ children }: { children: string }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}

/** Brass scales-of-justice emblem. */
function Emblem({ size = 28 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-ink text-brass2 ring-1 ring-brass/40"
      style={{ width: size, height: size, fontSize: size * 0.55 }}
    >
      ⚖️
    </span>
  );
}

export default function Home() {
  const [sessionId, setSessionId] = useState<string>("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [meta, setMeta] = useState<ChatResponse | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let id = localStorage.getItem("kyr_session");
    if (!id) {
      id = makeSessionId();
      localStorage.setItem("kyr_session", id);
    }
    setSessionId(id);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string, opts?: { silent?: boolean }) {
    if (!text.trim() || loading || !sessionId) return;
    if (!opts?.silent) setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    setLoading(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message: text }),
      });
      const data: ChatResponse & { error?: string } = await r.json();
      if (data.error) {
        setMessages((m) => [...m, { role: "assistant", content: "⚠️ " + data.error }]);
      } else {
        setMessages((m) => [...m, { role: "assistant", content: data.reply }]);
        setMeta(data);
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "⚠️ Network error. Is the dev server running?" }]);
    } finally {
      setLoading(false);
    }
  }

  async function resumeAutomation() {
    if (loading || !sessionId) return;
    setLoading(true);
    try {
      const r = await fetch("/api/automation/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = await r.json();
      setMessages((m) => [...m, { role: "assistant", content: data.reply ?? "Continuing…" }]);
      if (data.automation) setMeta((prev) => (prev ? { ...prev, automation: data.automation } : prev));
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "⚠️ Couldn't resume automation." }]);
    } finally {
      setLoading(false);
    }
  }

  function resetChat() {
    const id = makeSessionId();
    localStorage.setItem("kyr_session", id);
    setSessionId(id);
    setMessages([]);
    setMeta(null);
    setInput("");
  }

  const automation = meta?.automation;
  const scenarioLabel = meta?.scenarioId
    ? meta.scenarioId.replace(/_/g, " ")
    : null;

  return (
    <div className="flex-1 flex justify-center px-3 sm:px-6 py-4">
      <main className="flex flex-col w-full max-w-3xl bg-card/80 rounded-2xl shadow-xl ring-1 ring-brdr overflow-hidden backdrop-blur-sm">
        {/* Header */}
        <header className="bg-ink text-parchment">
          <div className="px-5 sm:px-7 pt-5 pb-4 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <Emblem size={44} />
              <div>
                <h1 className="font-serif text-xl sm:text-2xl leading-tight tracking-tight">
                  Know Your Rights
                </h1>
                <p className="text-[12px] sm:text-[13px] text-parchment/70 mt-0.5">
                  Civic Rights &amp; Entitlements Agent · Grounded in verified Indian law
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {scenarioLabel && (
                <span className="hidden sm:inline text-[11px] uppercase tracking-wide px-2.5 py-1 rounded-full bg-brass/20 text-brass2 ring-1 ring-brass/40 capitalize">
                  {scenarioLabel}
                </span>
              )}
              <button
                onClick={resetChat}
                className="text-[12px] px-3 py-1.5 rounded-full bg-parchment/10 hover:bg-parchment/20 ring-1 ring-parchment/25 transition"
              >
                New case
              </button>
            </div>
          </div>
          <div className="h-[3px] rule-brass" />
        </header>

        {/* Disclaimer ribbon */}
        <div className="px-5 sm:px-7 py-2 bg-brass/10 text-[11.5px] text-ink2 flex items-center gap-2 border-b border-brdr">
          <span aria-hidden>§</span>
          <span>
            General legal information, not a substitute for a lawyer. A human always
            reviews and submits — nothing is filed on your behalf.
          </span>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="chat-scroll flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 min-h-[52vh] max-h-[64vh]">
          {messages.length === 0 && (
            <div className="text-center mt-6 sm:mt-10">
              <div className="flex justify-center mb-3">
                <Emblem size={56} />
              </div>
              <h2 className="font-serif text-lg text-ink">How can I help with your rights today?</h2>
              <p className="text-sm text-muted mt-1 max-w-md mx-auto">
                Describe your situation in plain words. I&apos;ll find the exact law,
                the right forum, and help you take action.
              </p>
              <div className="grid sm:grid-cols-3 gap-2.5 mt-6 max-w-2xl mx-auto">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.title}
                    onClick={() => send(s.text)}
                    className="text-left p-3 rounded-xl bg-card ring-1 ring-brdr hover:ring-brass/60 hover:shadow-md transition group"
                  >
                    <div className="text-[11px] uppercase tracking-wide text-brass font-medium mb-1">
                      {s.title}
                    </div>
                    <div className="text-[13px] text-ink2 leading-snug">{s.text}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="flex justify-end gap-2.5">
                <div className="max-w-[82%] px-4 py-2.5 rounded-2xl rounded-br-sm bg-ink text-parchment text-sm leading-relaxed whitespace-pre-wrap shadow-sm">
                  {m.content}
                </div>
                <span className="shrink-0 mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-full bg-ink2 text-parchment text-xs font-medium">
                  You
                </span>
              </div>
            ) : (
              <div key={i} className="flex justify-start gap-2.5">
                <span className="shrink-0 mt-0.5">
                  <Emblem size={32} />
                </span>
                <div className="max-w-[85%] px-4 py-3 rounded-2xl rounded-bl-sm bg-card ring-1 ring-brdr shadow-sm">
                  <Markdown>{m.content}</Markdown>
                </div>
              </div>
            )
          )}

          {loading && (
            <div className="flex justify-start gap-2.5">
              <span className="shrink-0 mt-0.5"><Emblem size={32} /></span>
              <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-card ring-1 ring-brdr shadow-sm">
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-brass/70 animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-brass/70 animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-brass/70 animate-bounce" />
                </span>
              </div>
            </div>
          )}

          {/* Take action */}
          {meta?.canTakeAction && !loading && (
            <div className="flex justify-start pl-[42px]">
              <button
                onClick={() => send("__TAKE_ACTION__", { silent: true })}
                className="text-sm font-medium px-4 py-2.5 rounded-full bg-brass text-white hover:bg-ink transition shadow-sm ring-1 ring-brass/50"
              >
                Take action — help me prepare this →
              </button>
            </div>
          )}

          {/* Automation takeover */}
          {automation && automation.status === "paused" && !loading && (
            <div className="ml-[42px] rounded-xl ring-1 ring-brass/40 bg-brass/10 p-3.5 text-sm">
              <p className="mb-2 text-ink">
                <b>🧑‍💻 Your turn in the browser.</b> {automation.message}
              </p>
              <button
                onClick={resumeAutomation}
                className="px-4 py-1.5 rounded-full bg-ink text-parchment text-sm hover:bg-ink2 transition"
              >
                Continue ▶
              </button>
            </div>
          )}
          {automation && automation.status === "ready_to_submit" && (
            <div className="ml-[42px] rounded-xl ring-1 ring-emerald-500/40 bg-emerald-50 p-3.5 text-sm text-emerald-900">
              ✅ <b>Everything is filled in.</b> {automation.message}
            </div>
          )}

          {/* Draft panel */}
          {meta?.draft && (
            <div className="ml-[42px] rounded-xl ring-1 ring-brdr overflow-hidden shadow-sm">
              <div className="flex items-center justify-between px-3.5 py-2 bg-ink text-parchment text-xs font-medium">
                <span className="flex items-center gap-1.5">📄 Ready-to-file draft</span>
                <button
                  onClick={() => navigator.clipboard.writeText(meta.draft ?? "")}
                  className="px-2.5 py-0.5 rounded bg-parchment/15 hover:bg-parchment/25 ring-1 ring-parchment/25 transition"
                >
                  Copy
                </button>
              </div>
              <pre className="p-3.5 text-[12px] whitespace-pre-wrap font-mono bg-card text-ink2 overflow-x-auto leading-relaxed">
                {meta.draft}
              </pre>
            </div>
          )}

          {/* Action metadata */}
          {meta?.actionMeta && (
            <div className="ml-[42px] rounded-xl ring-1 ring-brdr bg-card p-3.5 text-sm space-y-1.5 shadow-sm">
              <div className="text-[11px] uppercase tracking-wide text-brass font-medium">Where &amp; how to file</div>
              <p>
                <b className="text-ink">Portal:</b>{" "}
                <a href={meta.actionMeta.portalUrl} target="_blank" rel="noreferrer" className="text-brass underline underline-offset-2 hover:text-ink break-all">
                  {meta.actionMeta.portalUrl}
                </a>
              </p>
              <p><b className="text-ink">Helpline:</b> {meta.actionMeta.phone}</p>
              {meta.actionMeta.requiredDocuments?.length > 0 && (
                <div>
                  <b className="text-ink">Documents to attach:</b>
                  <ul className="list-disc ml-5 mt-1 text-ink2 space-y-0.5 marker:text-brass">
                    {meta.actionMeta.requiredDocuments.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="p-3 sm:p-4 border-t border-brdr bg-card/60 flex gap-2 items-center"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your situation…"
            className="flex-1 px-4 py-3 rounded-full bg-card ring-1 ring-brdr focus:ring-2 focus:ring-brass/60 outline-none text-sm text-ink placeholder:text-muted transition"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-5 py-3 rounded-full bg-ink text-parchment text-sm font-medium hover:bg-ink2 disabled:opacity-40 disabled:hover:bg-ink transition"
          >
            Send
          </button>
        </form>
      </main>
    </div>
  );
}
