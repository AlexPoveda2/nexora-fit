// API pública de admin/direct-access. /admin/acceso-directo (keys: StudentAccessView) lista a
// quién pagó con useDirectAccessBuyers; el detalle del alumno muestra el cuestionario con
// QuestionnaireDetails.
export { accessText, type DirectAccessBuyer } from "./domain/direct-access";
export { QuestionnaireDetails } from "./ui/questionnaire-details";
export { useDirectAccessBuyers } from "./ui/use-direct-access-list";
