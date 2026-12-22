/** Turns what a person said into just the detail that goes in the document: "my name is Ada Obi" becomes "Ada Obi". */
const LEAD: RegExp[] = [
  /^(?:uh+|um+|er+|okay|ok|so|well|alright)[,.\s]+/i,
  /^(?:my|the|his|her|their|our)\s+(?:full\s+|official\s+|home\s+|office\s+|postal\s+|house\s+|email\s+|e-mail\s+|phone\s+|mobile\s+|telephone\s+|contact\s+)*(?:name|address|number|email|e-mail|phone|mobile|telephone|company|business|organi[sz]ation|subject|title|job|post|position|role|age|date|town|city|state|location)\s+(?:is|are|was|will be)\s+/i,
  /^(?:i\s+am|i'm|im|i\s+am\s+called|this\s+is|it\s+is|it's|its|call\s+me|they\s+call\s+me|that\s+is|that's)\s+/i,
  /^(?:i\s+live|i\s+stay|we\s+live|we\s+stay|i\s+am\s+living|i'm\s+living|i\s+reside|we\s+are\s+located|we\s+are|i\s+am\s+located|located|situated|based)\s+(?:at|in|on|near|around)\s+/i,
  /^(?:write|put|type|use)\s+/i,
];
const titleCase = (t: string) => (t === t.toLowerCase() ? t.replace(/\b([a-z])/g, (m) => m.toUpperCase()) : t);
export function cleanAnswer(label: string, raw: string, long?: boolean): string {
  let t = (raw || "").replace(/\s+/g, " ").trim(); if (!t || long) return raw;
  for (let k = 0; k < 4; k++) { let hit = false; for (const re of LEAD) { if (re.test(t)) { t = t.replace(re, ""); hit = true; } } if (!hit) break; }
  t = t.replace(/[\s.]+$/, "").trim();
  const l = label.toLowerCase();
  if (/e-?mail/.test(l)) t = t.replace(/\s+at\s+(?=\S+\s+dot\s)/i, "@").replace(/\s+at the rate( of)?\s+/gi, "@").replace(/\s+dot\s+/gi, ".").replace(/\s+/g, "").toLowerCase();
  else if (/phone|number|mobile|tel\b|whatsapp/.test(l) && !/id|account|plot|house|flat|reference|ref/.test(l)) { const d = t.replace(/[^\d+\s-]/g, "").replace(/\s+/g, " ").trim(); if (d.replace(/\D/g, "").length >= 7) t = d; }
  else if (/\bname\b/.test(l) && !/company|business|organi[sz]ation/.test(l)) t = titleCase(t);
  return t;
}
