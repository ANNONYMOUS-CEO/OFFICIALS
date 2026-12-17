export const KINDS: [string, string][] = [
  ["cac_certificate", "CAC certificate"], ["cac_status_report", "CAC status report"], ["memart", "Memorandum and articles"], ["tax_clearance", "Tax clearance (FIRS or state)"],
  ["tin", "Tax ID (TIN)"], ["vat", "VAT registration"], ["pension", "Pension (PenCom) compliance"], ["itf", "ITF certificate"], ["nsitf", "NSITF certificate"], ["bpp", "BPP registration"],
  ["operating_licence", "Operating licence or permit"], ["insurance", "Insurance"], ["financial_statement", "Financial statement"], ["award", "Award or recognition letter"], ["contract", "Contract"], ["other", "Other"],
];
export const kindName = (k: string) => KINDS.find((x) => x[0] === k)?.[1] || "Other";
export const VIS: [string, string][] = [["private", "Only admin and HR"], ["staff", "All staff"], ["members", "Members only"], ["partners", "Partners only"], ["public", "Anyone (shown on the public page)"]];
export const SIZES = ["1-10", "11-50", "51-200", "201-500", "500+"];

/** Reads a PDF, JPEG or PNG into a data URL. Pictures are shrunk; PDFs are limited to 1.8 MB. */
export async function readDoc(f: File): Promise<string> {
  if (f.type === "application/pdf") {
    if (f.size > 1_800_000) throw new Error("That PDF is over 1.8 MB. Compress it or upload a photo of it");
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("Could not read that file")); r.readAsDataURL(f); });
  }
  const { fileToDataUrl } = await import("./img");
  return fileToDataUrl(f, 1600, f.type === "image/png");
}
/** Opens a stored document in a new tab (data URLs are turned into a blob so PDFs show properly). */
export function openData(dataUrl: string) {
  const [head, b64] = dataUrl.split(",");
  const type = /data:([^;]+)/.exec(head)?.[1] || "application/octet-stream";
  const bin = atob(b64); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type })); window.open(url, "_blank"); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const STATUS: Record<string, string> = { ok: "Valid", soon: "Expires soon", expired: "Expired", none: "No expiry" };

export const PERSONAL_KINDS: [string, string][] = [["degree", "Degree or diploma"], ["certificate", "Certificate or training"], ["nysc", "NYSC certificate"], ["reference_letter", "Reference letter"], ["cv", "CV copy"], ["licence", "Licence or permit"], ["award", "Award"], ["other", "Other"]];
