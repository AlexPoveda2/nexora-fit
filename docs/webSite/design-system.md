# Design system: frontend

El design system de Nexora Fit vive en el repositorio
[nexorafit-design-system](https://github.com/AlexPoveda2/nexorafit-design-system): tokens (`tokens.json`),
dirección visual, reglas de UX, una spec por componente y un visor que se abre sin servidor.

- Tokens: no se editan en `src/app/globals.css`; se cambian allá y se sincronizan (`docs/ADOPCION.md`).
- Componentes: se implementan aquí, en `src/shared/ui/`, siguiendo `components/<Nombre>/README.md`.
- Checklist de UI para cada PR: `docs/UX.md` de ese repositorio.

## Diferencias pendientes de llevar al design system

Ajustes que el front hizo al construir la landing, `/planes/[deporte]` (TF-12 a TF-15) y los formularios, y que
la spec todavía no recoge. Se cierran en `docs/ADOPCION.md` del design system con su decisión
(spec o código); mientras tanto, el código manda.

| Componente | La spec dice | El código hace | Por qué |
|---|---|---|---|
| `PriceTag` (`shared/ui/price-tag.tsx`) | Tachado con `aria-label` | Texto oculto (`sr-only`) «Antes … , ahora» | Los lectores de pantalla ignoran `aria-label` en `<s>` y en elementos sin rol interactivo |
| `PackBanner` | Tachado en blanco al 70 % | Tachado en blanco al 100 % | Blanco al 70 % sobre rojo da ≈ 2,9:1 y no pasa AA para texto de 18 px |
| `SampleDayPreview` | Relleno con `blur-sm` | `blur-xs` (4 px) | Tailwind v4 corrió la escala: `blur-sm` son 8 px y las barras dejan de leerse como renglones |
| `PriceTag` con `tone="on-cta"` (`PackBanner`) | Insignia `cta` «Ahorra X %» cuando hay tachado | Sobre la sección roja la insignia va invertida: fondo `cta-foreground` y texto `cta` (#115). Fuera de ella, `cta` como dice la spec; el porcentaje se deriva de `price_cop` y `full_price_cop`, redondeado hacia abajo | Una insignia `cta` sobre el fondo `cta` no se ve (rojo sobre rojo) |
| `PlanHeader` | `priority` solo en la foto del hero | `priority` también en la foto de `/planes/[deporte]` | Es el elemento del LCP de esa página |
| `BuyBar` | Sombra hacia arriba (pendiente de token) | `border-t` y fondo `background/95` con desenfoque, sin sombra | No se agregan sombras sin token; el borde ya separa la barra del contenido |
| `BuyBar`, enlace al pack | `link` (subrayado solo en hover) | Subrayado siempre, se quita en hover; 44 px de alto | Fuera de un párrafo, sin subrayado no se distingue del texto (el color es el mismo `foreground`) |
| Formularios (UX «Formularios»): `CheckoutForm`, `RedeemForm`, `RecoverForm` | Después del primer intento se valida al salir de cada campo | Después del primer intento se valida al escribir (`reValidateMode: "onChange"`) | Al tocar el botón, el último campo pierde el foco: si su error se iba en ese instante, el botón subía bajo el dedo y el toque se perdía (#127). Costo: tras el primer intento, un error puede aparecer o cambiar mientras se escribe (p. ej. «parece incompleto» en el correo) y se anuncia con `role="alert"`; la alternativa es quitar errores al escribir y agregarlos solo al salir o al enviar |

Nota de implementación (no es de la spec): `cn()` de `shared/lib/utils.ts` registra los tamaños
propios (`text-hero`, `text-display-*`, `text-price-lg`) como tamaños de fuente; sin eso,
`cn("text-display-3", "text-price")` los tomaba por colores y borraba el tamaño.
