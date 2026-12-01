import { NextFunction, Request, Response } from "express";

/**
 * Mapea errores conocidos de MikroORM / MySQL / HTTP a una respuesta segura
 * sin exponer detalles internos ni esquemas de base de datos.
 */
export function mapErrorToHttpResponse(err: unknown): {
  status: number;
  message: string;
} {
  const e = err as {
    name?: string;
    code?: string;
    errno?: number;
    status?: number;
    message?: string;
  } | null;

  if (
    e &&
    typeof e.status === "number" &&
    e.status >= 400 &&
    e.status < 500 &&
    typeof e.message === "string"
  ) {
    return { status: e.status, message: e.message };
  }

  if (e?.name === "NotFoundError") {
    return { status: 404, message: "Recurso no encontrado" };
  }

  if (
    e?.name === "UniqueConstraintViolationException" ||
    e?.code === "ER_DUP_ENTRY" ||
    e?.errno === 1062
  ) {
    return {
      status: 409,
      message: "Ya existe un registro con los datos ingresados",
    };
  }

  return { status: 500, message: "Error interno del servidor" };
}

/**
 * Helper para bloques catch de controladores: loguea en servidor y responde
 * con un mensaje seguro y el status HTTP correspondiente.
 */
export function handleControllerError(res: Response, err: unknown) {
  console.error(err);
  const { status, message } = mapErrorToHttpResponse(err);
  return res.status(status).json({ message });
}

/**
 * Middleware central de errores de Express.
 */
export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  return handleControllerError(res, err);
}
