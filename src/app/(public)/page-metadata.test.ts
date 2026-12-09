import { publicPageMetadata } from "./page-metadata";

it("título, descripción, canonical y Open Graph de una página pública", () => {
  const metadata = publicPageMetadata({
    title: "Pack completo · Nexora Fit",
    description: "Los 4 deportes.",
    path: "/pack-completo",
  });

  expect(metadata).toMatchObject({
    title: "Pack completo · Nexora Fit",
    description: "Los 4 deportes.",
    alternates: { canonical: "/pack-completo" },
    openGraph: { url: "/pack-completo", siteName: "Nexora Fit", locale: "es_CO" },
    twitter: { card: "summary_large_image" },
  });
});

it("sin foto propia usa la imagen del sitio; con foto, la suya", () => {
  const sitewide = publicPageMetadata({ title: "t", description: "d", path: "/" });
  expect(sitewide.openGraph?.images).toEqual([
    expect.objectContaining({ url: "/opengraph-image?v=1", width: 1200, height: 630 }),
  ]);

  const sport = publicPageMetadata({
    title: "t",
    description: "d",
    path: "/planes/boxeo",
    imageUrl: "https://vz-x.b-cdn.net/boxeo.jpg",
  });
  expect(sport.openGraph?.images).toEqual([{ url: "https://vz-x.b-cdn.net/boxeo.jpg" }]);
  expect(sport.twitter?.images).toEqual([{ url: "https://vz-x.b-cdn.net/boxeo.jpg" }]);
});
