import type { Metadata } from "next";
import { Suspense } from "react";

import { VideosLibrary } from "@/features/admin/videos";

export const metadata: Metadata = { title: "Videos · Panel · Nexora Fit" };

// Los filtros salen de la URL (useSearchParams): sin Suspense, `next build` no puede pre-generar
// la página.
export default function AdminVideosPage() {
  return (
    <Suspense>
      <VideosLibrary />
    </Suspense>
  );
}
