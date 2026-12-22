"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../lib/api";
import { activeSpaceId } from "../../../lib/spaces";
import { LANGS, canDictate, startDictation, type Dictation } from "../../../lib/dictate";
import { designPicture, listDesigns, type DesignRow } from "../../../lib/designimg";
import { loadScaled, download, toJpeg } from "../../../lib/scan";
import { readText } from "../../../lib/ocr";
import { signatureFromPhoto } from "../../../lib/signature";
import { writePdf, type Header } from "../../../lib/writepdf";
import { KINDS, markToHtml, restructure } from "../../../lib/restructure";
import OutputSheet, { type OutItem } from "../../../components/OutputSheet";

type Mine = { brand: any; sig: string | null; stamp: string | null } | null;
const FONTS: [string, string][] = [["Arial", "Arial (clean)"], ["Times New Roman", "Times New Roman (formal)"], ["Courier New", "Courier (typewriter)"]];
const SIZES = [9, 10, 11, 12, 14, 16, 18, 24, 32];
const DRAFT = "officials_write_draft";
const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const L = (t: string) => `<div>${t}</div>`;
// Templates: each has questions (asked one by one, by voice or typing) and a layout. Anything left empty stays as [words in brackets] to fill in later.
type Field = { k: string; label: string; hint: string; long?: boolean };
type Tpl = { label: string; about: string; fields: Field[]; build: (v: Record<string, string>) => string };
const lines = (t: string) => t.split(/\n+/).map((x) => x.trim()).filter(Boolean);
const para = (t: string, ph: string) => (t.trim() ? lines(t).map((l) => L(esc(l))).join("") : L(ph));
const one = (t: string, ph: string) => esc(t.trim() || ph);
const items = (t: string, ph: string, tag: "ul" | "ol") => `<${tag}>${(t.trim() ? lines(t) : [ph]).map((l) => `<li>${esc(l)}</li>`).join("")}</${tag}>`;
const buildTpl = (id: string, v: Record<string, string>) => TEMPLATES[id].build({ ...Object.fromEntries(TEMPLATES[id].fields.map((f) => [f.k, ""])), ...v });
const TEMPLATES: Record<string, Tpl> = {
  letter: { label: "Formal letter", about: "To a person or an office", fields: [
    { k: "from", label: "Your address", hint: "Where the letter is coming from" }, { k: "to", label: "Who is it for?", hint: "For example: The Managing Director" }, { k: "org", label: "Their organisation and address", hint: "Name of the place and where it is" },
    { k: "subject", label: "Subject of the letter", hint: "A short heading, like: Request for a meeting" }, { k: "body", label: "What do you want to say?", hint: "Say it in your own words", long: true }, { k: "name", label: "Your name", hint: "For the end of the letter" }],
    build: (v) => `<div style="text-align:right">${one(v.from, "[Your address]")}</div><div style="text-align:right">${today()}</div>${L("<br>")}${L(one(v.to, "The [Title of person]"))}${L(one(v.org, "[Name of organisation and address]"))}${L("<br>")}${L("Dear Sir/Madam,")}${L("<br>")}${L(`<b><u>${one(v.subject, "[SUBJECT OF THE LETTER]").toUpperCase()}</u></b>`)}${L("<br>")}${para(v.body, "[Write your letter here.]")}${L("<br>")}${L("Yours faithfully,")}${L("<br><br>")}${L("______________________")}${L(one(v.name, "[Your name]"))}` },
  application: { label: "Job application", about: "Applying for a post", fields: [
    { k: "company", label: "Company or office", hint: "Who are you writing to?" }, { k: "post", label: "The job", hint: "For example: Sales Officer" }, { k: "where", label: "Where did you see it?", hint: "Newspaper, website, a friend…" },
    { k: "about", label: "Who are you, and what have you done?", hint: "Your school, work and skills", long: true }, { k: "phone", label: "Your phone number", hint: "So they can call you" }, { k: "name", label: "Your name", hint: "For the end of the letter" }],
    build: (v) => `<div style="text-align:right">${today()}</div>${L("The Human Resources Manager,")}${L(one(v.company, "[Company name and address]"))}${L("<br>")}${L("Dear Sir/Madam,")}${L("<br>")}${L(`<b><u>APPLICATION FOR THE POST OF ${one(v.post, "[JOB TITLE]").toUpperCase()}</u></b>`)}${L("<br>")}${L(`I write to apply for the position of ${one(v.post, "[job title]")} advertised ${v.where.trim() ? "on " + esc(v.where.trim()) : "on [where you saw it]"}.`)}${para(v.about, "[Say who you are and what you have done.]")}${L("<br>")}${L("I have attached my CV and certificates. I am available for an interview at your convenience.")}${L("<br>")}${L("Yours faithfully,")}${L("<br><br>")}${L("______________________")}${L(one(v.name, "[Your name]"))}${L(one(v.phone, "[Phone number]"))}` },
  report: { label: "Short report", about: "Introduction, findings, advice", fields: [
    { k: "title", label: "Title of the report", hint: "What is it about?" }, { k: "author", label: "Prepared by", hint: "Your name" }, { k: "intro", label: "Introduction", hint: "Why was this report written?", long: true },
    { k: "findings", label: "Findings", hint: "What did you find?", long: true }, { k: "advice", label: "Recommendations", hint: "What should be done?", long: true }],
    build: (v) => `<h1>${one(v.title, "[Report title]")}</h1>${L(`Prepared by ${one(v.author, "[name]")} · ${today()}`)}${L("<br>")}<h2>1. Introduction</h2>${para(v.intro, "[Why this report was written.]")}<h2>2. Findings</h2>${para(v.findings, "[What you found.]")}<h2>3. Recommendations</h2>${para(v.advice, "[What should be done.]")}${L("<br>")}${L(`Prepared by: ${one(v.author, "[name]")}`)}${L("<br><br>")}${L("Signature: ______________________")}${L(`Date: ${today()}`)}` },
  minutes: { label: "Meeting minutes", about: "Who came and what was decided", fields: [
    { k: "place", label: "Where was the meeting?", hint: "The place" }, { k: "present", label: "Who was present?", hint: "Names" }, { k: "absent", label: "Who was absent?", hint: "Names, or say none" },
    { k: "agenda", label: "What was on the agenda?", hint: "One item per line", long: true }, { k: "decisions", label: "What was decided?", hint: "One decision per line, with who and by when", long: true }, { k: "ended", label: "What time did it end?", hint: "For example: 3:30 pm" }, { k: "secretary", label: "Who took the minutes?", hint: "The secretary's name" }, { k: "chairman", label: "Who was the chairman?", hint: "The name of who led the meeting" }],
    build: (v) => `<h1>Minutes of meeting</h1>${L(`Date: ${today()}`)}${L(`Place: ${one(v.place, "[place]")}`)}${L(`Present: ${one(v.present, "[names]")}`)}${L(`Absent: ${one(v.absent, "[names]")}`)}${L("<br>")}<h2>Agenda</h2>${items(v.agenda, "[Item]", "ol")}<h2>Decisions and action</h2>${items(v.decisions, "[Decision], [who], [by when]", "ul")}${L(`Meeting ended at ${one(v.ended, "[time]")}.`)}${L("<br><br>")}${L(`Minutes taken by: ${one(v.secretary, "[secretary]")}`)}${L("Signature: ______________________")}${L("<br>")}${L(`Approved by (Chairman): ${one(v.chairman, "[chairman]")}`)}${L("Signature: ______________________   Date: ____________")}` },
  receipt: { label: "Receipt note", about: "Money received", fields: [
    { k: "from", label: "Received from", hint: "The name of who paid" }, { k: "amount", label: "Amount", hint: "In figures" }, { k: "words", label: "Amount in words", hint: "Written out" }, { k: "reason", label: "Being payment for", hint: "What the money was for" }, { k: "by", label: "Received by", hint: "Your name" }],
    build: (v) => `<h1>Receipt</h1>${L(`Date: ${today()}`)}${L(`Received from: ${one(v.from, "[name]")}`)}${L(`Amount: ${one(v.amount, "[amount in figures]")}`)}${L(`Amount in words: ${one(v.words, "[words]")}`)}${L(`Being payment for: ${one(v.reason, "[reason]")}`)}${L("<br><br>")}${L("<br>")}${L(`Received by: ${one(v.by, "[name]")}`)}${L("<br><br>")}${L("Signature: ______________________")}${L(`Date: ${today()}`)}${L("Stamp: ")}` },
  memo: { label: "Office memo", about: "A short note inside an office", fields: [
    { k: "to", label: "To", hint: "Who is it for?" }, { k: "from", label: "From", hint: "Your name and role" }, { k: "subject", label: "Subject", hint: "A few words" }, { k: "msg", label: "Message", hint: "What do they need to know?", long: true }],
    build: (v) => `<h1>MEMO</h1>${L(`<b>To:</b> ${one(v.to, "[who]")}`)}${L(`<b>From:</b> ${one(v.from, "[name and role]")}`)}${L(`<b>Date:</b> ${today()}`)}${L(`<b>Subject:</b> ${one(v.subject, "[subject]")}`)}${L("<hr>")}${para(v.msg, "[Write the message here.]")}${L("<br>")}${L("Yours faithfully,")}${L("<br><br>")}${L("Signed: ______________________")}${L(one(v.from, "[Name and role]"))}` },
};
const uid = () => Math.random().toString(36).slice(2, 8);
const fileUrl = (f: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read the picture")); r.readAsDataURL(f); });
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));

export default function Write() {
  const body = useRef<HTMLDivElement>(null); const paper = useRef<HTMLDivElement>(null); const saved = useRef<Range | null>(null);
  const [who, setWho] = useState<"ask" | "mine" | "other" | "none">("ask"); const [mine, setMine] = useState<Mine>(null); const [mineMsg, setMineMsg] = useState("");
  const [header, setHeader] = useState<(Header & { name?: string }) | null>(null); const [title, setTitle] = useState("Document");
  const [sheet, setSheet] = useState(false); const [menu, setMenu] = useState<null | { x: number; y: number; kind: "img" | "text" | "mv" | "mvimg"; el?: HTMLElement }>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState(""); const [designs, setDesigns] = useState<DesignRow[] | null>(null);
  const [lang, setLang] = useState("en-NG"); const [talk, setTalk] = useState(false); const [live, setLive] = useState(""); const stopTalk = useRef<null | Dictation>(null); const [paused, setPaused] = useState(false); const [tools, setTools] = useState(true);
  const [other, setOther] = useState({ name: "", address: "", phone: "", email: "" }); const [pgPx, setPgPx] = useState(1123); const [bodyH, setBodyH] = useState(0); const [stats, setStats] = useState({ words: 0, saved: "" });
  const [canTalk, setCanTalk] = useState(false); useEffect(() => setCanTalk(canDictate()), []);
  const phoneFile = useRef<HTMLInputElement>(null); type Kind = "logo" | "signature" | "stamp" | "pic" | "head" | "ocr";
  const [ins, setIns] = useState<"home" | "studio" | "phone" | "details">("home"); const [phoneObj, setPhoneObj] = useState<File | null>(null); const [phoneThumb, setPhoneThumb] = useState(""); const [designPick, setDesignPick] = useState<DesignRow | null>(null);
  const [prev, setPrev] = useState(false); const [rs, setRs] = useState<null | { kind: string; hint: string; busy: boolean; err: string; scope: "all" | "sel"; text: string }>(null); const [bubble, setBubble] = useState<null | { x: number; y: number; inMv: boolean }>(null); const [tplSheet, setTplSheet] = useState<null | { id: string; step: "pick" | "how" | "ask" }>(null);
  const [vals, setVals] = useState<Record<string, string>>({}); const valsRef = useRef<Record<string, string>>({}); valsRef.current = vals; const [fi, setFi] = useState(0); const [fieldTalk, setFieldTalk] = useState(false); const fieldStop = useRef<null | Dictation>(null);

  // ---- setup ----
  useEffect(() => {
    try { const d = localStorage.getItem(DRAFT); if (d && body.current) { body.current.innerHTML = d; setWho("none"); } } catch { /* no draft */ }
    if (body.current && !body.current.innerHTML.trim()) body.current.innerHTML = "<div><br></div>";
    try { const pic = sessionStorage.getItem("officials_import_picture"); if (pic && body.current) { sessionStorage.removeItem("officials_import_picture"); body.current.innerHTML += `<div><img src="${pic}" data-kind="pic" style="width:420px;max-width:100%" alt="pic"></div><div><br></div>`; setWho("none"); } } catch { /* nothing carried */ }
    document.execCommand("defaultParagraphSeparator", false, "div");
    const ro = new ResizeObserver(() => { if (paper.current) setPgPx(paper.current.getBoundingClientRect().width * 297 / 210); if (body.current) setBodyH(body.current.scrollHeight); }); if (paper.current) ro.observe(paper.current); if (body.current) ro.observe(body.current);
    const sel = () => { const s = window.getSelection(); if (s && s.rangeCount && body.current?.contains(s.anchorNode)) { saved.current = s.getRangeAt(0).cloneRange(); if (!s.isCollapsed) { const r = s.getRangeAt(0).getBoundingClientRect(); const el = (s.anchorNode?.nodeType === 1 ? s.anchorNode : s.anchorNode?.parentElement) as HTMLElement | null; setBubble({ x: r.left + r.width / 2, y: r.bottom, inMv: !!el?.closest(".mv") }); } else setBubble(null); } else setBubble(null); };
    snap();
    document.addEventListener("selectionchange", sel); return () => { ro.disconnect(); document.removeEventListener("selectionchange", sel); };
  }, []);
  // ---- undo / redo: our own history, so moving, deleting and clearing can be undone too ----
  const hist = useRef<{ html: string; head: any }[]>([]); const hi = useRef(-1); const headerRef = useRef<any>(null); const snapT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [hs, setHs] = useState({ u: false, r: false }); const imgIds = useRef(new Map<string, string>()); const imgSrc = useRef(new Map<string, string>());
  headerRef.current = header;
  const pack = (html: string) => html.replace(/src="(data:[^"]+)"/g, (_m, u: string) => { let k = imgIds.current.get(u); if (!k) { k = "@img" + imgIds.current.size; imgIds.current.set(u, k); imgSrc.current.set(k, u); } return `src="${k}"`; });
  const unpack = (html: string) => html.replace(/src="(@img\d+)"/g, (_m, k: string) => `src="${imgSrc.current.get(k) || ""}"`);
  const snap = useCallback(() => {
    const b = body.current; if (!b) return; const html = pack(b.innerHTML); const cur = hist.current[hi.current]; if (cur && cur.html === html && cur.head === headerRef.current) return;
    hist.current = hist.current.slice(0, hi.current + 1); hist.current.push({ html, head: headerRef.current }); if (hist.current.length > 60) hist.current.shift(); hi.current = hist.current.length - 1; setHs({ u: hi.current > 0, r: false });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const snapSoon = () => { if (snapT.current) clearTimeout(snapT.current); snapT.current = setTimeout(snap, 500); };
  function goHist(d: number) {
    if (snapT.current) clearTimeout(snapT.current); snap(); const n = hi.current + d; if (n < 0 || n >= hist.current.length || !body.current) return;
    hi.current = n; const h = hist.current[n]; body.current.innerHTML = unpack(h.html); headerRef.current = h.head; setHeader(h.head); setHs({ u: n > 0, r: n < hist.current.length - 1 }); setMenu(null); setBubble(null);
    try { localStorage.setItem(DRAFT, body.current.innerHTML); } catch { /* too big */ }
  }
  useEffect(() => { snapSoon(); }, [header]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback(() => { if (snapT.current) clearTimeout(snapT.current); snapT.current = setTimeout(snap, 500); try { if (body.current) { localStorage.setItem(DRAFT, body.current.innerHTML); const t = (body.current.innerText || "").trim(); setStats({ words: t ? t.split(/\s+/).length : 0, saved: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) }); } } catch { setStats((x) => ({ ...x, saved: "" })); } }, [snap]);
  const saveNow = () => { snap(); save(); };
  useEffect(() => { const t = setInterval(save, 2500); return () => clearInterval(t); }, [save]);

  async function pickMine() {
    setWho("mine"); setMineMsg("Loading your details…");
    try {
      const space = activeSpaceId(); const brand = await api(`/brand/${encodeURIComponent(space)}`); let sig: string | null = null, stamp: string | null = null;
      try { sig = (await api("/me/signature")).signature || null; } catch { /* none */ }
      const m = /^company:(.+)$/.exec(space); if (m) { try { stamp = (await api(`/companies/${m[1]}`)).stamp || null; } catch { /* none */ } }
      setMine({ brand: brand || {}, sig, stamp }); setMineMsg("");
    } catch { setMine(null); setMineMsg("Sign in to use your saved details. You can still type new ones or add pictures from your phone."); }
  }

  // ---- editing helpers ----
  const focusBody = () => { const b = body.current; if (!b) return; b.focus(); const s = window.getSelection(); if (s && saved.current) { s.removeAllRanges(); s.addRange(saved.current); } };
  const cmd = (c: string, v?: string) => { focusBody(); document.execCommand(c, false, v); saveNow(); };
  function setSize(pt: number) {
    focusBody(); document.execCommand("fontSize", false, "7");
    body.current?.querySelectorAll<HTMLElement>('font[size="7"]').forEach((f) => { const s = document.createElement("span"); s.style.fontSize = `${pt}pt`; s.innerHTML = f.innerHTML; f.replaceWith(s); }); saveNow();
  }
  function blockOfCaret(): HTMLElement | null { const s = window.getSelection(); let n: Node | null = s?.anchorNode || null; while (n && n !== body.current) { if (n.nodeType === 1 && ["DIV", "P", "LI", "H1", "H2", "H3"].includes((n as HTMLElement).tagName)) return n as HTMLElement; n = n.parentNode; } return null; }
  function spacing(v: number) { focusBody(); const b = blockOfCaret(); if (b) b.style.lineHeight = String(v); saveNow(); }
  function insertHtml(html: string) { focusBody(); document.execCommand("insertHTML", false, html); saveNow(); }
  const imgHtml = (src: string, widthPx: number, kind: string) => `<img src="${src}" data-kind="${kind}" style="width:${widthPx}px;max-width:100%" alt="${kind}">&nbsp;`;
  const detailsHtml = (d: { name?: string; address?: string; phone?: string; email?: string; website?: string; reg_no?: string }) =>
    `<div><b>${esc(d.name || "")}</b></div>` + [d.address, d.phone && `Tel: ${d.phone}`, d.email, d.website, d.reg_no && `RC ${d.reg_no}`].filter(Boolean).map((l) => `<div>${esc(String(l))}</div>`).join("") + "<div><br></div>";

  const SIZE: Record<string, number> = { logo: 140, signature: 150, stamp: 120, pic: 420 };
  async function fromPhone(f: File | null, kind: Kind) {
    if (!f) return; setErr(""); setBusy("Preparing…");
    try {
      if (kind === "signature") insertHtml(imgHtml(await signatureFromPhoto(f), SIZE.signature, "signature"));
      else if (kind === "head") { const c = await loadScaled(f, 1600); setHeader({ src: toJpeg(c, 1600, 0.85), w: c.width, h: c.height, every: false, top: 40, name: "Your picture" }); }
      else if (kind === "ocr") { const c = await loadScaled(f); setBusy("Reading the text (first time loads the reader)…"); const r = await readText(c); insertHtml(r.text ? r.text.split(/\n/).map((l) => `<div>${esc(l) || "<br>"}</div>`).join("") : "<div>(No text found)</div>"); }
      else insertHtml(imgHtml(await fileUrl(f), SIZE[kind], kind));
      closeInsert();
    } catch (e) { setErr((e as Error).message || "Could not use that picture"); } finally { setBusy(""); }
  }
  function closeInsert() { setSheet(false); setIns("home"); setPhoneObj(null); setPhoneThumb(""); setDesignPick(null); if (phoneFile.current) phoneFile.current.value = ""; }
  function phoneChosen(f: File | undefined) { if (!f) return; setPhoneObj(f); setPhoneThumb(URL.createObjectURL(f)); setIns("phone"); }
  async function openDesigns() { setDesigns(null); try { setDesigns(await listDesigns(activeSpaceId())); } catch { setDesigns([]); } }
  async function useDesign(d: DesignRow, kind: Kind) {
    setBusy("Bringing it in…");
    try { const r = await designPicture(d.id); if (kind === "head") setHeader({ src: r.src, w: r.w, h: r.h, every: false, top: 40, name: r.name }); else insertHtml(imgHtml(r.src, SIZE[kind] || 420, kind)); closeInsert(); }
    catch (e) { setErr((e as Error).message || "Could not open that design"); } finally { setBusy(""); }
  }

  // ---- preview and downloads: what you see is exactly what is downloaded ----
  function outItems(): OutItem[] {
    const kinds = new Set<string>(); body.current?.querySelectorAll<HTMLElement>("[data-kind]").forEach((e) => kinds.add(e.dataset.kind || "pic"));
    const L2: [string, string][] = [["logo", "Logo"], ["signature", "Signature"], ["stamp", "Stamp"], ["pic", "Pictures"]];
    return [...(header ? [{ key: "letterhead", label: "Letterhead" }] : []), ...L2.filter(([k]) => kinds.has(k)).map(([k, l]) => ({ key: k, label: l })), { key: "numbers", label: "Page numbers" }];
  }
  async function withOff<T>(off: Set<string>, fn: (h: Header, numbers: boolean) => Promise<T>): Promise<T> {
    const hidden: HTMLElement[] = [];
    body.current?.querySelectorAll<HTMLElement>("[data-kind]").forEach((el) => { if (off.has(el.dataset.kind || "pic")) { const t = (el.closest(".mv") as HTMLElement) || el; if (!t.dataset.off) { t.dataset.off = "1"; t.style.display = "none"; hidden.push(t); } } });
    try { return await fn(off.has("letterhead") ? null : header, !off.has("numbers")); } finally { hidden.forEach((t) => { delete t.dataset.off; t.style.display = ""; }); }
  }
  const makePdf = useCallback((off: Set<string>) => withOff(off, (h, n) => writePdf(body.current!, { header: h, numbers: n, title })), [header, title]); // eslint-disable-line react-hooks/exhaustive-deps
  const makeWord = useCallback((off: Set<string>) => withOff(off, async (h, n) => (await import("../../../lib/writedocx")).writeDocx(body.current!, { header: h, numbers: n, title })), [header, title]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Restructure: the person's rough words, set out properly by the helper (never adds facts) ----
  function textOfPage(): string {
    const b = body.current; if (!b) return ""; const out: string[] = [];
    b.childNodes.forEach((n) => { if (n.nodeType === 3) { const t = (n.textContent || "").trim(); if (t) out.push(t); return; } const e = n as HTMLElement; if (e.nodeType !== 1 || e.classList.contains("mv") || e.classList.contains("ph") || e.dataset.off) return; out.push(e.innerText.replace(/\u00a0/g, " ").replace(/\n$/, "")); });
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function openRestructure() {
    save(); const r = saved.current; const sel = r && !r.collapsed && body.current?.contains(r.commonAncestorContainer) ? r.toString().trim() : "";
    setRs({ kind: "auto", hint: "", busy: false, err: "", scope: sel.length >= 3 ? "sel" : "all", text: sel.length >= 3 ? sel : textOfPage() });
  }
  async function runRestructure() {
    if (!rs || !body.current) return; setRs({ ...rs, busy: true, err: "" });
    try {
      const res = await restructure(rs.text, rs.kind, rs.hint); const html = markToHtml(res.text); snap();
      if (rs.scope === "sel" && saved.current) { focusBody(); const sl = window.getSelection(); if (sl?.rangeCount) sl.getRangeAt(0).deleteContents(); document.execCommand("insertHTML", false, html); }
      else {
        const b = body.current; const pics = Array.from(b.querySelectorAll<HTMLImageElement>("img")).filter((i) => !i.closest(".mv")); const logos = pics.filter((i) => i.dataset.kind === "logo"); const rest = pics.filter((i) => i.dataset.kind !== "logo");
        const movers = Array.from(b.querySelectorAll(".mv"));
        b.innerHTML = (logos.length ? `<div>${logos.map((i) => i.outerHTML).join(" ")}</div>` : "") + html + (rest.length ? `<div>${rest.map((i) => i.outerHTML).join(" ")}</div>` : ""); movers.forEach((m) => b.appendChild(m));
      }
      saveNow(); setRs(null); setLive(`Restructured. Read it through and change anything you like, or tap Preview. ${res.left_today} restructure${res.left_today === 1 ? "" : "s"} left today. Undo (↶) brings back your own words.`);
    } catch (e) { setRs((x) => (x ? { ...x, busy: false, err: (e as Error).message || "Could not restructure just now" } : x)); }
  }

  // ---- templates ----
  function openTemplates() { setTplSheet({ id: "", step: "pick" }); }
  function chooseTemplate(id: string) { setVals({}); setFi(0); setTplSheet({ id, step: "how" }); }
  function layoutOnly(id: string) { insertHtml(buildTpl(id, {})); setTplSheet(null); }
  function stopField() { fieldStop.current?.(); fieldStop.current = null; setFieldTalk(false); }
  function startField(id: string, i: number) {
    stopField(); const f = TEMPLATES[id].fields[i]; const base = (vals[f.k] || "").trim(); let closed = false; setFieldTalk(true);
    const put = (t: string) => setVals((v) => ({ ...v, [f.k]: (base ? base + (f.long ? " " : " ") : "") + t }));
    fieldStop.current = startDictation(lang, (t) => {
      if (closed) return; const m = /\bnext section\b[.,]?/i;
      if (m.test(t)) { closed = true; put(t.replace(m, "").replace(/\s+$/, "")); fieldStop.current?.(); fieldStop.current = null; setTimeout(() => goField(id, i + 1, true), 350); return; }
      put(t);
    }, (why) => { if (!closed) { setFieldTalk(false); if (why) setErr(why); } });
  }
  function goField(id: string, i: number, talk = false) {
    stopField(); const n = TEMPLATES[id].fields.length;
    if (i >= n) { finishTemplate(id); return; }
    setFi(Math.max(0, i)); setTplSheet({ id, step: "ask" }); if (talk) setTimeout(() => startField(id, i), 200);
  }
  function finishTemplate(id: string) { insertHtml(buildTpl(id, valsRef.current)); setTplSheet(null); setPrev(true); }

  // ---- voice ----
  function speak() {
    if (stopTalk.current) { stopTalk.current(); return; }
    let last = ""; setTalk(true); setPaused(false); setLive("Listening… it keeps going while you think. Tap Pause to rest or Stop when you finish. Say full stop, comma or new line for marks.");
    stopTalk.current = startDictation(lang, (t) => { last = t; setLive(t); }, (why) => { setTalk(false); setPaused(false); stopTalk.current = null; setLive(why || ""); if (last) { insertHtml(last.split("\n").map((l) => `<div>${esc(l) || "<br>"}</div>`).join("")); setLive(""); } });
  }

  function pauseTalk() { stopTalk.current?.pause(); setPaused(true); }
  function resumeTalk() { stopTalk.current?.resume(); setPaused(false); }

  // ---- long press / right click ----
  const pressT = useRef<ReturnType<typeof setTimeout> | null>(null);
  function openMenuAt(x: number, y: number, target: HTMLElement | null) {
    const img = target?.closest("img") as HTMLElement | null; const mv = target?.closest(".mv") as HTMLElement | null; const s = window.getSelection();
    if (mv && img) setMenu({ x, y, kind: "mvimg", el: mv }); else if (mv) setMenu({ x, y, kind: "mv", el: mv }); else if (img) setMenu({ x, y, kind: "img", el: img });
    else if (s && !s.isCollapsed && body.current?.contains(s.anchorNode)) setMenu({ x, y, kind: "text" }); else return false; return true;
  }
  const onDown = (e: React.PointerEvent) => { setMenu(null); if (e.button > 0) return; const t = e.target as HTMLElement; if (t.closest("[data-act]")) return; if (t.closest(".mvd") || (t.closest(".mv") && t.tagName === "IMG")) { startDrag(e, t.closest(".mv") as HTMLElement); return; } const x = e.clientX, y = e.clientY; pressT.current = setTimeout(() => openMenuAt(x, y, t), 550); };
  const cancelPress = () => { if (pressT.current) clearTimeout(pressT.current); pressT.current = null; };
  const onCtx = (e: React.MouseEvent) => { if (openMenuAt(e.clientX, e.clientY, e.target as HTMLElement)) e.preventDefault(); };

  function startDrag(e: React.PointerEvent, mv: HTMLElement) {
    e.preventDefault(); const pr = body.current!.getBoundingClientRect(); const sx = e.clientX, sy = e.clientY, ox = mv.offsetLeft, oy = mv.offsetTop; const el = e.target as HTMLElement; try { el.setPointerCapture?.(e.pointerId); } catch { /* fine */ }
    const move = (m: PointerEvent) => { mv.style.left = Math.max(0, Math.min(pr.width - 40, ox + m.clientX - sx)) + "px"; mv.style.top = Math.max(0, oy + m.clientY - sy) + "px"; };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); saveNow(); }; window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
  }
  function mvStrip(isImg: boolean) {
    const h = document.createElement("div"); h.className = "mvh"; h.contentEditable = "false";
    h.innerHTML = `<span class="mvd" title="Hold and drag to move">✥ Drag</span><button type="button" data-act="smaller" aria-label="Make smaller">−</button><button type="button" data-act="bigger" aria-label="Make bigger">+</button><button type="button" data-act="normal">${isImg ? "In the text" : "Normal text"}</button><button type="button" data-act="del" aria-label="Delete this box">🗑 Delete</button>`; return h;
  }
  function scaleMv(mv: HTMLElement, f: number) {
    const w = mv.getBoundingClientRect().width; mv.style.width = Math.max(70, Math.round(w * f)) + "px";
    if (!mv.querySelector("img")) { const inner = mv.querySelector(":scope > div:not(.mvh)") as HTMLElement | null; if (inner) [inner, ...Array.from(inner.querySelectorAll<HTMLElement>("*"))].forEach((e) => { const px = parseFloat(getComputedStyle(e).fontSize) || 16; e.style.fontSize = Math.max(6, Math.round(px * f * 10) / 10) + "px"; }); }
    saveNow();
  }
  function deleteMv(mv: HTMLElement) { body.current?.querySelector(`.ph[data-for="${mv.dataset.id}"]`)?.remove(); mv.remove(); setMenu(null); saveNow(); }
  const onBodyClick = (e: React.MouseEvent) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-act]"); const mv = btn?.closest<HTMLElement>(".mv"); if (!btn || !mv) return; e.preventDefault();
    const a = btn.dataset.act; if (a === "del") deleteMv(mv); else if (a === "normal") keepInText(mv); else scaleMv(mv, a === "bigger" ? 1.2 : 1 / 1.2);
  };
  function makeMovable(el?: HTMLElement) {
    const b = body.current!; const br = b.getBoundingClientRect(); const id = uid(); const mv = document.createElement("div"); mv.className = "mv"; mv.dataset.id = id;
    const place = (r: DOMRect) => { mv.style.left = Math.max(0, r.left - br.left) + "px"; mv.style.top = Math.max(0, r.top - br.top) + "px"; };
    const ph = document.createElement("span"); ph.className = "ph"; ph.dataset.for = id; ph.contentEditable = "false";
    if (el && el.tagName === "IMG") { const r = el.getBoundingClientRect(); place(r); mv.style.width = r.width + "px"; el.replaceWith(ph); const im = el as HTMLImageElement; im.style.width = "100%"; mv.appendChild(mvStrip(true)); mv.appendChild(im); }
    else { const s = window.getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return; const rg = s.getRangeAt(0); const r = rg.getBoundingClientRect(); place(r); mv.style.width = Math.max(160, r.width + 24) + "px"; const frag = rg.extractContents(); mv.appendChild(mvStrip(false)); const inner = document.createElement("div"); inner.appendChild(frag); mv.appendChild(inner); rg.insertNode(ph); s.removeAllRanges(); }
    b.appendChild(mv); setMenu(null); saveNow();
  }
  function keepInText(mv: HTMLElement) {
    const ph = body.current!.querySelector(`.ph[data-for="${mv.dataset.id}"]`); const img = mv.querySelector("img"); const frag = document.createDocumentFragment();
    if (img) { (img as HTMLElement).style.width = Math.round(mv.getBoundingClientRect().width) + "px"; frag.appendChild(img); } else { mv.querySelectorAll(".mvh").forEach((x) => x.remove()); mv.firstElementChild?.childNodes.forEach((n) => frag.appendChild(n.cloneNode(true))); }
    if (ph) { ph.replaceWith(frag); } else { body.current!.appendChild(frag); } mv.remove(); setMenu(null); saveNow();
  }
  function imgAct(el: HTMLElement, a: "bigger" | "smaller" | "left" | "center" | "right" | "remove") {
    const w = el.getBoundingClientRect().width;
    if (a === "bigger") el.style.width = Math.round(w * 1.2) + "px"; else if (a === "smaller") el.style.width = Math.max(30, Math.round(w / 1.2)) + "px";
    else if (a === "remove") { const mv = el.closest(".mv"); (mv || el).remove(); } else { let p = el.parentElement as HTMLElement; if (p === body.current) { const d = document.createElement("div"); el.replaceWith(d); d.appendChild(el); p = d; } p.style.textAlign = a; }
    setMenu(null); saveNow();
  }

  async function download_() {
    if (!body.current) return; setErr(""); setBusy("Making your PDF…");
    try { const b = await makePdf(new Set()); download(b, `${(title || "document").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document"}.pdf`); }
    catch (e) { setErr((e as Error).message || "Could not make the PDF"); } finally { setBusy(""); }
  }
  function fresh() {
    if (!confirm("Clear everything and start again? You can press Undo to bring it back.")) return;
    snap(); if (body.current) body.current.innerHTML = "<div><br></div>"; headerRef.current = null; setHeader(null); setBubble(null); setMenu(null); snap(); saveNow();
  }
  const tb = (label: string, onClick: () => void, extra?: string) => <button type="button" className="bt ghost sm" aria-label={extra || label} onMouseDown={(e) => e.preventDefault()} onClick={onClick} style={{ margin: 0 }}>{label}</button>;
  const mmPx = pgPx / 297;

  return (
    <main className="wrap" style={{ maxWidth: 900, paddingBottom: "6rem" }}>
      <style>{`.paper{position:relative;background-color:#fff !important;color:#1b2b26 !important;border:1px solid #d6dfdb;box-shadow:0 2px 12px rgba(0,0,0,.08);margin:.6rem auto;max-width:794px}
.paper .body{box-sizing:border-box;outline:0;color:#1b2b26 !important;min-height:var(--pg);font-family:Arial,Helvetica,sans-serif;font-size:12pt;line-height:1.4;color:#1b2b26;position:relative;word-wrap:break-word}
.paper .body img{max-width:100%;cursor:pointer}.paper .body img:active{outline:2px solid var(--seal)}
.mv{position:absolute;border:1.5px dashed var(--seal);background:rgba(255,255,255,.92);padding:.25rem;min-width:80px;resize:horizontal;overflow:auto;z-index:3}
.mv .mvh{display:flex;flex-wrap:wrap;gap:.25rem;align-items:center;font-size:.8rem;color:#0b4a3a;user-select:none;margin-bottom:.25rem;font-family:Arial,sans-serif;line-height:1}.mvh .mvd{cursor:grab;touch-action:none;padding:.5rem .55rem;border:1px dashed #0f6b56;border-radius:8px;background:#e6f3ee}.mvh button{min-width:36px;min-height:36px;border:1px solid #0f6b56;background:#fff;color:#0b4a3a;border-radius:8px;font-size:.85rem;padding:0 .45rem}.mvh button[data-act=del]{border-color:#b3261e;color:#b3261e}.wbubble{position:fixed;z-index:95;display:flex;gap:.3rem;background:#fff;border:1px solid #d6dfdb;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.25);padding:.3rem}.wbubble button{min-height:40px;padding:0 .7rem;border:1px solid #0f6b56;background:#fff;color:#0b4a3a;border-radius:8px;font-size:.9rem}.wbubble button.del{border-color:#b3261e;color:#b3261e}
.mv img{touch-action:none;cursor:grab;display:block}.ph{display:inline}
.wstick{position:sticky;top:0;z-index:20;background:var(--paper,#fff);border-bottom:1px solid #d6dfdb}.wbar{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center;padding:.35rem 0}.wbar .bt{min-height:40px}.wtray{overflow-y:auto;overflow-x:hidden;transition:max-height .25s ease,opacity .2s ease}.wtool{padding:.1rem 0 .35rem;display:flex;flex-wrap:wrap;gap:.3rem;align-items:center}.wtool .bt{min-width:40px;min-height:40px;padding:.2rem .55rem}.wtool select{min-height:40px;max-width:46vw}.wsep{display:none}
.wmenu{position:fixed;z-index:90;background:#fff;border:1px solid #d6dfdb;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.2);padding:.3rem;display:grid;min-width:190px}
.wmenu button{background:none;border:0;text-align:left;padding:.55rem .7rem;border-radius:8px;font-size:.95rem}.wmenu button:hover{background:var(--seal-soft)}
.pgl{position:absolute;right:0;font-size:.65rem;color:#a07a1f;pointer-events:none;border-top:2px solid rgba(201,154,46,.8);padding:1px 4px 0 6px;background:rgba(255,255,255,.85);border-radius:0 0 0 6px}`}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: ".5rem", flexWrap: "wrap" }}>
        <h1 style={{ margin: 0 }}>Type a document</h1>
        <div style={{ display: "flex", gap: ".4rem" }}><button type="button" className="bt ghost sm" onClick={() => setWho("ask")}>Who is this for?</button><button type="button" className="bt ghost sm" onClick={fresh}>🗑 Clear all</button></div>
      </div>
      <p className="muted" style={{ margin: ".2rem 0" }}>Type like in Word. Hold your finger (or right-click) on a picture or highlighted words to decide if they stay in the text or become a movable box.</p>

      <div className="wstick">
      <div className="wbar">
        <button type="button" className="bt ghost sm" aria-label="Undo" disabled={!hs.u} onMouseDown={(e) => e.preventDefault()} onClick={() => goHist(-1)} style={{ margin: 0, minWidth: 40 }}>↶</button>
        <button type="button" className="bt ghost sm" aria-label="Redo" disabled={!hs.r} onMouseDown={(e) => e.preventDefault()} onClick={() => goHist(1)} style={{ margin: 0, minWidth: 40 }}>↷</button>
        <button type="button" className="bt ghost sm" aria-expanded={tools} onMouseDown={(e) => e.preventDefault()} onClick={() => setTools(!tools)} style={{ margin: 0 }}>{tools ? "▲ Hide tools" : "▼ Tools"}</button>
        {canTalk && (!talk ? <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={speak} style={{ margin: 0 }}>🎤 Speak</button> : <>
          {paused ? <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={resumeTalk} style={{ margin: 0 }}>▶ Continue</button> : <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={pauseTalk} style={{ margin: 0 }}>⏸ Pause</button>}
          <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={speak} style={{ margin: 0 }}>■ Stop</button></>)}
        <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { setIns("home"); setSheet(true); }} style={{ margin: 0 }}>＋ Insert</button>
        <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={openTemplates} style={{ margin: 0 }}>▤ Templates</button>
        <button type="button" className="bt ghost sm" onMouseDown={(e) => e.preventDefault()} onClick={openRestructure} style={{ margin: 0 }}>✨ Restructure</button>
        <button type="button" className="bt sm" onMouseDown={(e) => e.preventDefault()} onClick={() => { saveNow(); setPrev(true); }} style={{ margin: "0 0 0 auto" }}>👁 Preview</button>
      </div>
      <div className="wtray" style={{ maxHeight: tools ? "40vh" : 0, opacity: tools ? 1 : 0 }}><div className="wtool" role="toolbar" aria-label="Formatting">
        
        <select aria-label="Font" defaultValue="Arial" onChange={(e) => cmd("fontName", e.target.value)} style={{ margin: 0, width: "auto" }}>{FONTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select aria-label="Size" defaultValue="12" onChange={(e) => setSize(Number(e.target.value))} style={{ margin: 0, width: "auto" }}>{SIZES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        {tb("B", () => cmd("bold"), "Bold")}{tb("I", () => cmd("italic"), "Italic")}{tb("U", () => cmd("underline"), "Underline")}
        <select aria-label="Text colour" defaultValue="" onChange={(e) => { if (e.target.value) { cmd("foreColor", e.target.value); e.target.value = ""; } }} style={{ margin: 0, width: "auto" }}><option value="">Colour…</option><option value="#1b2b26">Black</option><option value="#d62828">Red</option><option value="#1d3f9e">Blue</option><option value="#0f6b56">Green</option><option value="#7a3e9d">Purple</option></select><span className="wsep" />
        {tb("⇤", () => cmd("justifyLeft"), "Align left")}{tb("↔", () => cmd("justifyCenter"), "Centre")}{tb("⇥", () => cmd("justifyRight"), "Align right")}{tb("☰", () => cmd("justifyFull"), "Justify")}<span className="wsep" />
        {tb("• List", () => cmd("insertUnorderedList"), "Bullet list")}{tb("1. List", () => cmd("insertOrderedList"), "Numbered list")}{tb("⇥ Indent", () => cmd("indent"), "Indent")}
        <select aria-label="Heading style" defaultValue="" onChange={(e) => { if (e.target.value) { cmd("formatBlock", e.target.value); e.target.value = ""; } }} style={{ margin: 0, width: "auto" }}><option value="">Style…</option><option value="div">Normal</option><option value="h1">Heading</option><option value="h2">Sub-heading</option></select>
        <select aria-label="Line spacing" defaultValue="" onChange={(e) => { if (e.target.value) { spacing(Number(e.target.value)); e.target.value = ""; } }} style={{ margin: 0, width: "auto" }}><option value="">Spacing…</option><option value="1.15">Tight</option><option value="1.4">Normal</option><option value="1.8">Wide</option><option value="2.2">Double</option></select><span className="wsep" />
      </div></div>
      </div>
      {live && <p role="status" className="muted" style={{ margin: ".3rem 0" }}>{live}</p>}
      {busy && <p role="status" className="muted">{busy}</p>}
      {err && <p className="err" role="alert">{err}</p>}

      <div className="paper" ref={paper} data-letterhead={header ? "yes" : "no"} style={{ ["--pg" as any]: pgPx + "px", ...(header ? { backgroundImage: `url(${header.src})`, backgroundSize: "100% var(--pg)", backgroundRepeat: header.every ? "repeat-y" : "no-repeat" } : {}) }}>
        {Array.from({ length: Math.max(1, Math.ceil((bodyH - 3) / pgPx)) - 0 }, (_, i) => i + 2).filter((n) => (n - 1) * pgPx < bodyH - 3).map((n) => <span key={n} className="pgl" style={{ top: pgPx * (n - 1) }}>page {n} starts</span>)}
        <div ref={body} className="body" contentEditable suppressContentEditableWarning spellCheck
          style={{ padding: `${Math.max(20, header ? header.top : 0) * mmPx}px 9.52% ${(header?.every ? 28 : 20) * mmPx}px` }}
          onInput={save} onClick={onBodyClick} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); goHist(e.key.toLowerCase() === "y" || e.shiftKey ? 1 : -1); } }} onPointerDown={onDown} onPointerUp={cancelPress} onPointerMove={() => { /* a small wobble is fine */ }} onPointerCancel={cancelPress} onContextMenu={onCtx} />
      </div>
      <p className="muted" style={{ marginTop: ".2rem" }}>{stats.words} words · about {Math.max(1, Math.ceil((bodyH - 3) / pgPx))} page{Math.ceil((bodyH - 3) / pgPx) > 1 ? "s" : ""}{stats.saved ? ` · saved on this phone at ${stats.saved}` : ""}. Gold marks at the edge show about where a page starts; long text moves to the next page by itself when you download.</p>

      <section className="card" style={{ marginTop: ".6rem" }}>
        <label>File name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} /></label>
        {header && <label style={{ display: "flex", gap: ".4rem", alignItems: "center", margin: ".2rem 0" }}><input type="checkbox" style={{ width: "auto" }} checked={header.every} onChange={(e) => setHeader({ ...header, every: e.target.checked })} />Repeat the letterhead on every page ({header.name}) <button type="button" className="bt ghost sm" onClick={() => setHeader(null)}>Remove</button></label>}
        {header && <label>Start typing this far down the page (mm): {header.top}<input type="range" min={20} max={90} value={header.top} onChange={(e) => setHeader({ ...header, top: Number(e.target.value) })} /></label>}
        <div style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", marginTop: ".4rem" }}><button type="button" className="bt" onClick={() => { saveNow(); setPrev(true); }} disabled={!!busy}>Preview and download</button><button type="button" className="bt ghost" onClick={download_} disabled={!!busy}>Download PDF</button></div>
        <p className="muted" style={{ margin: ".4rem 0 0" }}>In the preview you can zoom, choose what goes in (letterhead, signature, stamp…) and save as PDF, Word, picture or print.</p>
      </section>

      <input ref={phoneFile} type="file" accept="image/*" hidden aria-label="Choose a picture from this phone" onChange={(e) => phoneChosen(e.target.files?.[0])} />

      {bubble && !menu && typeof window !== "undefined" && <div className="wbubble" role="toolbar" aria-label="Highlighted words" style={{ left: Math.max(8, Math.min(bubble.x - 100, window.innerWidth - 230)), top: bubble.y + 54 > window.innerHeight ? Math.max(8, bubble.y - 100) : bubble.y + 12 }}>
        {!bubble.inMv && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { makeMovable(); setBubble(null); }}>⧉ Movable box</button>}
        <button type="button" className="del" onMouseDown={(e) => e.preventDefault()} onClick={() => { focusBody(); document.execCommand("delete"); setBubble(null); saveNow(); }}>🗑 Delete</button>
      </div>}

      {menu && <div className="wmenu" style={{ left: Math.min(menu.x, (typeof window !== "undefined" ? window.innerWidth : 400) - 210), top: Math.min(menu.y, (typeof window !== "undefined" ? window.innerHeight : 600) - 280) }} role="menu">
        {menu.kind === "text" && <button type="button" role="menuitem" onClick={() => makeMovable()}>Make these words a movable box</button>}
        {menu.kind === "img" && menu.el && <>
          <button type="button" role="menuitem" onClick={() => makeMovable(menu.el)}>Make movable (put it anywhere)</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "bigger")}>Bigger</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "smaller")}>Smaller</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "left")}>Align left</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "center")}>Centre</button><button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "right")}>Align right</button>
          <button type="button" role="menuitem" onClick={() => imgAct(menu.el!, "remove")}>Remove</button></>}
        {(menu.kind === "mv" || menu.kind === "mvimg") && menu.el && <>
          <button type="button" role="menuitem" onClick={() => keepInText(menu.el!)}>Keep in the text</button>
          {menu.kind === "mvimg" && <><button type="button" role="menuitem" onClick={() => { const i = menu.el!.querySelector("img") as HTMLElement; menu.el!.style.width = Math.round(menu.el!.getBoundingClientRect().width * 1.2) + "px"; void i; setMenu(null); saveNow(); }}>Bigger</button>
            <button type="button" role="menuitem" onClick={() => { menu.el!.style.width = Math.max(30, Math.round(menu.el!.getBoundingClientRect().width / 1.2)) + "px"; setMenu(null); saveNow(); }}>Smaller</button></>}
          <button type="button" role="menuitem" onClick={() => deleteMv(menu.el!)}>Delete</button></>}
        <button type="button" role="menuitem" onClick={() => setMenu(null)}>Close</button>
      </div>}

      {sheet && <div className="sheet" role="dialog" aria-modal="true" aria-label="Insert" onClick={(e) => e.target === e.currentTarget && closeInsert()}>
        <div className="sheet-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".4rem" }}>
            {ins !== "home" ? <button type="button" className="bt ghost sm" onClick={() => { setIns("home"); setDesignPick(null); }}>← Back</button> : <h2 style={{ margin: 0 }}>Insert</h2>}
            <button type="button" className="bt ghost sm" onClick={closeInsert}>Close</button>
          </div>
          {ins === "home" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            <p className="muted" style={{ margin: 0 }}>Where is it coming from? It goes where your cursor is.</p>
            <button type="button" className="qs-item" onClick={() => { setIns("studio"); openDesigns(); }} style={{ textAlign: "left" }}><span className="ico">🎨</span><span style={{ flex: 1 }}><b>From Studio</b><br /><span>Letterheads, logos, signatures and stamps you made</span></span></button>
            <button type="button" className="qs-item" onClick={() => phoneFile.current?.click()} style={{ textAlign: "left" }}><span className="ico">📱</span><span style={{ flex: 1 }}><b>From my phone</b><br /><span>A photo or picture on this phone</span></span></button>
            <button type="button" className="qs-item" onClick={() => setIns("details")} style={{ textAlign: "left" }}><span className="ico">👤</span><span style={{ flex: 1 }}><b>Details</b><br /><span>My address and phone, or someone else&apos;s</span></span></button>
            <button type="button" className="qs-item" onClick={() => { insertHtml(`<div>${esc(today())}</div>`); closeInsert(); }} style={{ textAlign: "left" }}><span className="ico">📅</span><span style={{ flex: 1 }}><b>Today&apos;s date</b><br /><span>Puts today&apos;s date in</span></span></button>
            {canTalk && <label style={{ marginTop: ".4rem" }}>Voice language<select value={lang} onChange={(e) => setLang(e.target.value)}>{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
          </div>}
          {ins === "studio" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            {designPick ? <>
              <p style={{ margin: 0 }}><b>{designPick.name}</b> — what is it?</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                <button type="button" className="bt" onClick={() => useDesign(designPick, "head")}>Letterhead (the page top)</button>
                <button type="button" className="bt ghost" onClick={() => useDesign(designPick, "logo")}>Logo</button><button type="button" className="bt ghost" onClick={() => useDesign(designPick, "signature")}>Signature</button>
                <button type="button" className="bt ghost" onClick={() => useDesign(designPick, "stamp")}>Stamp</button><button type="button" className="bt ghost" onClick={() => useDesign(designPick, "pic")}>Just a picture</button>
              </div></> : <>
              <p className="muted" style={{ margin: 0 }}>Pick one of your designs.</p>
              {designs === null ? <p className="muted">Looking for your Studio designs…</p> : designs.length === 0 ? <p className="muted">No Studio designs found. <a href="/studio/designs">Make one in Studio</a>.</p> :
                designs.map((d) => <button key={d.id} type="button" className="qs-item" onClick={() => setDesignPick(d)} style={{ textAlign: "left" }}><span className="ico">{d.thumb ? <img src={d.thumb} alt="" style={{ width: 36, height: 36, objectFit: "cover", borderRadius: 6 }} /> : null}</span><span style={{ flex: 1 }}><b>{d.name}</b></span></button>)}
              <h3 style={{ margin: ".6rem 0 0" }}>My saved</h3>
              {mine ? <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
                {mine.brand?.logo && <button type="button" className="bt ghost" onClick={() => { insertHtml(imgHtml(mine.brand.logo, 140, "logo")); closeInsert(); }}>My logo</button>}
                {mine.sig && <button type="button" className="bt ghost" onClick={() => { insertHtml(imgHtml(mine.sig!, 150, "signature")); closeInsert(); }}>My signature</button>}
                {mine.stamp && <button type="button" className="bt ghost" onClick={() => { insertHtml(imgHtml(mine.stamp!, 120, "stamp")); closeInsert(); }}>My stamp</button>}
                {!mine.brand?.logo && !mine.sig && !mine.stamp && <p className="muted" style={{ margin: 0 }}>You have not saved a logo, signature or stamp yet. Studio has a place for them.</p>}
              </div> : <button type="button" className="bt ghost" onClick={pickMine}>Bring in my saved logo, signature and stamp</button>}
              {mineMsg && <p className="muted" role="status" style={{ margin: 0 }}>{mineMsg}</p>}</>}
          </div>}
          {ins === "phone" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            {phoneThumb && <img src={phoneThumb} alt="Your picture" style={{ maxHeight: 140, maxWidth: "100%", objectFit: "contain", borderRadius: 8, justifySelf: "start" }} />}
            <p style={{ margin: 0 }}><b>What do you want to do with it?</b></p>
            <button type="button" className="bt" onClick={() => fromPhone(phoneObj, "ocr")}>Type out the words in it (transcribe)</button>
            <button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "head")}>Use it as my letterhead (page top)</button>
            <div style={{ display: "flex", flexWrap: "wrap", gap: ".4rem" }}>
              <button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "logo")}>It is a logo</button><button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "signature")}>It is a signature</button>
              <button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "stamp")}>It is a stamp</button><button type="button" className="bt ghost" onClick={() => fromPhone(phoneObj, "pic")}>Just use it as a picture</button>
            </div>
          </div>}
          {ins === "details" && <div style={{ display: "grid", gap: ".4rem", marginTop: ".6rem" }}>
            {mine?.brand?.name ? <button type="button" className="bt ghost" onClick={() => { insertHtml(detailsHtml(mine.brand)); closeInsert(); }}>My details ({mine.brand.name})</button> : <button type="button" className="bt ghost" onClick={pickMine}>Bring in my saved details</button>}
            {mineMsg && <p className="muted" role="status" style={{ margin: 0 }}>{mineMsg}</p>}
            <p className="muted" style={{ margin: ".4rem 0 0" }}>Or type the details of someone else:</p>
            {(["name", "address", "phone", "email"] as const).map((k) => <input key={k} aria-label={`Their ${k}`} placeholder={k[0].toUpperCase() + k.slice(1)} value={other[k]} onChange={(e) => setOther({ ...other, [k]: e.target.value })} maxLength={100} style={{ margin: 0 }} />)}
            <button type="button" className="bt" disabled={!other.name.trim()} onClick={() => { insertHtml(detailsHtml(other)); closeInsert(); }}>Put these details in</button>
          </div>}
        </div>
      </div>}

      {rs && <div className="sheet" role="dialog" aria-modal="true" aria-label="Restructure" onClick={(e) => e.target === e.currentTarget && !rs.busy && setRs(null)}>
        <div className="sheet-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><h2 style={{ margin: 0 }}>Restructure</h2><button type="button" className="bt ghost sm" disabled={rs.busy} onClick={() => setRs(null)}>Close</button></div>
          <p className="muted" style={{ margin: ".4rem 0" }}>Type your own words however you like, even rough ones. I set them out properly, like a real letter, CV or memo. I do not add facts: anything missing shows as [brackets] for you to fill. You can edit everything after, and Undo brings your words back.</p>
          <p style={{ margin: ".2rem 0" }}><b>{rs.scope === "sel" ? "Using the words you highlighted" : "Using everything you typed"}</b> <span className="muted">({rs.text.split(/\s+/).filter(Boolean).length} words)</span></p>
          {rs.text.trim().length < 3 ? <p className="muted" role="status">Type a few words on the page first, for example: I want to write to my MD to go for my sister&apos;s wedding.</p> : <p className="muted" style={{ margin: 0, whiteSpace: "pre-wrap", maxHeight: 90, overflow: "auto", border: "1px solid var(--line,#d6dfdb)", borderRadius: 8, padding: ".4rem" }}>{rs.text.slice(0, 400)}{rs.text.length > 400 ? "…" : ""}</p>}
          <label>What is it?<select value={rs.kind} onChange={(e) => setRs({ ...rs, kind: e.target.value })}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Who is it for? (optional)<input value={rs.hint} maxLength={300} placeholder="For example: my MD, the school principal, my landlord" onChange={(e) => setRs({ ...rs, hint: e.target.value })} /></label>
          {rs.err && <p className="err" role="alert">{rs.err}</p>}
          <button type="button" className="bt" disabled={rs.busy || rs.text.trim().length < 3} onClick={runRestructure}>{rs.busy ? "Restructuring… this can take a few seconds" : "✨ Restructure"}</button>
        </div>
      </div>}

      {tplSheet && <div className="sheet" role="dialog" aria-modal="true" aria-label="Templates" onClick={(e) => e.target === e.currentTarget && (stopField(), setTplSheet(null))}>
        <div className="sheet-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: ".4rem" }}>
            {tplSheet.step === "pick" ? <h2 style={{ margin: 0 }}>Templates</h2> : <button type="button" className="bt ghost sm" onClick={() => { stopField(); setTplSheet(tplSheet.step === "ask" ? { id: tplSheet.id, step: "how" } : { id: "", step: "pick" }); }}>← Back</button>}
            <button type="button" className="bt ghost sm" onClick={() => { stopField(); setTplSheet(null); }}>Close</button>
          </div>
          {tplSheet.step === "pick" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            {Object.entries(TEMPLATES).map(([k, t]) => <button key={k} type="button" className="qs-item" onClick={() => chooseTemplate(k)} style={{ textAlign: "left" }}><span className="ico">▤</span><span style={{ flex: 1 }}><b>{t.label}</b><br /><span>{t.about}</span></span></button>)}
          </div>}
          {tplSheet.step === "how" && <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
            <h3 style={{ margin: 0 }}>{TEMPLATES[tplSheet.id].label}</h3>
            <button type="button" className="qs-item" onClick={() => goField(tplSheet.id, 0)} style={{ textAlign: "left" }}><span className="ico">🎤</span><span style={{ flex: 1 }}><b>Ask me, one part at a time</b><br /><span>You speak or type each part. I build the document and show a preview</span></span></button>
            <button type="button" className="qs-item" onClick={() => layoutOnly(tplSheet.id)} style={{ textAlign: "left" }}><span className="ico">⌨️</span><span style={{ flex: 1 }}><b>Put the layout in, I will type</b><br /><span>Words in [brackets] are for you to replace</span></span></button>
          </div>}
          {tplSheet.step === "ask" && (() => { const t = TEMPLATES[tplSheet.id]; const f = t.fields[fi]; const last = fi === t.fields.length - 1; return (
            <div style={{ display: "grid", gap: ".5rem", marginTop: ".6rem" }}>
              <p className="muted" style={{ margin: 0 }} aria-live="polite">{t.label} · part {fi + 1} of {t.fields.length}</p>
              <div style={{ height: 6, background: "var(--line,#d6dfdb)", borderRadius: 4 }}><div style={{ width: `${((fi + 1) / t.fields.length) * 100}%`, height: 6, background: "var(--seal,#0f6b56)", borderRadius: 4 }} /></div>
              <h3 style={{ margin: ".2rem 0 0" }}>{f.label}</h3>
              <p className="muted" style={{ margin: 0 }}>{f.hint}</p>
              <textarea aria-label={f.label} rows={f.long ? 6 : 2} value={vals[f.k] || ""} onChange={(e) => setVals({ ...vals, [f.k]: e.target.value })} style={{ margin: 0 }} />
              <div style={{ display: "flex", gap: ".4rem", flexWrap: "wrap" }}>
                {canTalk && <button type="button" className={fieldTalk ? "bt" : "bt ghost"} onClick={() => (fieldTalk ? stopField() : startField(tplSheet.id, fi))}>{fieldTalk ? "■ Stop speaking" : "🎤 Speak this part"}</button>}
                {fi > 0 && <button type="button" className="bt ghost" onClick={() => goField(tplSheet.id, fi - 1)}>← Back</button>}
                <button type="button" className="bt" onClick={() => goField(tplSheet.id, fi + 1)}>{last ? "Finish and preview" : "Next →"}</button>
              </div>
              {canTalk && <p className="muted" style={{ margin: 0, fontSize: ".85rem" }}>Tip: when you finish a part, say &ldquo;next section&rdquo; and it moves on and keeps listening. Leave a part empty to fill it in later.</p>}
              {fieldTalk && <p className="muted" role="status" style={{ margin: 0 }}>Listening…</p>}
            </div>); })()}
        </div>
      </div>}

      {prev && <OutputSheet name={title} items={outItems()} make={makePdf} word={makeWord} onClose={() => setPrev(false)} />}

      {who === "ask" && <div className="sheet" role="dialog" aria-modal="true" aria-label="Who is this for">
        <div className="sheet-in">
          <h2 style={{ margin: 0 }}>Who is this document for?</h2>
          <p className="muted" style={{ margin: ".3rem 0 .6rem" }}>Choose whose details you can bring in. Nothing is put on the page until you add it.</p>
          <div style={{ display: "grid", gap: ".5rem" }}>
            <button type="button" className="qs-item" onClick={pickMine} style={{ textAlign: "left" }}><span className="ico">👤</span><span style={{ flex: 1 }}><b>Me, with my saved details</b><br /><span>Bring in my logo, signature, stamp and address when I want</span></span></button>
            <button type="button" className="qs-item" onClick={() => setWho("other")} style={{ textAlign: "left" }}><span className="ico">👥</span><span style={{ flex: 1 }}><b>Someone else</b><br /><span>I will type their details or use their pictures</span></span></button>
            <button type="button" className="qs-item" onClick={() => setWho("none")} style={{ textAlign: "left" }}><span className="ico">📝</span><span style={{ flex: 1 }}><b>Just start typing</b><br /><span>No details for now</span></span></button>
          </div>
        </div>
      </div>}
      {mineMsg && who !== "ask" && <p className="muted" role="status">{mineMsg}</p>}
    </main>
  );
}
