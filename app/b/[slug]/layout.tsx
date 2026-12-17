import type { Metadata } from "next";
import { previewMeta } from "../../../lib/preview";

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  return previewMeta("b", params.slug);
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
