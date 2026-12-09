// Lo que comparten todas las formas de abrir la sesión del alumno (código, enlace del correo y
// «Entrar a mi plan»): a dónde se va y qué datos de la caché se descartan, porque pueden ser de
// otra sesión en este navegador.

/** Inicio del área del alumno (planeación front §2.2). */
export const STUDENT_HOME_PATH = "/mis-planes";

/**
 * Consultas del alumno que se sacan de la caché al abrir una sesión (planeación front §6). Se
 * quitan y no solo se invalidan: quien abre la sesión no las tiene montadas, e invalidarlas
 * dejaría que /mis-planes mostrara los datos viejos mientras pide los nuevos. Una consulta nueva
 * del área del alumno se agrega aquí.
 */
export const STUDENT_QUERY_KEYS: readonly (readonly string[])[] = [
  ["overview"],
  ["me"],
  // La firma de cada video trae la marca de agua (el correo) de quien la pidió.
  ["playback"],
  ["plan"],
  ["level"],
  ["techniques"],
  // Datos de salud (lesiones, edad): no deben quedar en la caché de otra sesión.
  ["questionnaire"],
  // Trae el enlace a Sam con el ID público del alumno.
  ["direct-access"],
  // La cotización del checkout: su crédito y `hasSession` dependen de la sesión.
  ["quote"],
];

/** `GET /me/overview` (/mis-planes). La invalidan el progreso y el cuestionario. */
export const OVERVIEW_QUERY_KEY = STUDENT_QUERY_KEYS[0]!;

/** `GET /videos/{id}/playback`: la clave de cada video es `[...PLAYBACK_QUERY_KEY, id]`. */
export const PLAYBACK_QUERY_KEY = STUDENT_QUERY_KEYS[2]!;

/** `GET /me/plans/{slug}`: la clave de cada plan es `[...PLAN_QUERY_KEY, slug]`. */
export const PLAN_QUERY_KEY = STUDENT_QUERY_KEYS[3]!;

/**
 * `GET /me/plans/{slug}/levels/{level}`: `[...LEVEL_QUERY_KEY, slug, level]`. Trae el progreso de
 * cada día: marcar o desmarcar un día la actualiza.
 */
export const LEVEL_QUERY_KEY = STUDENT_QUERY_KEYS[4]!;

/** `GET /me/plans/{slug}/techniques`: `[...TECHNIQUES_QUERY_KEY, slug]`, 10 min en caché. */
export const TECHNIQUES_QUERY_KEY = STUDENT_QUERY_KEYS[5]!;

/** `GET /me/questionnaire`: 1 min en caché; enviarlo la reemplaza con lo guardado. */
export const QUESTIONNAIRE_QUERY_KEY = STUDENT_QUERY_KEYS[6]!;

/** `GET /me/direct-access` (enlace de WhatsApp a Sam): 1 min; enviar el cuestionario la renueva. */
export const DIRECT_ACCESS_QUERY_KEY = STUDENT_QUERY_KEYS[7]!;
