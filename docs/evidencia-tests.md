# Evidencia de ejecución de los tests — Backend

**Fecha de ejecución:** 01/12/2026
**Entorno:** Windows 11, Node.js 24.15.0, pnpm 10.10.0, MySQL local

## Resumen

| Tipo | Comando | Tests | Resultado |
|---|---|---|---|
| Unitarios | `pnpm test` | 34 | ✅ 34 pasan, 0 fallan |
| Integración | `pnpm run build` + `pnpm run test:integration` | 1 | ✅ 1 pasa, 0 fallan |

## Qué prueba cada test

### Unitarios

No necesitan base de datos: prueban funciones de validación, autorización y manejo de errores de
forma aislada.

| Archivo | Test | Qué verifica |
|---|---|---|
| `corsConfig.test.ts` | getAllowedOrigins - usa localhost:5173 por defecto fuera de producción | Sin `CORS_ORIGIN`, en desarrollo se permite el frontend local. |
| `corsConfig.test.ts` | getAllowedOrigins - en producción sin CORS_ORIGIN devuelve lista vacía | En producción no se abre CORS si no se configuró el origen. |
| `corsConfig.test.ts` | getAllowedOrigins - parsea múltiples orígenes separados por coma | `CORS_ORIGIN` acepta varios orígenes. |
| `descuento.test.ts` | calcularDescuentosDesbloqueados - cliente nuevo (0 atenciones) no desbloquea ningún descuento | Un cliente sin atenciones no obtiene descuentos. |
| `descuento.test.ts` | calcularDescuentosDesbloqueados - desbloquea solo múltiplos exactos >= cantAtencionNecesaria | El descuento se desbloquea al alcanzar la cantidad de atenciones requerida y sus múltiplos. |
| `descuento.test.ts` | calcularDescuentosDesbloqueados - ignora descuentos con cantAtencionNecesaria < 1 | Un descuento mal configurado no se aplica. |
| `descuento.test.ts` | validarCantAtencionNecesaria - rechaza valores menores a 1, decimales o no numéricos | El alta de descuentos rechaza cantidades inválidas. |
| `descuento.test.ts` | validarCantAtencionNecesaria - acepta enteros >= 1 | Cantidades válidas pasan la validación. |
| `disponibilidad.test.ts` | obtenerBloquesEnRango - devuelve los bloques exactos dentro del rango | Una reserva ocupa exactamente los bloques de su horario. |
| `disponibilidad.test.ts` | obtenerBloquesEnRango - devuelve [] si el rango está invertido o fuera de grilla | Horarios inválidos no generan bloques. |
| `disponibilidad.test.ts` | validarBloquesDisponibles - devuelve 400 si no hay bloques esperados | Un horario que no corresponde a la agenda da 400. |
| `disponibilidad.test.ts` | validarBloquesDisponibles - devuelve 409 si falta algún bloque o alguno no está libre | No se puede reservar un horario ya ocupado o bloqueado. |
| `disponibilidad.test.ts` | validarBloquesDisponibles - acepta cuando todos los bloques esperados están libres | Un horario libre se puede reservar. |
| `errorHandler.test.ts` | mapErrorToHttpResponse - mapea NotFoundError a 404 sin filtrar mensaje interno | Un recurso inexistente responde 404. |
| `errorHandler.test.ts` | mapErrorToHttpResponse - mapea UniqueConstraintViolationException y ER_DUP_ENTRY a 409 controlado | Un dato duplicado responde 409 sin exponer detalles de la base. |
| `errorHandler.test.ts` | mapErrorToHttpResponse - errores 4xx controlados conservan su status y mensaje | Los errores previstos llegan al cliente con su mensaje. |
| `errorHandler.test.ts` | mapErrorToHttpResponse - errores desconocidos devuelven 500 genérico sin exponer error.message | Los errores internos no filtran información al cliente. |
| `ownership.test.ts` | resolverIdPersonaObjetivo - devuelve 401 si no hay usuario autenticado | Sin sesión no se accede a datos de personas. |
| `ownership.test.ts` | resolverIdPersonaObjetivo - cliente ignora el parámetro y usa su propio id | Un cliente solo puede consultar sus propios datos. |
| `ownership.test.ts` | resolverIdPersonaObjetivo - peluquero usa el parámetro válido | Un peluquero puede consultar a cualquier persona. |
| `ownership.test.ts` | resolverIdPersonaObjetivo - peluquero con id inválido devuelve 400 | Un id inválido da 400. |
| `ownership.test.ts` | resolverIdPersonaObjetivo - otro rol devuelve 403 | Un rol desconocido no tiene acceso. |
| `ownership.test.ts` | puedeAccederAtencion - peluquero accede a cualquier atención | Un peluquero puede ver cualquier atención. |
| `ownership.test.ts` | puedeAccederAtencion - cliente solo accede a su propia atención | Un cliente no puede ver atenciones de otros. |
| `sanatizeMarca.test.ts` | sanitizeMarcaInput debería crear sanitizedInput correctamente | El middleware arma `sanitizedInput` solo con los campos permitidos de una marca. |
| `turnosHoy.test.ts` | debería devolver 401 si no hay usuario logueado | Consultar los turnos del día sin usuario devuelve 401. |
| `turnosHoy.test.ts` | debería devolver 401 si user existe pero no tiene id | Un usuario sin id válido devuelve 401. |
| `turnosHoy.test.ts` | debería ser válido si el usuario tiene id | Un usuario con id pasa la validación. |
| `validarProdUt.test.ts` | debería devolver error si no viene idAtSer | Registrar productos utilizados sin `idAtSer` da error. |
| `validarProdUt.test.ts` | debería devolver error si idAtSer no es válido | Un `idAtSer` no numérico o ≤ 0 da error. |
| `validarProdUt.test.ts` | debería devolver error si prodMars no es un array | La lista de productos con formato incorrecto da error. |
| `validarProdUt.test.ts` | debería devolver null si los datos son válidos | Datos correctos pasan la validación. |
| `validarServicio.test.ts` | debería devolver error si el servicio ya existe | Crear un servicio con un nombre existente devuelve 409. |
| `validarServicio.test.ts` | debería ser válido si no existe el servicio | Un nombre nuevo pasa la validación. |

### Integración

Levanta la aplicación real (Express + MikroORM) contra la base de datos configurada en `.env` y
hace pedidos HTTP con `supertest`.

| Archivo | Test | Qué verifica |
|---|---|---|
| `marca.integration.test.ts` | GET /api/marca debería devolver 200 | El endpoint de listado de marcas responde correctamente pasando por todas las capas: ruta, controller, ORM y base de datos. |

## Salida de la ejecución

### Tests unitarios

```
$ pnpm test

> dswbackend@1.0.0 test
> tsx --test src/tests/validarProdUt.test.ts src/tests/turnosHoy.test.ts src/tests/validarServicio.test.ts src/tests/sanatizeMarca.test.ts src/tests/descuento.test.ts src/tests/ownership.test.ts src/tests/disponibilidad.test.ts src/tests/errorHandler.test.ts src/tests/corsConfig.test.ts

✔ getAllowedOrigins - usa localhost:5173 por defecto fuera de producción (9.5675ms)
✔ getAllowedOrigins - en producción sin CORS_ORIGIN devuelve lista vacía (0.4774ms)
✔ getAllowedOrigins - parsea múltiples orígenes separados por coma (0.4178ms)
✔ calcularDescuentosDesbloqueados - cliente nuevo (0 atenciones) no desbloquea ningún descuento (8.1073ms)
✔ calcularDescuentosDesbloqueados - desbloquea solo múltiplos exactos >= cantAtencionNecesaria (0.744ms)
✔ calcularDescuentosDesbloqueados - ignora descuentos con cantAtencionNecesaria < 1 (0.2665ms)
✔ validarCantAtencionNecesaria - rechaza valores menores a 1, decimales o no numéricos (0.4236ms)
✔ validarCantAtencionNecesaria - acepta enteros >= 1 (0.3834ms)
✔ obtenerBloquesEnRango - devuelve los bloques exactos dentro del rango (3.1908ms)
✔ obtenerBloquesEnRango - devuelve [] si el rango está invertido o fuera de grilla (0.5422ms)
✔ validarBloquesDisponibles - devuelve 400 si no hay bloques esperados (0.4509ms)
✔ validarBloquesDisponibles - devuelve 409 si falta algún bloque o alguno no está libre (0.3523ms)
✔ validarBloquesDisponibles - acepta cuando todos los bloques esperados están libres (0.3351ms)
✔ mapErrorToHttpResponse - mapea NotFoundError a 404 sin filtrar mensaje interno (3.0871ms)
✔ mapErrorToHttpResponse - mapea UniqueConstraintViolationException y ER_DUP_ENTRY a 409 controlado (0.5158ms)
✔ mapErrorToHttpResponse - errores 4xx controlados conservan su status y mensaje (0.3713ms)
✔ mapErrorToHttpResponse - errores desconocidos devuelven 500 genérico sin exponer error.message (0.3727ms)
✔ resolverIdPersonaObjetivo - devuelve 401 si no hay usuario autenticado (3.6321ms)
✔ resolverIdPersonaObjetivo - cliente ignora el parámetro y usa su propio id (0.5008ms)
✔ resolverIdPersonaObjetivo - peluquero usa el parámetro válido (0.3418ms)
✔ resolverIdPersonaObjetivo - peluquero con id inválido devuelve 400 (0.3794ms)
✔ resolverIdPersonaObjetivo - otro rol devuelve 403 (0.2692ms)
✔ puedeAccederAtencion - peluquero accede a cualquier atención (0.3275ms)
✔ puedeAccederAtencion - cliente solo accede a su propia atención (0.2546ms)
✔ sanitizeMarcaInput debería crear sanitizedInput correctamente (4.3091ms)
✔ turnosHoy - debería devolver 401 si no hay usuario logueado (2.5699ms)
✔ turnosHoy - debería devolver 401 si user existe pero no tiene id (0.5161ms)
✔ turnosHoy - debería ser válido si el usuario tiene id (0.3844ms)
✔ debería devolver error si no viene idAtSer (1.4821ms)
✔ debería devolver error si idAtSer no es válido (0.4584ms)
✔ debería devolver error si prodMars no es un array (0.3189ms)
✔ debería devolver null si los datos son válidos (0.2389ms)
✔ validarNombreDuplicado - debería devolver error si el servicio ya existe (0.6121ms)
✔ validarNombreDuplicado - debería ser válido si no existe el servicio (0.1291ms)
ℹ tests 34
ℹ suites 0
ℹ pass 34
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 977.6301
```

### Test de integración

```
$ pnpm run build

> dswbackend@1.0.0 build
> tsc -p ./tsconfig.json

$ pnpm run test:integration

> dswbackend@1.0.0 test:integration
> node --test dist/tests/marca.integration.test.js

✔ GET /api/marca debería devolver 200 (99.0437ms)
ℹ tests 1
ℹ suites 0
ℹ pass 1
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3198.4792
```

La salida del test de integración se muestra sin las líneas de log de las consultas SQL que imprime
MikroORM.
