/**
 * Obtiene la lista de orígenes permitidos para CORS a partir de `CORS_ORIGIN`
 * (separados por coma). Usa `http://localhost:5173` por defecto solo fuera de producción.
 */
export function getAllowedOrigins(
  corsOriginEnv?: string,
  nodeEnv?: string
): string[] {
  if (corsOriginEnv && corsOriginEnv.trim().length > 0) {
    return corsOriginEnv
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0);
  }

  if (nodeEnv === "production") {
    return [];
  }

  return ["http://localhost:5173"];
}
