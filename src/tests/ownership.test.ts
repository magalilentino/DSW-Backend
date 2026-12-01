import test from "node:test";
import assert from "node:assert";
import {
  puedeAccederAtencion,
  resolverIdPersonaObjetivo,
} from "../persona/ownership.js";

test("resolverIdPersonaObjetivo - devuelve 401 si no hay usuario autenticado", () => {
  const res = resolverIdPersonaObjetivo(undefined, "5");
  assert.deepStrictEqual(res, {
    ok: false,
    status: 401,
    message: "No autenticado",
  });
});

test("resolverIdPersonaObjetivo - cliente ignora el parámetro y usa su propio id", () => {
  const res = resolverIdPersonaObjetivo(
    { id: 7, type: "cliente", nombre: "Ana" },
    "99"
  );
  assert.deepStrictEqual(res, { ok: true, idPersona: 7 });
});

test("resolverIdPersonaObjetivo - peluquero usa el parámetro válido", () => {
  const res = resolverIdPersonaObjetivo(
    { id: 2, type: "peluquero", nombre: "Juan" },
    "15"
  );
  assert.deepStrictEqual(res, { ok: true, idPersona: 15 });
});

test("resolverIdPersonaObjetivo - peluquero con id inválido devuelve 400", () => {
  for (const invalido of ["abc", "0", "-3", undefined]) {
    const res = resolverIdPersonaObjetivo(
      { id: 2, type: "peluquero", nombre: "Juan" },
      invalido
    );
    assert.deepStrictEqual(res, {
      ok: false,
      status: 400,
      message: "ID de persona inválido",
    });
  }
});

test("resolverIdPersonaObjetivo - otro rol devuelve 403", () => {
  const res = resolverIdPersonaObjetivo(
    { id: 3, type: "otro", nombre: "X" },
    "5"
  );
  assert.deepStrictEqual(res, {
    ok: false,
    status: 403,
    message: "Acceso denegado",
  });
});

test("puedeAccederAtencion - peluquero accede a cualquier atención", () => {
  assert.deepStrictEqual(
    puedeAccederAtencion({ id: 2, type: "peluquero", nombre: "Juan" }, 99),
    { ok: true }
  );
});

test("puedeAccederAtencion - cliente solo accede a su propia atención", () => {
  assert.deepStrictEqual(
    puedeAccederAtencion({ id: 7, type: "cliente", nombre: "Ana" }, 7),
    { ok: true }
  );
  assert.deepStrictEqual(
    puedeAccederAtencion({ id: 7, type: "cliente", nombre: "Ana" }, 8),
    { ok: false, status: 403, message: "Acceso denegado" }
  );
});
