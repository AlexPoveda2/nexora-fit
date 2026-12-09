import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { FakeMediaEngine } from "@/test/fakes/fake-media-engine";
import { FakePlaybackRepository } from "@/test/fakes/fake-playback-repository";
import { renderWithContainer } from "@/test/render";

import { VideoModal, type ModalVideo } from "./video-modal";

beforeAll(() => {
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);
});

function Harness() {
  const [video, setVideo] = useState<ModalVideo | null>(null);
  return (
    <>
      <button type="button" onClick={() => setVideo({ id: "BOX-GOL-001", title: "Golpe recto" })}>
        Ver Golpe recto
      </button>
      <VideoModal video={video} onClose={() => setVideo(null)} description="Combinación 1-2" />
    </>
  );
}

it("abre el video en un diálogo, arranca solo y al cerrar lo suelta", async () => {
  const playback = new FakePlaybackRepository();
  const mediaEngine = new FakeMediaEngine();
  const user = userEvent.setup();
  renderWithContainer(<Harness />, { playback, mediaEngine });

  await user.click(screen.getByRole("button", { name: "Ver Golpe recto" }));

  const dialog = screen.getByRole("dialog", { name: "Golpe recto" });
  expect(dialog).toHaveAccessibleDescription("Combinación 1-2");
  expect(await screen.findByLabelText("Golpe recto", { selector: "video" })).toBeInTheDocument();
  expect(playback.requested).toEqual(["BOX-GOL-001"]);
  expect(mediaEngine.active).toHaveLength(1);

  await user.keyboard("{Escape}");

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(mediaEngine.active).toHaveLength(0);
  expect(screen.getByRole("button", { name: "Ver Golpe recto" })).toHaveFocus();
});
