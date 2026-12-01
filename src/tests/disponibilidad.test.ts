import test from "node:test";
import assert from "node:assert";
import {
  obtenerBloquesEnRango,
  validarBloquesDisponibles,
} from "../atencion/validarDisponibilidad.js";

const grilla = [
  { hora_inicio: "09:00", hora_fin: "09:45" },
  { hora_inicio: "09:45", hora_fin: "10:30" },
  { hora_inicio: "10:30", hora_fin: "11:15" },
];

test("obtenerBloquesEnRango - devuelve los bloques exactos dentro del rango", () => {
  const res = obtenerBloquesEnRango(grilla, "09:00", "10:30");
  assert.deepStrictEqual(res, [
    { hora_inicio: "09:00", hora_fin: "09:45" },
    { hora_inicio: "09:45", hora_fin: "10:30" },
  ]);
});

test("obtenerBloquesEnRango - devuelve [] si el rango está invertido o fuera de grilla", () => {
  assert.deepStrictEqual(obtenerBloquesEnRango(grilla, "10:30", "09:00"), []);
  assert.deepStrictEqual(obtenerBloquesEnRango(grilla, "20:00", "20:45"), []);
});

test("validarBloquesDisponibles - devuelve 400 si no hay bloques esperados", () => {
  const res = validarBloquesDisponibles([], []);
  assert.strictEqual(res.valido, false);
  if (!res.valido) {
    assert.strictEqual(res.status, 400);
  }
});

test("validarBloquesDisponibles - devuelve 409 si falta algún bloque o alguno no está libre", () => {
  const esperados = grilla.slice(0, 2);

  const faltante = validarBloquesDisponibles(esperados, [
    { horaInicio: "09:00", horaFin: "09:45", estado: "libre" },
  ]);
  assert.strictEqual(faltante.valido, false);
  if (!faltante.valido) {
    assert.strictEqual(faltante.status, 409);
  }

  const ocupado = validarBloquesDisponibles(esperados, [
    { horaInicio: "09:00", horaFin: "09:45", estado: "libre" },
    { horaInicio: "09:45", horaFin: "10:30", estado: "ocupado" },
  ]);
  assert.strictEqual(ocupado.valido, false);
  if (!ocupado.valido) {
    assert.strictEqual(ocupado.status, 409);
  }
});

test("validarBloquesDisponibles - acepta cuando todos los bloques esperados están libres", () => {
  const esperados = grilla.slice(0, 2);
  const res = validarBloquesDisponibles(esperados, [
    { horaInicio: "09:00", horaFin: "09:45", estado: "libre" },
    { horaInicio: "09:45", horaFin: "10:30", estado: "libre" },
  ]);
  assert.deepStrictEqual(res, { valido: true });
});
