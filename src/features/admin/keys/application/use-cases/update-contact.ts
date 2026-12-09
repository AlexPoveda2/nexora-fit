import type { KeySummary } from "../../domain/key";
import { contactChanges, hasChanges, type ContactForm } from "../../domain/key-actions";
import type { KeysRepository } from "../ports";

/**
 * Editar el contacto: valida y manda solo lo que cambió. Sin cambios no llama a la API y devuelve
 * `null`. Falla con `InvalidContactError` (marcar el campo) o con lo que diga la API.
 */
export async function updateContact(
  keys: KeysRepository,
  current: KeySummary,
  form: ContactForm,
): Promise<KeySummary | null> {
  const changes = contactChanges(current, form);
  if (!hasChanges(changes)) return null;
  return keys.updateContact(current.id, changes);
}
