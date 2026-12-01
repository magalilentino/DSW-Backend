export interface AuthUser {
  id: number;
  type: string;
  nombre: string;
}

/**
 * Resuelve el id de persona objetivo según el usuario autenticado:
 * - Si `user.type === 'cliente'`, ignora el parámetro y usa siempre `user.id`.
 * - Si `user.type === 'peluquero'`, valida y usa `paramId`.
 */
export function resolverIdPersonaObjetivo(
  user: AuthUser | undefined,
  paramId: unknown
):
  | { ok: true; idPersona: number }
  | { ok: false; status: number; message: string } {
  if (!user?.id) {
    return { ok: false, status: 401, message: "No autenticado" };
  }

  if (user.type === "cliente") {
    return { ok: true, idPersona: user.id };
  }

  if (user.type === "peluquero") {
    const idPersona = Number(paramId);
    if (!Number.isInteger(idPersona) || idPersona <= 0) {
      return { ok: false, status: 400, message: "ID de persona inválido" };
    }
    return { ok: true, idPersona };
  }

  return { ok: false, status: 403, message: "Acceso denegado" };
}

/**
 * Verifica si el usuario autenticado puede acceder a una atención cuyo dueño es `clienteIdAtencion`.
 * - `peluquero`: siempre autorizado.
 * - `cliente`: autorizado solo si `user.id === clienteIdAtencion`.
 */
export function puedeAccederAtencion(
  user: AuthUser | undefined,
  clienteIdAtencion: number | undefined
): { ok: true } | { ok: false; status: number; message: string } {
  if (!user?.id) {
    return { ok: false, status: 401, message: "No autenticado" };
  }

  if (user.type === "peluquero") {
    return { ok: true };
  }

  if (user.type === "cliente") {
    if (clienteIdAtencion === user.id) {
      return { ok: true };
    }
    return { ok: false, status: 403, message: "Acceso denegado" };
  }

  return { ok: false, status: 403, message: "Acceso denegado" };
}
