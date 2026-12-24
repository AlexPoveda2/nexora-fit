import { AppError, unknownVideoIds } from "@/shared/domain/errors";

// Traduce el `code` de la API a un mensaje para la persona (planeación front §7). Los
// componentes nunca muestran el texto crudo del servidor: siempre pasan por aquí.
const MESSAGES: Record<string, string> = {
  INVALID_CODE: "Ese código no existe. Revisa que esté bien escrito.",
  INVALID_CODE_FORMAT:
    "El código tiene la forma NXF-XXXX-XXXX. Revisa que esté completo y bien escrito.",
  ORDER_REFERENCE_NOT_CODE:
    "Esa es la referencia de tu orden, no tu código. El código tiene la forma NXF-XXXX-XXXX y está en el correo «Tu acceso a Nexora Fit».",
  INVALID_TOKEN: "El enlace venció o ya se usó. Pide uno nuevo.",
  INVALID_OTP_FORMAT: "El código tiene 6 dígitos. Revisa que esté completo.",
  CODE_NOT_SENT: "No pudimos enviarte el código. Intenta entrar de nuevo en unos minutos.",
  INVALID_CREDENTIALS: "El correo o la contraseña no son correctos.",
  INVALID_PASSWORD: "La contraseña debe tener entre 12 y 128 caracteres.",
  WRONG_PASSWORD: "La contraseña actual no es correcta.",
  CAPTCHA_REQUIRED: "Confirma que no eres un robot para seguir.",
  RATE_LIMITED: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  NO_ACCESS: "No tienes acceso a este plan.",
  INVALID_PRODUCT: "Revisa el precio y la duración del producto.",
  PRODUCT_UNAVAILABLE: "Este producto no está disponible en este momento.",
  NOTHING_TO_AUTHORIZE:
    "Este plan ya no tiene un pago esperando: otro administrador lo autorizó o se anuló la orden.",
  DURATION_UNAVAILABLE: "Esa duración ya no está a la venta. Elige otra.",
  VIDEO_IN_USE: "Este video se usa en uno o más planes. Quítalo de ahí primero.",
  VIDEO_ID_TAKEN: "Ya existe un video con ese ID. Usa el siguiente libre.",
  INVALID_VIDEO_ID:
    "El ID tiene la forma BOX-GOL-001 y empieza por el deporte y la categoría elegidos.",
  INVALID_VIDEO: "Revisa los datos del video.",
  CATEGORY_EXISTS: "Ese deporte ya tiene una categoría con ese código.",
  INVALID_CATEGORY: "Revisa los datos de la categoría.",
  VIDEO_PROVIDER_UNAVAILABLE:
    "El servicio de video no está disponible. Intenta de nuevo en un momento.",
  INVALID_VIDEO_FILE: "Elige un archivo de video (MP4, MOV…).",
  UPLOAD_FAILED:
    "La subida se cortó. Revisa tu conexión e inténtalo de nuevo: sigue desde donde quedó.",
  UPLOAD_REJECTED:
    "El servicio de video ya no acepta esta subida (pudo vencer). Hay que empezarla de nuevo.",
  UPLOAD_CONFLICT: "Otra subida de este video empezó al mismo tiempo. Recarga la página.",
  INVALID_PLAN:
    "Revisa los datos del plan: algún texto o número pasa los topes, la muestra gratis no está lista o el día de ejemplo no es de este plan.",
  INVALID_ROUTINE:
    "La rutina pasa los topes permitidos (semanas, días, bloques, ejercicios o textos).",
  INVALID_ORDER_STATE: "La orden ya cambió de estado. Recarga la página.",
  VALIDATION_ERROR: "Revisa los campos marcados.",
  NETWORK_ERROR: "Revisa tu conexión e intenta de nuevo.",
  CHECKOUT_SESSION_NOT_ALLOWED:
    "No pudimos abrir tu sesión desde aquí. Entra con tu código de acceso.",
  PLAYBACK_FAILED: "No pudimos reproducir el video. Intenta de nuevo.",
  PLAYBACK_UNSUPPORTED:
    "Este navegador no reproduce el video. Actualízalo o abre Nexora Fit en Chrome o Safari.",
  PAYMENT_PROVIDER_UNAVAILABLE: "Wompi no está disponible. Intenta de nuevo en un momento.",
  INVALID_CUSTOM_PLAN: "Revisa los datos del plan personalizado.",
  PAYMENT_LINK_NOT_RENEWABLE: "No se puede generar otro link para este plan.",
  PAYMENT_WIDGET_UNAVAILABLE: "No pudimos abrir el pago. Revisa tu conexión e intenta de nuevo.",
  INVALID_CUSTOMER_DATA: "Revisa los datos del alumno.",
  EMAIL_TAKEN: "Ya hay un alumno con ese correo.",
  EMAIL_NOT_SENT: "El correo no salió. Intenta de nuevo en un momento.",
  INVALID_ENTITLEMENT: "Revisa los datos del acceso.",
  ENTITLEMENT_REVOKED: "Ese acceso ya estaba revocado. Abajo se ve como está ahora.",
  NOT_FOUND: "Ya no existe. La página se actualizó con lo que hay ahora.",
};

const DEFAULT_MESSAGE = "Algo salió mal. Intenta de nuevo.";

/** `UNKNOWN_VIDEO_IDS` lleva la lista de IDs en `details.video_ids` (contrato §10.3). */
function unknownVideoIdsMessage(error: AppError): string {
  const ids = unknownVideoIds(error);
  if (ids.length === 0) return "Uno o más videos no existen en la biblioteca.";
  return `Estos videos no existen en la biblioteca: ${ids.join(", ")}.`;
}

/**
 * `UNAUTHENTICATED` no se muestra: quien la atrapa redirige a `/acceder` en vez de pintar un
 * mensaje (guía front §5.4, el handler global de 401 en `core/providers.tsx`).
 */
export function errorMessage(error: unknown): string {
  if (!(error instanceof AppError)) return DEFAULT_MESSAGE;
  if (error.code === "UNKNOWN_VIDEO_IDS") return unknownVideoIdsMessage(error);
  return MESSAGES[error.code] ?? DEFAULT_MESSAGE;
}
