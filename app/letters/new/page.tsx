"use client";
import VoiceBar from "../../../components/VoiceBar";
import { useEffect, useState } from "react";
import { api } from "../../../lib/api";

const TYPES: Record<string, (v: Record<string, string>) => string> = {
  "Job application": (v) => `Dear ${v.to || "Hiring Manager"},\n\nI am writing to apply for the position of ${v.role || "[position]"} at ${v.company || "[company]"}. ${v.pitch || "I believe my skills and experience make me a strong candidate."}\n\nI have attached my CV and would welcome the chance to discuss the role with you.\n\nYours sincerely,\n${v.name}`,
  "Resignation": (v) => `Dear ${v.to || "[manager]"},\n\nI am resigning from my position as ${v.role || "[position]"} at ${v.company || "[company]"}, effective ${v.date || "[date]"}. ${v.pitch || "Thank you for the opportunity to work with the team."}\n\nYours sincerely,\n${v.name}`,
  "Request for approval": (v) => `Dear ${v.to || "[name]"},\n\nI am writing to request approval for the following: ${v.pitch || "[describe the request]"}\n\nI would be grateful for your response by ${v.date || "[date]"}.\n\nYours sincerely,\n${v.name}`,
};
const FIELDS: [string, string][] = [["to", "Send to (name)"], ["company", "Company"], ["role", "Position"], ["date", "Date"], ["pitch", "Main message"]];

export default function NewLetter() {
  const [type, setType] = useState("Job application");
  const [v, setV] = useState<Record<string, string>>({});
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api("/me").then((d) => setV((x) => ({ ...x, name: d.profile.full_name || d.username }))).catch(() => (location.href = "/"));
  }, []);
  useEffect(() => { setBody(TYPES[type](v)); }, [type, v]);
  async function save() {
    try {
      const { id } = await api("/letters", "POST", { title: `${type} ${v.company ? "- " + v.company : ""}`.trim(), body });
      location.href = `/letters/${id}`;
    } catch (e) { setError((e as Error).message); }
  }
  return (
    <>
      <h1>New letter</h1>
      <label>Letter type
        <select value={type} onChange={(e) => setType(e.target.value)}>{Object.keys(TYPES).map((t) => <option key={t}>{t}</option>)}</select>
      </label>
      {FIELDS.map(([k, label]) => (
        <label key={k}>{label}<input value={v[k] || ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>
      ))}
      <label>Edit your letter<textarea rows={14} value={body} onChange={(e) => setBody(e.target.value)} /><VoiceBar value={body} onChange={(v) => { setBody(v); }} showResult={false} /></label>
      <button onClick={save}>Save letter</button>
      <p role="alert">{error}</p>
    </>
  );
}
