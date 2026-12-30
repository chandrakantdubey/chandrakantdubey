import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { complete, run } from "./commands";
import { useSite } from "../../store";

interface Entry { input?: string; lines: string[] }

const BANNER = [
  "Chandrakant OS 1.0 (Mumbai build)",
  "Type `help` to see what this machine can do. It is more than it lets on.",
];

/** Turn https links into anchors without ever treating text as HTML. */
function linkify(line: string): ReactNode {
  const parts = line.split(/(https:\/\/[^\s]+)/g);
  return parts.map((part, i) =>
    /^https:\/\//.test(part)
      ? <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a>
      : <Fragment key={i}>{part}</Fragment>,
  );
}

export default function Terminal({ onClose }: { onClose: () => void }) {
  const [history, setHistory] = useState<Entry[]>([{ lines: BANNER }]);
  const [value, setValue] = useState("");
  const [past, setPast] = useState<string[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const open = useSite((s) => s.open);

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [history]);

  const goToContact = () => {
    onClose();
    setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = value;
    setValue("");
    setCursor(null);
    if (!text.trim()) { setHistory((h) => [...h, { input: "", lines: [] }]); return; }
    setPast((p) => [...p, text]);
    const result = run(text);
    const action = result.action;
    if (action?.type === "clear") { setHistory([]); return; }
    setHistory((h) => [...h, { input: text, lines: result.lines }]);
    if (!action) return;
    if (action.type === "open") window.open(action.url, "_blank", "noopener,noreferrer");
    else if (action.type === "contact") setTimeout(goToContact, 700);
    else if (action.type === "close") setTimeout(onClose, 700);
    else if (action.type === "station") setTimeout(() => open(action.id), 500);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const done = complete(value);
      if (done) setValue(done + (done.includes(" ") ? "" : " "));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!past.length) return;
      const next = cursor === null ? past.length - 1 : Math.max(0, cursor - 1);
      setCursor(next);
      setValue(past[next]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (cursor === null) return;
      const next = cursor + 1;
      if (next >= past.length) { setCursor(null); setValue(""); } else { setCursor(next); setValue(past[next]); }
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault();
      setHistory([]);
    }
  };

  return (
    <div className="terminal" onClick={() => input.current?.focus()}>
      <div className="terminal-out" ref={scroller} role="log" aria-live="polite">
        {history.map((entry, i) => (
          <div key={i} className="term-entry">
            {entry.input !== undefined && <div className="term-in"><span aria-hidden="true">visitor@island:~$</span> {entry.input}</div>}
            {entry.lines.map((l, j) => <div key={j} className="term-line">{linkify(l)}</div>)}
          </div>
        ))}
      </div>
      <form className="term-form" onSubmit={submit}>
        <label htmlFor="term-input"><span aria-hidden="true">visitor@island:~$</span><span className="sr-only">Command</span></label>
        <input
          id="term-input"
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKey}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={200}
        />
      </form>
    </div>
  );
}
