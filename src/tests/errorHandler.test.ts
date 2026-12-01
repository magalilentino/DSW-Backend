import test from "node:test";
import assert from "node:assert";
import { mapErrorToHttpResponse } from "../shared/errorHandler.js";

test("mapErrorToHttpResponse - mapea NotFoundError a 404 sin filtrar mensaje interno", () => {
  const err = Object.assign(new Error("Persona not found ({ idPersona: 99 })"), {
    name: "NotFoundError",
  });
  assert.deepStrictEqual(mapErrorToHttpResponse(err), {
    status: 404,
    message: "Recurso no encontrado",
  });
});

test("mapErrorToHttpResponse - mapea UniqueConstraintViolationException y ER_DUP_ENTRY a 409 controlado", () => {
  const errOrm = Object.assign(new Error("Duplicate entry 'a@b.com' for key 'persona_email_unique'"), {
    name: "UniqueConstraintViolationException",
  });
  assert.deepStrictEqual(mapErrorToHttpResponse(errOrm), {
    status: 409,
    message: "Ya existe un registro con los datos ingresados",
  });

  const errSql = Object.assign(new Error("Duplicate entry '123'"), {
    code: "ER_DUP_ENTRY",
  });
  assert.deepStrictEqual(mapErrorToHttpResponse(errSql), {
    status: 409,
    message: "Ya existe un registro con los datos ingresados",
  });
});

test("mapErrorToHttpResponse - errores 4xx controlados conservan su status y mensaje", () => {
  const err = Object.assign(new Error("El horario seleccionado no está disponible."), {
    status: 409,
  });
  assert.deepStrictEqual(mapErrorToHttpResponse(err), {
    status: 409,
    message: "El horario seleccionado no está disponible.",
  });
});

test("mapErrorToHttpResponse - errores desconocidos devuelven 500 genérico sin exponer error.message", () => {
  const err = new Error("SELECT * FROM persona WHERE dni = '123' failed");
  assert.deepStrictEqual(mapErrorToHttpResponse(err), {
    status: 500,
    message: "Error interno del servidor",
  });
});
