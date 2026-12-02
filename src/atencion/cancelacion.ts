import { EntityManager } from "@mikro-orm/core";
import { Atencion } from "./atencion.entity.js";
import { Bloque } from "../bloque/bloque.entity.js";

/**
 * Marca la atención como cancelada y libera los bloques de agenda que ocupaba,
 * para que esos horarios vuelvan a estar disponibles para reservar.
 *
 * No hace flush: el llamador decide cuándo persistir, así puede combinar esta
 * operación con otras en una misma transacción.
 */
export async function cancelarAtencionYLiberarBloques(
  em: EntityManager,
  atencion: Atencion
): Promise<void> {
  atencion.estado = "cancelado";

  const bloques = await em.find(Bloque, { atencion });
  for (const bloque of bloques) {
    bloque.estado = "libre";
    bloque.atencion = undefined;
  }
}
