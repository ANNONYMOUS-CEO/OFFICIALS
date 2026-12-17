import type { Metadata } from "next";
import { previewMeta } from "../../../lib/preview";

export async function generateMetadata(props: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const params = await props.params;
  return previewMeta("u", params.username);
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
