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
];

/** `GET /me/overview` (/mis-planes). La invalidan el progreso y el cuestionario. */
export const OVERVIEW_QUERY_KEY = STUDENT_QUERY_KEYS[0]!;

/** `GET /videos/{id}/playback`: la clave de cada video es `[...PLAYBACK_QUERY_KEY, id]`. */
export const PLAYBACK_QUERY_KEY = STUDENT_QUERY_KEYS[2]!;
