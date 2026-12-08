import type { Metadata } from "next";

import { VideoDetailView } from "@/features/admin/videos";

type VideoPageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: VideoPageProps): Promise<Metadata> {
  const { id } = await params;
  return { title: `${id} · Videos · Panel · Nexora Fit` };
}

// El detalle se pide en el cliente con la cookie del panel (la API no se llama desde el servidor).
export default async function VideoPage({ params }: VideoPageProps) {
  const { id } = await params;
  return <VideoDetailView id={id} />;
}
