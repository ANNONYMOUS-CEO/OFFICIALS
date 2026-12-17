import type { Metadata } from "next";
import { previewMeta } from "../../../lib/preview";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  return previewMeta("jobs", params.id);
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
