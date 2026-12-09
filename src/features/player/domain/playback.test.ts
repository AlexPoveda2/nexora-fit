import { isHls } from "./playback";

it("reconoce HLS por el tipo que manda la API, sin importar mayúsculas", () => {
  expect(isHls({ type: "application/x-mpegURL", url: "https://cdn/x/playlist.m3u8?token=a" })).toBe(
    true,
  );
  expect(isHls({ type: "application/vnd.apple.mpegurl", url: "https://cdn/x" })).toBe(true);
});

it("ignora los parámetros del tipo", () => {
  expect(isHls({ type: "application/x-mpegURL; charset=utf-8", url: "https://cdn/x" })).toBe(true);
});

it("un MP4 no es HLS", () => {
  expect(isHls({ type: "video/mp4", url: "https://r2/x/720p.mp4" })).toBe(false);
});

it("sin tipo, decide por la extensión", () => {
  expect(isHls({ type: "", url: "https://cdn/x/playlist.m3u8?token=a&expires=1" })).toBe(true);
  expect(isHls({ type: "", url: "https://cdn/x/720p.mp4" })).toBe(false);
});
