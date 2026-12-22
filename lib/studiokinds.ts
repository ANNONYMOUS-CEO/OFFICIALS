/** The designs Studio can make by asking questions: what each one needs, what the styles are, and how the answers fill a design. */
import type { ComponentType } from "react";
import { LETTERHEAD_DESIGNS, PROFORMA_DESIGNS, RECEIPT_DESIGNS, type BusinessDocData } from "../components/design-studio/BusinessDocDesigns";
import { COMPLIMENTARY_CARD_DESIGNS, type ComplimentaryCardData } from "../components/design-studio/MarketingDesigns";
import { ID_CARD_DESIGNS, type IdCardData } from "../components/design-studio/IdCardDesigns";
import type { ColorScheme } from "../components/design-studio/colorSchemes";

export type FieldType = "text" | "long" | "logo" | "photo" | "items";
export type DField = { k: string; label: string; hint: string; type?: FieldType; optional?: boolean; brand?: "name" | "address" | "phone" | "email" | "logo" | "today" };
export type Vals = Record<string, string>;
export type DesignDef = { id: string; name: string; Component: ComponentType<{ data: any; colorScheme?: ColorScheme }>; BackComponent?: ComponentType<{ data: any; colorScheme?: ColorScheme }> };
export type DKind = {
  id: string; group: string; ico: string; label: string; about: string;
  w: number; h: number; mm: [number, number]; size: "a4" | "card";
  designs: DesignDef[]; fields: DField[]; data: (v: Vals) => any; marks: boolean; // marks: signature and stamp can be added
};

const company: DField[] = [
  { k: "companyName", label: "Business name", hint: "As it should appear at the top", brand: "name" },
  { k: "companyAddress", label: "Address", hint: "Street and area", brand: "address", optional: true },
  { k: "companyCity", label: "Town or city", hint: "For example: Abuja", optional: true },
  { k: "companyState", label: "State", hint: "For example: FCT", optional: true },
  { k: "companyPhone", label: "Phone number", hint: "One or two numbers", brand: "phone", optional: true },
  { k: "companyEmail", label: "Email", hint: "The business email", brand: "email", optional: true },
  { k: "companyLogo", label: "Your logo", hint: "Choose one", type: "logo", brand: "logo", optional: true },
];
export const parseItems = (s: string): { description: string; qty: number; unitPrice: number }[] => { try { const a = JSON.parse(s || "[]"); return Array.isArray(a) ? a.map((r: any) => ({ description: String(r.description || ""), qty: Number(r.qty) || 0, unitPrice: Number(r.unitPrice) || 0 })).filter((r) => r.description || r.qty || r.unitPrice) : []; } catch { return []; } };
const biz = (title?: string) => (v: Vals): BusinessDocData => ({
  companyName: v.companyName || "Your business", companyLogo: v.companyLogo || null, qrCode: null, companyAddress: v.companyAddress, companyPhone: v.companyPhone, companyEmail: v.companyEmail, companyCity: v.companyCity, companyState: v.companyState,
  docNumber: v.docNumber, docDate: v.docDate, customerName: v.customerName, customerPhone: v.customerPhone, customerAddress: v.customerAddress, items: parseItems(v.items), notes: v.notes,
  amountPaid: v.amountPaid ? Number(String(v.amountPaid).replace(/[^0-9.]/g, "")) || 0 : undefined, paymentMethod: v.paymentMethod, docTitle: title,
});
const docFields: DField[] = [
  { k: "docNumber", label: "Number on the document", hint: "For example: 001", optional: true },
  { k: "docDate", label: "Date", hint: "Today's date is filled in", brand: "today", optional: true },
  { k: "customerName", label: "Customer's name", hint: "Who it is for" },
  { k: "customerPhone", label: "Customer's phone", hint: "", optional: true },
  { k: "customerAddress", label: "Customer's address", hint: "", optional: true },
  { k: "items", label: "Items", hint: "What is being sold: a description, how many, and the price of one", type: "items" },
  { k: "notes", label: "A note at the bottom", hint: "For example: Valid for 14 days. Bank details.", type: "long", optional: true },
];
const A4 = { w: 794, h: 1123, mm: [210, 297] as [number, number], size: "a4" as const };
const CARD = { w: 338, h: 213, mm: [85.6, 54] as [number, number], size: "card" as const };

export const KINDS: DKind[] = [
  { id: "letterhead", group: "Business papers", ico: "📄", label: "Letterhead", about: "The top of your company letters, with your logo and contacts", ...A4, designs: LETTERHEAD_DESIGNS as DesignDef[], fields: company, data: biz(), marks: false },
  { id: "quotation", group: "Business papers", ico: "🧾", label: "Quotation", about: "A price offer with the items and the total", ...A4, designs: PROFORMA_DESIGNS as DesignDef[], fields: [...company, ...docFields], data: biz("QUOTATION"), marks: true },
  { id: "invoice", group: "Business papers", ico: "🧾", label: "Invoice", about: "A bill for goods or work done", ...A4, designs: PROFORMA_DESIGNS as DesignDef[], fields: [...company, ...docFields], data: biz("INVOICE"), marks: true },
  { id: "proforma", group: "Business papers", ico: "🧾", label: "Pro forma invoice", about: "An invoice sent before the work or delivery", ...A4, designs: PROFORMA_DESIGNS as DesignDef[], fields: [...company, ...docFields], data: biz("PROFORMA INVOICE"), marks: true },
  { id: "receipt", group: "Business papers", ico: "💵", label: "Receipt", about: "Proof that money was received", ...A4, designs: RECEIPT_DESIGNS as DesignDef[],
    fields: [...company, docFields[0], docFields[1], { ...docFields[2], label: "Received from", hint: "The name of who paid" }, { ...docFields[5], label: "What it was for", hint: "A description, how many, and the price of one" }, { k: "amountPaid", label: "Amount paid", hint: "Numbers only, for example 25000" }, { k: "paymentMethod", label: "How it was paid", hint: "Cash, transfer or POS", optional: true }, docFields[6]],
    data: biz(), marks: true },
  { id: "compcard", group: "Cards", ico: "🪪", label: "Complimentary or business card", about: "Front and back, with your name, role and contacts", ...CARD, designs: COMPLIMENTARY_CARD_DESIGNS as unknown as DesignDef[],
    fields: [company[0], { k: "personName", label: "Name on the card", hint: "Your full name" }, { k: "personRole", label: "Your role", hint: "For example: Managing Director", optional: true }, company[4], company[5], company[1], company[2], company[3], company[6]],
    data: (v): ComplimentaryCardData => ({ companyName: v.companyName || "Your business", companyLogo: v.companyLogo || null, qrCode: null, personName: v.personName, personRole: v.personRole, companyPhone: v.companyPhone, companyEmail: v.companyEmail, companyAddress: v.companyAddress, companyCity: v.companyCity, companyState: v.companyState }), marks: false },
  { id: "idcard", group: "Cards", ico: "🆔", label: "ID card or staff ID", about: "Front and back, with a photo and ID number", ...CARD, designs: ID_CARD_DESIGNS as unknown as DesignDef[],
    fields: [company[0], { k: "personName", label: "Name of the person", hint: "As it should print" }, { k: "personRole", label: "Role or position", hint: "For example: Sales Officer", optional: true }, { k: "personId", label: "ID number", hint: "For example: STF-014" }, { k: "personPhoto", label: "Their photo", hint: "A clear face photo", type: "photo", optional: true }, company[6], company[4], company[5], company[1], company[2], company[3]],
    data: (v): IdCardData => ({ companyName: v.companyName || "Your business", companyLogo: v.companyLogo || null, qrCode: null, personName: v.personName || "Name", personRole: v.personRole || "", personId: v.personId || "", personPhoto: v.personPhoto || null, companyPhone: v.companyPhone, companyEmail: v.companyEmail, companyAddress: v.companyAddress, companyCity: v.companyCity, companyState: v.companyState }), marks: false },
];
export const KIND_GROUPS = ["Business papers", "Cards"];
