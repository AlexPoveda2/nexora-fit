import { z } from "./zod";

it("deja zod sin JIT: no evalúa código, que la CSP no permite", () => {
  expect(z.config().jitless).toBe(true);
  expect(z.object({ nombre: z.string() }).parse({ nombre: "Laura" })).toEqual({ nombre: "Laura" });
});
