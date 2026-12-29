"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSections } from "./sections";
import type { ChatMessage } from "@/types";

/** Calls Lenon, from anywhere on the page. */
export const ask = () => { dispatchEvent(new Event("ask")); };

const HELLO = "I'm Lenon, Pushkar's cat. Named after the Beatle. Ask me anything about him.";
const IDEAS = ["What is he building right now?", "What did he do at OMEGALabs?", "What does he listen to?"];
const LOST = "I can't think right now. Try me again in a minute, or write to him yourself.";
const CALENDAR = "https://cal.com/thepushh";

/** The little markdown the answers use: **bold**, [links](…) and bare addresses. */
function format(text: string, contact: ReactNode) {
  return text.split(/(\*\*.+?\*\*|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)]+)/g).map((part, i) => {
    if (part.startsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const [, name, to] = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/) ?? (/^https?:/.test(part) ? [part, part, part] : []);
    if (!to) return part;
    const href = /^https?:\/\//.test(to) ? to : `https://${to.replace(/^[a-z]+:/i, "")}`;
    return <span key={i}><a href={href} target="_blank" rel="noreferrer">{name}</a>{href.startsWith(CALENDAR) && <> or {contact}</>}</span>;
  });
}

/** Lenon's panel: the search in the header, and the same chat as v2 (/api/chat). `/` or ⌘K opens it. */
export default function Ask() {
  const [open, setOpen] = useState(false), [said, setSaid] = useState<ChatMessage[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), sections = useSections();
  const panel = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null), talk = useRef<HTMLDivElement>(null), call = useRef<AbortController | null>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest?.("input, textarea, [contenteditable]");
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) { e.preventDefault(); setOpen((now) => !now); }
      else if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); show(); }
      else if (e.key === "Escape") setOpen(false);
    };
    addEventListener("ask", show);
    addEventListener("keydown", key);
    return () => { removeEventListener("ask", show); removeEventListener("keydown", key); call.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null, root = panel.current!;
    // Only the panel and Lenon can be reached while it's open.
    const rest = [...root.parentElement!.children].filter((el) => el !== root && !el.matches(".v3-confidant, script") && !el.hasAttribute("inert"));
    rest.forEach((el) => el.setAttribute("inert", ""));
    field.current!.focus({ preventScroll: true });
    return () => { rest.forEach((el) => el.removeAttribute("inert")); before?.focus?.({ preventScroll: true }); };
  }, [open]);
  // Lenon sits on the panel, and looks over his glasses while he answers. See Confidant.tsx.
  useEffect(() => { dispatchEvent(new CustomEvent("lenon", { detail: { seat: open ? panel.current!.querySelector(".v3-ask-card") : null, busy } })); }, [open, busy]);
  useEffect(() => { talk.current?.scrollTo({ top: talk.current.scrollHeight }); }, [said, open]);

  const send = async (question: string) => {
    const content = question.trim();
    if (!content || busy) return;
    const next: ChatMessage[] = [...said, { role: "user", content }], stop = new AbortController();
    const answer = (words: string) => setSaid([...next, { role: "assistant", content: words }]);
    call.current = stop;
    setText("");
    setBusy(true);
    answer("");
    let words = "";
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next }), signal: stop.signal });
      if (!response.ok || !response.body) throw new Error(`chat: ${response.status}`);
      const reader = response.body.getReader(), decoder = new TextDecoder();
      for (let part = await reader.read(); !part.done; part = await reader.read()) {
        words += decoder.decode(part.value, { stream: true });
        // The route puts its own problems in brackets.
        if (!/^\((error|chat offline)/.test(words)) answer(words);
      }
      if (!words.trim() || /^\((error|chat offline)/.test(words)) throw new Error(words || "chat: no answer");
    } catch (error) {
      if (stop.signal.aborted) return;
      console.warn(error);
      answer(LOST);
    }
    setBusy(false);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); send(text); };
  const close = () => setOpen(false);

  const wanted = text.trim().toLowerCase(), places = sections.filter(({ name }) => !wanted || name.toLowerCase().includes(wanted));
  const contact = <a href="#hello" onClick={close}>say hello here</a>;
  return (
    <div className="v3-ask" ref={panel} hidden={!open}>
      <div className="v3-ask-back" onClick={close} />
      <div className="v3-ask-card" role="dialog" aria-modal="true" aria-label="Ask Lenon">
        <div className="v3-talk" ref={talk} aria-live="polite" aria-busy={busy}>
          <p>{HELLO}</p>
          {said.map(({ role, content }, i) => <p key={i} className={role === "user" ? "me" : undefined}>{content ? (role === "user" ? content : format(content, contact)) : <span className="v3-thinking" aria-label="Thinking"><i /><i /><i /></span>}</p>)}
          {!said.length && <div className="v3-ideas">{IDEAS.map((idea) => <button key={idea} type="button" onClick={() => send(idea)}>{idea}</button>)}</div>}
        </div>
        <form onSubmit={submit}>
          <input ref={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} placeholder="Ask, or type a section" aria-label="Your question" enterKeyHint="send" autoComplete="off" />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Send"><svg viewBox="0 0 12 12" aria-hidden><path d="M6 11V1M1.5 5.5 6 1l4.5 4.5" /></svg></button>
        </form>
        <div className="v3-places">
          {places.length > 0 && <span>Go to</span>}
          {places.map(({ id, name }) => <a key={id} href={`#${id}`} onClick={close}>{name}</a>)}
          <button type="button" onClick={close}>Close <kbd>esc</kbd></button>
        </div>
      </div>
    </div>
  );
}
