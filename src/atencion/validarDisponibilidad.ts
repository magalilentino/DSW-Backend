export interface BloqueHorario {
  hora_inicio: string;
  hora_fin: string;
}

export interface BloqueEstado {
  horaInicio: string;
  horaFin: string;
  estado: "libre" | "ocupado" | "bloqueado";
}

/**
 * Filtra los bloques de la grilla diaria que caen dentro del rango [horaInicio, horaFin].
 */
export function obtenerBloquesEnRango(
  bloquesDia: BloqueHorario[],
  horaInicioStr: string,
  horaFinStr: string
): BloqueHorario[] {
  if (!horaInicioStr || !horaFinStr || horaInicioStr >= horaFinStr) {
    return [];
  }
  return bloquesDia.filter(
    (b) => b.hora_inicio >= horaInicioStr && b.hora_fin <= horaFinStr
  );
}

/**
 * Verifica que todos los bloques esperados existan y se encuentren en estado "libre".
 */
export function validarBloquesDisponibles(
  bloquesEsperados: BloqueHorario[],
  bloquesEncontrados: BloqueEstado[]
):
  | { valido: true }
  | { valido: false; status: number; message: string } {
  if (bloquesEsperados.length === 0) {
    return {
      valido: false,
      status: 400,
      message: "El horario solicitado no corresponde a bloques válidos.",
    };
  }

  if (bloquesEncontrados.length !== bloquesEsperados.length) {
    return {
      valido: false,
      status: 409,
      message: "El horario seleccionado no está disponible.",
    };
  }

  const hayNoLibre = bloquesEncontrados.some((b) => b.estado !== "libre");
  if (hayNoLibre) {
    return {
      valido: false,
      status: 409,
      message: "Uno o más bloques del horario seleccionado ya están ocupados o bloqueados.",
    };
  }

  return { valido: true };
}
