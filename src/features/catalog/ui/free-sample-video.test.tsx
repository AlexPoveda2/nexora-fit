import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { FakeMediaEngine } from "@/test/fakes/fake-media-engine";
import { FakePlaybackRepository, samplePlayback } from "@/test/fakes/fake-playback-repository";
import { renderWithContainer } from "@/test/render";

import { FreeSampleVideo } from "./free-sample-video";

beforeAll(() => {
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
});

const sample = {
  videoId: "BOX-GOL-001",
  title: "Golpe recto",
  posterUrl: "https://p.example/1.jpg",
};

it("muestra el poster y el título; la firma se pide al pulsar ▶", async () => {
  const playback = new FakePlaybackRepository({
    playback: (id) => samplePlayback(id, { watermark: null }),
  });
  const mediaEngine = new FakeMediaEngine();
  renderWithContainer(<FreeSampleVideo sample={sample} />, { playback, mediaEngine });

  expect(screen.getByRole("heading", { name: "Video de muestra gratis" })).toBeInTheDocument();
  expect(screen.getByText("Golpe recto", { selector: "figcaption" })).toBeInTheDocument();
  expect(document.querySelector("img")).toHaveAttribute("src", sample.posterUrl);
  expect(playback.requested).toEqual([]);

  await userEvent.click(screen.getByRole("button", { name: "Reproducir Golpe recto" }));

  expect(await screen.findByLabelText("Golpe recto", { selector: "video" })).toBeInTheDocument();
  expect(playback.requested).toEqual(["BOX-GOL-001"]);
  expect(mediaEngine.active).toHaveLength(1);
  // La muestra gratis no lleva marca de agua.
  expect(document.querySelector("[data-position]")).toBeNull();
});

it("sin poster deja el fondo negro con ▶", () => {
  renderWithContainer(<FreeSampleVideo sample={{ ...sample, posterUrl: null }} />);

  expect(document.querySelector("img")).toBeNull();
  expect(screen.getByRole("button", { name: "Reproducir Golpe recto" })).toBeInTheDocument();
});
