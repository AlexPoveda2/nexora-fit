// API pública de admin/auth. /admin/login monta AdminLoginView; con el token del enlace del correo,
// AdminLinkHandler; y con el id del desafío, AdminOtpView. El layout del panel monta AdminShell.
export { isChallengeId } from "./domain/otp-code";
export { AdminLinkHandler } from "./ui/admin-link-handler";
export { AdminLoginView } from "./ui/admin-login-view";
export { AdminOtpView } from "./ui/admin-otp-view";
export { AdminShell } from "./ui/admin-shell";
export { isAdminSection } from "./ui/admin-nav";
