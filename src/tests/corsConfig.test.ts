import test from "node:test";
import assert from "node:assert";
import { getAllowedOrigins } from "../shared/corsConfig.js";

test("getAllowedOrigins - usa localhost:5173 por defecto fuera de producción", () => {
  assert.deepStrictEqual(getAllowedOrigins(undefined, "development"), [
    "http://localhost:5173",
  ]);
  assert.deepStrictEqual(getAllowedOrigins("", undefined), [
    "http://localhost:5173",
  ]);
});

test("getAllowedOrigins - en producción sin CORS_ORIGIN devuelve lista vacía", () => {
  assert.deepStrictEqual(getAllowedOrigins(undefined, "production"), []);
});

test("getAllowedOrigins - parsea múltiples orígenes separados por coma", () => {
  assert.deepStrictEqual(
    getAllowedOrigins("https://app.ejemplo.com, https://admin.ejemplo.com ", "production"),
    ["https://app.ejemplo.com", "https://admin.ejemplo.com"]
  );
});
