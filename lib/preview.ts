import type { Metadata } from "next";

const API = process.env.NEXT_PUBLIC_API_URL || "";

/** Builds the title, text and picture that WhatsApp, Facebook, X and search engines show for a shared link. */
export async function previewMeta(kind: "b" | "u" | "jobs", ref: string): Promise<Metadata> {
  try {
    const r = await fetch(`${API}/preview/${kind}/${encodeURIComponent(ref)}`, { next: { revalidate: 300 } });
    if (!r.ok) return {};
    const p: { title: string; description: string; image: string | null } = await r.json();
    const image = p.image ? (p.image.startsWith("http") ? p.image : API + p.image) : undefined;
    return {
      title: p.title,
      description: p.description,
      openGraph: { title: p.title, description: p.description, siteName: "Officials", type: "website", images: image ? [image] : undefined },
      twitter: { card: image ? "summary_large_image" : "summary", title: p.title, description: p.description, images: image ? [image] : undefined },
    };
  } catch {
    return {};
  }
}
