export type FeedItem = {
  kind: "business" | "person" | "job" | "cv" | "listing" | "company"; id: string; like_kind?: "business" | "person" | "listing" | "company"; size?: string; founded?: string; price?: string; type?: string; modes?: string[]; skills?: string[]; avatar?: string | null; has_cover?: boolean; docs_n?: number; has_pdf?: boolean; has_jpg?: boolean; comments?: number; jobs?: number; title: string; subtitle: string; text: string;
  place: string; image: string | null; likes: number; views: number; liked: boolean; saved?: boolean; rating?: number | null; rating_count?: number; verified?: boolean; jobs_done?: number;
  distance_km: number | null; posted: string;
};

export const KIND_LABEL = { business: "Business", person: "Professional", job: "Job", cv: "CV", listing: "Listing", company: "Company" } as const;

export function pathFor(item: Pick<FeedItem, "kind" | "id">): string {
  const id = encodeURIComponent(item.id);
  return item.kind === "business" ? `/b/${id}` : item.kind === "person" ? `/u/${id}` : item.kind === "cv" ? `/cv/${id}` : item.kind === "listing" ? `/listing/${id}` : item.kind === "company" ? `/c/${id}` : `/jobs/${id}`;
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return `${Math.floor(s / (86400 * 30))}mo ago`;
}

/** Only ever go to a page on this site. Stops a QR code or link from sending someone elsewhere. */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

/** Turns a scanned QR text or typed address into a page on this site, or null. */
export function resolveScan(text: string, origin: string): string | null {
  const t = text.trim();
  if (!t) return null;
  if (/^@?[a-z0-9_]{3,30}$/.test(t)) return `/u/${t.replace("@", "")}`;
  try {
    const u = new URL(t, origin);
    if (u.origin === origin && /^\/(b|u|jobs|verify)\/[^/]+$/.test(u.pathname)) return u.pathname;
  } catch { /* not an address */ }
  return null;
}
