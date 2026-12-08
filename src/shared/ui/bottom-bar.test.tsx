import { render } from "@testing-library/react";

import { useBottomBar } from "./bottom-bar";

function Bar({ top, height }: { top: number; height: number }) {
  const ref = useBottomBar<HTMLDivElement>();
  return (
    <div
      ref={(node) => {
        if (node) node.getBoundingClientRect = () => ({ top, height }) as DOMRect;
        return ref(node);
      }}
    />
  );
}

const bottomBars = () => document.documentElement.style.getPropertyValue("--bottom-bars");

beforeEach(() => {
  window.innerHeight = 800;
});

it("suma lo que ocupan las barras visibles desde abajo y lo quita al desmontarlas", () => {
  const { rerender, unmount } = render(<Bar top={736} height={64} />);
  expect(bottomBars()).toBe("64px");

  // «Guardar día» encima de la navegación inferior.
  rerender(
    <>
      <Bar top={736} height={64} />
      <Bar top={671} height={65} />
    </>,
  );
  expect(bottomBars()).toBe("129px");

  unmount();
  expect(bottomBars()).toBe("");
});

it("una barra oculta (alto 0) no cuenta", () => {
  render(<Bar top={0} height={0} />);
  expect(bottomBars()).toBe("");
});
