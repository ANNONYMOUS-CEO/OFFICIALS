// Page sizes, template fields and the built-in templates of the Studio editor.
// Sizes are in pixels at 96 per inch; exports are rendered at 3x for print.
export type SizeKey = "a4" | "a4l" | "a5" | "slip" | "card" | "id" | "post";
export const SIZES: Record<SizeKey, { label: string; w: number; h: number; mm: [number, number] }> = {
  a4: { label: "A4 portrait", w: 794, h: 1123, mm: [210, 297] },
  a4l: { label: "A4 landscape", w: 1123, h: 794, mm: [297, 210] },
  a5: { label: "A5", w: 559, h: 794, mm: [148, 210] },
  slip: { label: "Complimentary slip", w: 794, h: 374, mm: [210, 99] },
  card: { label: "Business card", w: 324, h: 204, mm: [85.6, 54] },
  id: { label: "ID card (portrait)", w: 204, h: 324, mm: [54, 85.6] },
  post: { label: "Social post", w: 800, h: 800, mm: [211.7, 211.7] },
};

/** Fields that templates use as {{name}}. Brand fields come from the brand kit, the rest are typed in the Fields tab. */
export const FIELD_LABELS: Record<string, string> = {
  company: "Company or business name", tagline: "Tagline", address: "Address", phone: "Phone", email: "Email", website: "Website", rc: "CAC number",
  name: "Person's name", title: "Title or position", staff_id: "Staff ID", date: "Date", ref: "Reference number", to: "Addressed to", subject: "Subject",
  url: "Page address (for QR)", expiry: "Card expires",
};
export type Fields = Record<string, string>;

export function fillText(t: string, f: Fields): string {
  return t.replace(/\{\{(\w+)\}\}/g, (_, k) => (f[k] !== undefined && f[k] !== "" ? f[k] : `{{${k}}}`));
}

export type Brand = { name: string; tagline: string; address: string; phone: string; email: string; website: string; reg_no: string; primary: string; secondary: string; font: string; logo: string | null };
export function brandFields(b: Brand): Fields {
  return { company: b.name, tagline: b.tagline, address: b.address, phone: b.phone, email: b.email, website: b.website, rc: b.reg_no };
}

// ---- template elements ----
type T = { t: "text"; x: number; y: number; w: number; text: string; size?: number; bold?: boolean; color?: string; align?: "left" | "center" | "right"; font?: "brand" | "serif" }
  | { t: "rect"; x: number; y: number; w: number; h: number; fill: string; stroke?: string }
  | { t: "line"; x: number; y: number; w: number; color: string; width?: number }
  | { t: "qr"; x: number; y: number; size: number; value: string }
  | { t: "logo"; x: number; y: number; w: number; h: number }
  | { t: "photo"; x: number; y: number; w: number; h: number };
export type Element = T;
export type Template = { id: string; name: string; size: SizeKey; note: string; build: (b: Brand) => Element[][] };

const head = (b: Brand, W: number): Element[] => [
  { t: "rect", x: 0, y: 0, w: W, h: 12, fill: b.primary },
  { t: "logo", x: 48, y: 36, w: 72, h: 72 },
  { t: "text", x: 134, y: 42, w: W - 190, text: "{{company}}", size: 26, bold: true, color: b.primary, font: "brand" },
  { t: "text", x: 134, y: 78, w: W - 190, text: "{{tagline}}", size: 13, color: "#5a6b65" },
  { t: "line", x: 48, y: 124, w: W - 96, color: b.secondary, width: 2 },
];
const foot = (b: Brand, W: number, H: number): Element[] => [
  { t: "line", x: 48, y: H - 76, w: W - 96, color: b.secondary, width: 1 },
  { t: "text", x: 48, y: H - 64, w: W - 96, text: "{{address}}  |  {{phone}}  |  {{email}}  |  {{website}}", size: 11, color: "#5a6b65", align: "center" },
  { t: "text", x: 48, y: H - 46, w: W - 96, text: "CAC: {{rc}}", size: 10, color: "#8a9a94", align: "center" },
];

export const TEMPLATES: Template[] = [
  { id: "letterhead", name: "Letterhead", size: "a4", note: "Company letters", build: (b) => [[...head(b, 794), ...foot(b, 794, 1123),
    { t: "text", x: 48, y: 150, w: 300, text: "{{date}}", size: 13 }, { t: "text", x: 48, y: 190, w: 400, text: "{{to}}", size: 13 },
    { t: "text", x: 48, y: 260, w: 698, text: "{{subject}}", size: 15, bold: true },
    { t: "text", x: 48, y: 300, w: 698, text: "Write your letter here. Keep paragraphs short and clear.", size: 13 }]] },
  { id: "memo", name: "Memo", size: "a4", note: "Internal notice to staff", build: (b) => [[...head(b, 794), ...foot(b, 794, 1123),
    { t: "text", x: 48, y: 144, w: 698, text: "MEMO", size: 30, bold: true, color: b.primary, font: "brand" },
    { t: "text", x: 48, y: 200, w: 698, text: "To: {{to}}\nFrom: {{name}}, {{title}}\nDate: {{date}}\nRef: {{ref}}", size: 14 },
    { t: "line", x: 48, y: 300, w: 698, color: "#d6dfdb" },
    { t: "text", x: 48, y: 320, w: 698, text: "{{subject}}", size: 17, bold: true }, { t: "text", x: 48, y: 360, w: 698, text: "Write the message here.", size: 13 }]] },
  { id: "invoice", name: "Invoice or quotation", size: "a4", note: "With a table for items", build: (b) => {
    const rows: Element[] = []; for (let i = 0; i < 8; i++) rows.push({ t: "line", x: 48, y: 372 + i * 44, w: 698, color: "#d6dfdb" });
    return [[...head(b, 794), ...foot(b, 794, 1123),
      { t: "text", x: 48, y: 144, w: 400, text: "INVOICE", size: 30, bold: true, color: b.primary, font: "brand" },
      { t: "text", x: 48, y: 200, w: 340, text: "Bill to:\n{{to}}", size: 14 }, { t: "text", x: 480, y: 200, w: 266, text: "Invoice no: {{ref}}\nDate: {{date}}", size: 14, align: "right" },
      { t: "rect", x: 48, y: 320, w: 698, h: 36, fill: b.primary },
      { t: "text", x: 58, y: 329, w: 380, text: "Description", size: 13, bold: true, color: "#ffffff" }, { t: "text", x: 450, y: 329, w: 60, text: "Qty", size: 13, bold: true, color: "#ffffff" },
      { t: "text", x: 530, y: 329, w: 100, text: "Price", size: 13, bold: true, color: "#ffffff" }, { t: "text", x: 640, y: 329, w: 96, text: "Amount", size: 13, bold: true, color: "#ffffff", align: "right" },
      ...rows, { t: "text", x: 480, y: 740, w: 266, text: "Total: N", size: 18, bold: true, align: "right" },
      { t: "text", x: 48, y: 800, w: 698, text: "Payment details: write bank name, account name and account number here.", size: 12, color: "#5a6b65" }]];
  } },
  { id: "certificate", name: "Certificate", size: "a4l", note: "Awards, training, appreciation", build: (b) => [[
    { t: "rect", x: 20, y: 20, w: 1083, h: 754, fill: "#ffffff", stroke: b.primary }, { t: "rect", x: 34, y: 34, w: 1055, h: 726, fill: "#ffffff", stroke: b.secondary },
    { t: "logo", x: 531, y: 70, w: 60, h: 60 }, { t: "text", x: 100, y: 150, w: 923, text: "{{company}}", size: 22, bold: true, color: b.primary, align: "center", font: "brand" },
    { t: "text", x: 100, y: 230, w: 923, text: "CERTIFICATE OF APPRECIATION", size: 38, bold: true, color: b.primary, align: "center", font: "serif" },
    { t: "text", x: 100, y: 320, w: 923, text: "This is proudly presented to", size: 16, align: "center", color: "#5a6b65" },
    { t: "text", x: 100, y: 365, w: 923, text: "{{name}}", size: 44, bold: true, align: "center", font: "serif", color: b.secondary },
    { t: "text", x: 160, y: 450, w: 803, text: "In recognition of outstanding service and commitment. Write the reason here.", size: 16, align: "center" },
    { t: "line", x: 160, y: 650, w: 280, color: "#1b2b26" }, { t: "text", x: 160, y: 658, w: 280, text: "Signature", size: 12, align: "center", color: "#5a6b65" },
    { t: "line", x: 683, y: 650, w: 280, color: "#1b2b26" }, { t: "text", x: 683, y: 658, w: 280, text: "Date: {{date}}", size: 12, align: "center", color: "#5a6b65" }]] },
  { id: "idcard", name: "Staff ID card", size: "id", note: "With photo, QR check and expiry", build: (b) => [[
    { t: "rect", x: 0, y: 0, w: 204, h: 96, fill: b.primary }, { t: "logo", x: 14, y: 14, w: 36, h: 36 },
    { t: "text", x: 56, y: 18, w: 140, text: "{{company}}", size: 12, bold: true, color: "#ffffff" }, { t: "text", x: 56, y: 52, w: 140, text: "STAFF ID", size: 9, color: b.secondary, bold: true },
    { t: "photo", x: 52, y: 62, w: 100, h: 100 }, { t: "text", x: 8, y: 172, w: 188, text: "{{name}}", size: 15, bold: true, align: "center" },
    { t: "text", x: 8, y: 194, w: 188, text: "{{title}}", size: 11, align: "center", color: "#5a6b65" }, { t: "text", x: 8, y: 214, w: 188, text: "ID: {{staff_id}}", size: 11, bold: true, align: "center", color: b.primary },
    { t: "qr", x: 70, y: 236, size: 64, value: "{{url}}" }, { t: "text", x: 8, y: 304, w: 188, text: "Expires {{expiry}}", size: 8, align: "center", color: "#8a9a94" }]] },
  { id: "slip", name: "Complimentary slip", size: "slip", note: "With compliments", build: (b) => [[
    { t: "rect", x: 0, y: 0, w: 794, h: 10, fill: b.primary }, { t: "logo", x: 40, y: 30, w: 64, h: 64 },
    { t: "text", x: 120, y: 34, w: 620, text: "{{company}}", size: 24, bold: true, color: b.primary, font: "brand" }, { t: "text", x: 120, y: 68, w: 620, text: "{{tagline}}", size: 12, color: "#5a6b65" },
    { t: "text", x: 40, y: 140, w: 714, text: "With compliments", size: 22, font: "serif", color: b.secondary, bold: true },
    { t: "line", x: 40, y: 300, w: 714, color: b.secondary }, { t: "text", x: 40, y: 312, w: 714, text: "{{address}}  |  {{phone}}  |  {{email}}  |  {{website}}", size: 11, color: "#5a6b65", align: "center" }]] },
  { id: "cover", name: "Cover page", size: "a4", note: "Front page of a profile or report", build: (b) => [[
    { t: "rect", x: 0, y: 0, w: 794, h: 1123, fill: b.primary }, { t: "rect", x: 0, y: 780, w: 794, h: 8, fill: b.secondary },
    { t: "logo", x: 297, y: 150, w: 200, h: 200 }, { t: "text", x: 60, y: 420, w: 674, text: "{{company}}", size: 44, bold: true, color: "#ffffff", align: "center", font: "serif" },
    { t: "text", x: 60, y: 520, w: 674, text: "COMPANY PROFILE", size: 22, color: b.secondary, bold: true, align: "center" },
    { t: "text", x: 60, y: 830, w: 674, text: "{{address}}\n{{phone}}  |  {{email}}\n{{website}}", size: 15, color: "#ffffff", align: "center" },
    { t: "text", x: 60, y: 960, w: 674, text: "CAC: {{rc}}", size: 13, color: "#cfe3dc", align: "center" }]] },
  { id: "minutes", name: "Minutes of meeting", size: "a4", note: "Decisions and action items", build: (b) => [[...head(b, 794), ...foot(b, 794, 1123),
    { t: "text", x: 48, y: 144, w: 698, text: "MINUTES OF MEETING", size: 26, bold: true, color: b.primary, font: "brand" },
    { t: "text", x: 48, y: 196, w: 698, text: "Subject: {{subject}}\nDate: {{date}}\nPresent: \nAbsent: ", size: 14 },
    { t: "text", x: 48, y: 330, w: 698, text: "Agenda and discussion", size: 15, bold: true }, { t: "text", x: 48, y: 360, w: 698, text: "1. ", size: 13 },
    { t: "text", x: 48, y: 620, w: 698, text: "Action items (who, what, by when)", size: 15, bold: true }, { t: "text", x: 48, y: 650, w: 698, text: "1. ", size: 13 },
    { t: "text", x: 48, y: 960, w: 698, text: "Recorded by: {{name}}, {{title}}", size: 12, color: "#5a6b65" }]] },
  { id: "bizcard", name: "Business card", size: "card", note: "Front side with QR", build: (b) => [[
    { t: "rect", x: 0, y: 0, w: 324, h: 204, fill: b.primary }, { t: "rect", x: 0, y: 0, w: 8, h: 204, fill: b.secondary },
    { t: "text", x: 24, y: 24, w: 190, text: "{{name}}", size: 18, bold: true, color: "#ffffff", font: "brand" }, { t: "text", x: 24, y: 50, w: 190, text: "{{title}}", size: 11, color: b.secondary },
    { t: "text", x: 24, y: 120, w: 200, text: "{{phone}}\n{{email}}\n{{website}}", size: 10, color: "#ffffff" },
    { t: "qr", x: 236, y: 118, size: 64, value: "{{url}}" }, { t: "text", x: 24, y: 176, w: 260, text: "{{company}}", size: 9, color: "#cfe3dc" }]] },
  { id: "blank", name: "Blank page", size: "a4", note: "Start from nothing", build: () => [[]] },
];
