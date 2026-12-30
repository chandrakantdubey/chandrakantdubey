import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

interface Props {
  title: string;
  kind: string;
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Full-screen dialog for a station. Escape closes it, focus stays inside, and focus returns on close. */
export default function StationShell({ title, kind, onClose, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Let inputs that use Escape themselves (none today) opt out via data-keep-escape.
        if ((e.target as HTMLElement | null)?.closest?.("[data-keep-escape]")) return;
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !root.current) return;
      const items = [...root.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div ref={root} className="station" role="dialog" aria-modal="true" aria-label={title}>
      <header className="station-bar">
        <div>
          <span className="eyebrow">{kind}</span>
          <h2>{title}</h2>
        </div>
        <button ref={closeBtn} type="button" className="icon-btn" onClick={onClose} aria-label={`Close ${title}`}>
          <X size={20} />
          <span className="hide-sm">Esc</span>
        </button>
      </header>
      <div className="station-body">{children}</div>
    </div>
  );
}
