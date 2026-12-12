import { notFound } from "next/navigation";
import { nomePortal } from "@/lib/transparencia";
import { Portal } from "./portal";

export const dynamic = "force-dynamic";

export default async function PaginaPortal({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const nome = await nomePortal(slug);
  if (nome === null) notFound();
  return <Portal slug={slug} nome={nome} />;
}
