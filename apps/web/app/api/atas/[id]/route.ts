import { comAta, detalharAta } from "@/lib/atas";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return comAta(id, async (db, _s, ata) => Response.json({ ata: await detalharAta(db, ata) }));
}
