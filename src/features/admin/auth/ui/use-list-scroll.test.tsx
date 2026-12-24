import { fireEvent, render, screen } from "@testing-library/react";

import { useListScroll } from "./use-list-scroll";

function Box({ view }: { view: string }) {
  const box = useListScroll(view);
  return <div ref={box} data-testid="cuadro" />;
}

const scrollTo = (top: number) => {
  const box = screen.getByTestId("cuadro");
  box.scrollTop = top;
  fireEvent.scroll(box);
};

it("vuelve a donde quedó la misma vista al montarse otra vez", () => {
  const { unmount } = render(<Box view="ventas|1" />);
  scrollTo(420);
  unmount();

  render(<Box view="ventas|1" />);

  expect(screen.getByTestId("cuadro").scrollTop).toBe(420);
});

it("otra vista empieza arriba y cada una recuerda la suya", () => {
  const { rerender } = render(<Box view="alumnos|1" />);
  scrollTo(300);

  rerender(<Box view="alumnos|2" />);
  expect(screen.getByTestId("cuadro").scrollTop).toBe(0);

  rerender(<Box view="alumnos|1" />);
  expect(screen.getByTestId("cuadro").scrollTop).toBe(300);
});
