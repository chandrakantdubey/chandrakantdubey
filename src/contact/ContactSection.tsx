import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import { links } from "../content/site";
import { useSite } from "../store";
import { contactMailto } from "./contactMailto";
import { Scene3d } from "../site/Sections";

export default function ContactSection() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [directEnabled, setDirectEnabled] = useState(false);
  const [sending, setSending] = useState(false);
  const [website, setWebsite] = useState("");
  const pendingRequest = useRef<{ fingerprint: string; id: string } | null>(null);
  const draft = useSite((s) => s.contactDraft);
  const setContactDraft = useSite((s) => s.setContactDraft);

  // A station (for example the Forge) can hand over a starting message.
  useEffect(() => {
    if (!draft) return;
    setMessage(draft.slice(0, 3000));
    setContactDraft("");
    setNotice("Your design is in the message. Add what you want built, then send.");
  }, [draft, setContactDraft]);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/contact", {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return;
        const data = await response.json() as { enabled?: boolean };
        if (!controller.signal.aborted) setDirectEnabled(data.enabled === true);
      } catch {
        // Development without Vercel Functions still has the email-app fallback.
      }
    })();
    return () => controller.abort();
  }, []);

  const composeMail = () => {
    setNotice("Your email application should open. Send the draft there to complete contact.");
    window.location.assign(contactMailto(links.email, { name, email, message }));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    if (!directEnabled) { composeMail(); return; }
    const fingerprint = JSON.stringify([name.trim(), email.trim(), message.trim()]);
    if (pendingRequest.current?.fingerprint !== fingerprint) {
      pendingRequest.current = { fingerprint, id: crypto.randomUUID() };
    }
    setSending(true);
    setNotice("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          website,
          requestId: pendingRequest.current.id,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json() as { sent?: boolean; error?: string };
      if (response.ok && result.sent) {
        pendingRequest.current = null;
        setNotice("Message accepted for delivery. Thanks for getting in touch!");
        setName("");
        setEmail("");
        setMessage("");
        setWebsite("");
      } else {
        setNotice(result.error ?? "Unable to send. Please use the email link or email-app fallback.");
      }
    } catch {
      setNotice("Unable to confirm delivery. Please retry or use the email link.");
    } finally {
      setSending(false);
    }
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(links.email);
      setCopied(true);
      setNotice("Email address copied.");
    } catch {
      setNotice("Select and copy the email address shown here.");
    }
  };

  return <section id="contact" className="section contact" aria-labelledby="contact-title">
    <div className="wrap">
      <header className="section-head">
        <span className="eyebrow">Contact</span>
        <h2 id="contact-title">Got a tricky problem? Good. I collect those.</h2>
      </header>
      <div className="contact-grid">
        <div className="contact-left">
          <p>Tell me what is broken, what ships next, or just say hello. A real human reads this inbox and usually replies within a day or two.</p>
          <div className="contact-address">
            <span className="eyebrow">Email</span>
            <div><a href={"mailto:" + links.email}>{links.email}</a><button type="button" className="icon-btn" onClick={copyEmail} aria-label="Copy email address">{copied ? <Check size={18} /> : <Copy size={18} />}</button></div>
          </div>
          <div className="contact-scene"><Scene3d id="contact" label="A lighthouse sending paper planes" start={0.4} /></div>
          <div className="social-links">
            <a href={links.github} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={16} /></a>
            <a href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn <ArrowUpRight size={16} /></a>
          </div>
        </div>
        <form className="contact-form" onSubmit={onSubmit}>
          <div className="form-top"><span className="eyebrow">New message</span><Mail size={18} /></div>
          <div className="form-row"><label htmlFor="contact-name">Name</label><input id="contact-name" type="text" autoComplete="name" required minLength={2} maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /></div>
          <div className="form-row"><label htmlFor="contact-email">Email</label><input id="contact-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" /></div>
          <div className="form-row"><label htmlFor="contact-message">Message</label><textarea id="contact-message" rows={6} minLength={10} maxLength={3000} required value={message} onChange={e => setMessage(e.target.value)} placeholder="What broke, what ships next, or just hello…" /></div>
          <div className="contact-honeypot" aria-hidden="true"><label htmlFor="contact-website">Website</label><input id="contact-website" type="text" autoComplete="off" tabIndex={-1} value={website} onChange={e => setWebsite(e.target.value)} /></div>
          <button type="submit" disabled={sending} className="btn primary">{sending ? "Sending…" : directEnabled ? "Send message" : "Compose email"} <ArrowUpRight size={18} /></button>
          {directEnabled && <button type="button" className="link-btn" onClick={composeMail}>Or open a draft in your email app <ArrowUpRight size={14} /></button>}
          <p className="form-disclaimer">{directEnabled ? "Sent through Resend. Whether it lands in the inbox is the email gods' department." : "This opens your email app. Nothing is uploaded from this form."}</p>
          {notice && <p role="status" aria-live="polite" className="contact-status">{notice}</p>}
        </form>
      </div>
    </div>
  </section>;
}
