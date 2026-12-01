export interface DescuentoRegla {
  cantAtencionNecesaria: number;
  porcentaje: number;
}

/**
 * Devuelve los porcentajes de descuento desbloqueados para un cliente según
 * su total de atenciones finalizadas. Exige al menos una atención y un
 * múltiplo exacto de `cantAtencionNecesaria` (>= 1).
 */
export function calcularDescuentosDesbloqueados(
  totalAtenciones: number,
  descuentos: DescuentoRegla[]
): number[] {
  if (totalAtenciones <= 0) {
    return [];
  }

  const desbloqueados: number[] = [];
  for (const d of descuentos) {
    if (
      d.cantAtencionNecesaria >= 1 &&
      totalAtenciones >= d.cantAtencionNecesaria &&
      totalAtenciones % d.cantAtencionNecesaria === 0
    ) {
      desbloqueados.push(d.porcentaje);
    }
  }
  return desbloqueados;
}

/**
 * Valida que `cantAtencionNecesaria` sea un entero mayor o igual a 1.
 */
export function validarCantAtencionNecesaria(
  valor: unknown
): { valido: true; valor: number } | { valido: false; message: string } {
  if (
    valor === undefined ||
    valor === null ||
    valor === '' ||
    typeof valor === 'boolean'
  ) {
    return {
      valido: false,
      message: 'cantAtencionNecesaria debe ser un número entero mayor o igual a 1',
    };
  }

  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < 1) {
    return {
      valido: false,
      message: 'cantAtencionNecesaria debe ser un número entero mayor o igual a 1',
    };
  }

  return { valido: true, valor: numero };
}
