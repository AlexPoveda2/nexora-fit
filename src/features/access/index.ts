// API pública de access. La página /acceder monta AccessView, o MagicLinkHandler si llega con el
// token del enlace del correo; el layout de /mis-planes monta StudentHeader (con el SessionMenu).
// Los buscadores del panel usan looksLikeAccessCode y mightBeAccessCode para no llevar un código,
// ni un pedazo, a la URL.
export { AccessView } from "./ui/access-view";
export { MagicLinkHandler } from "./ui/magic-link-handler";
export { StudentHeader } from "./ui/student-header";
export { looksLikeAccessCode, mightBeAccessCode } from "./domain/access-code";
