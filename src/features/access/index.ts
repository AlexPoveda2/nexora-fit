// API pública de access. La página /acceder monta AccessView, o MagicLinkHandler si llega con el
// token del enlace del correo; el layout de /mis-planes monta StudentHeader (con el SessionMenu).
export { AccessView } from "./ui/access-view";
export { MagicLinkHandler } from "./ui/magic-link-handler";
export { StudentHeader } from "./ui/student-header";
