import type { Metadata } from "next";
import { previewMeta } from "../../../lib/preview";

export async function generateMetadata({ params }: { params: { username: string } }): Promise<Metadata> {
  return previewMeta("u", params.username);
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
