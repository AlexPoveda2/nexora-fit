import { z } from "zod";

// Zod sin JIT (issue #166). Con JIT, cada z.object prueba `new Function("")` al crearse; la CSP no
// permite eval y el navegador reporta la violación aunque zod la atrape. La UI importa `z` desde
// aquí (regla de ESLint) para que la configuración corra antes de crear cualquier esquema.
z.config({ jitless: true });

export { z };
