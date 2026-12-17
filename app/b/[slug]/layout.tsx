import type { Metadata } from "next";
import { previewMeta } from "../../../lib/preview";

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  return previewMeta("b", params.slug);
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
