import test from "node:test";
import assert from "node:assert";
import {
  calcularDescuentosDesbloqueados,
  validarCantAtencionNecesaria,
} from "../descuento/validarDescuento.js";

test("calcularDescuentosDesbloqueados - cliente nuevo (0 atenciones) no desbloquea ningún descuento", () => {
  const descuentos = [
    { cantAtencionNecesaria: 1, porcentaje: 10 },
    { cantAtencionNecesaria: 3, porcentaje: 20 },
    { cantAtencionNecesaria: 5, porcentaje: 30 },
  ];

  assert.deepStrictEqual(calcularDescuentosDesbloqueados(0, descuentos), []);
});

test("calcularDescuentosDesbloqueados - desbloquea solo múltiplos exactos >= cantAtencionNecesaria", () => {
  const descuentos = [
    { cantAtencionNecesaria: 2, porcentaje: 10 },
    { cantAtencionNecesaria: 3, porcentaje: 20 },
    { cantAtencionNecesaria: 6, porcentaje: 35 },
  ];

  assert.deepStrictEqual(calcularDescuentosDesbloqueados(1, descuentos), []);
  assert.deepStrictEqual(calcularDescuentosDesbloqueados(2, descuentos), [10]);
  assert.deepStrictEqual(calcularDescuentosDesbloqueados(3, descuentos), [20]);
  assert.deepStrictEqual(calcularDescuentosDesbloqueados(6, descuentos), [10, 20, 35]);
});

test("calcularDescuentosDesbloqueados - ignora descuentos con cantAtencionNecesaria < 1", () => {
  const descuentos = [
    { cantAtencionNecesaria: 0, porcentaje: 50 },
    { cantAtencionNecesaria: -2, porcentaje: 25 },
  ];

  assert.deepStrictEqual(calcularDescuentosDesbloqueados(4, descuentos), []);
});

test("validarCantAtencionNecesaria - rechaza valores menores a 1, decimales o no numéricos", () => {
  for (const invalido of [0, -1, 1.5, undefined, null, "", "abc", true]) {
    const res = validarCantAtencionNecesaria(invalido);
    assert.strictEqual(res.valido, false);
  }
});

test("validarCantAtencionNecesaria - acepta enteros >= 1", () => {
  assert.deepStrictEqual(validarCantAtencionNecesaria(1), { valido: true, valor: 1 });
  assert.deepStrictEqual(validarCantAtencionNecesaria("3"), { valido: true, valor: 3 });
});
