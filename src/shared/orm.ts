import { MikroORM } from '@mikro-orm/core'
import { MySqlDriver } from '@mikro-orm/mysql'
import { SqlHighlighter } from '@mikro-orm/sql-highlighter'

const esProduccion = process.env.NODE_ENV === 'production'

/**
 * SSL para bases en la nube (por ejemplo Aiven), que exigen conexión cifrada.
 * - DB_SSL=true activa SSL.
 * - DB_SSL_CA es el contenido del certificado CA (.pem) que da el proveedor; con él se
 *   verifica que el servidor sea el correcto. Si se pega en una sola línea con "\n",
 *   se convierten a saltos de línea reales.
 * En local (sin DB_SSL) la conexión sigue igual que antes.
 */
function getSslOptions() {
  if (process.env.DB_SSL !== 'true') return undefined

  const ca = process.env.DB_SSL_CA?.replace(/\\n/g, '\n')
  if (ca) return { ca, rejectUnauthorized: true }

  console.warn('DB_SSL=true sin DB_SSL_CA: la conexión se cifra pero no se verifica el certificado del servidor.')
  return { rejectUnauthorized: false }
}

const ssl = getSslOptions()
const dbName = process.env.DB_NAME || 'peluqueria'

// encodeURIComponent evita que caracteres especiales de la contraseña (@, :, /) rompan la URL.
const user = encodeURIComponent(process.env.DB_USER ?? '')
const pass = encodeURIComponent(process.env.DB_PASS ?? '')

export const orm = await MikroORM.init({
  entities: ['dist/**/*.entity.js'],
  entitiesTs: ['src/**/*.entity.ts'],
  dbName,
  driver: MySqlDriver,
  clientUrl: `mysql://${user}:${pass}@${process.env.DB_HOST}:${process.env.DB_PORT}/${dbName}`,
  highlighter: new SqlHighlighter(),
  // En producción no se loguea cada consulta SQL.
  debug: !esProduccion,
  ...(ssl ? { driverOptions: { connection: { ssl } } } : {}),
  schemaGenerator: {
    disableForeignKeys: true,
    createForeignKeyConstraints: true,
    ignoreSchema: [],
  },
})

export const syncSchema = async () => {
  const generator = orm.getSchemaGenerator()
  await generator.updateSchema()
}
