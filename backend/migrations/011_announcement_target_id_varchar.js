/**
 * 011 — Segmentación de comunicados por audiencia.
 *
 * `school.announcement_targets.target_id` era INTEGER, lo que impedía dirigir
 * un comunicado a un rol (p. ej. 'teacher') porque los roles no tienen tabla
 * de catálogo: viven en el enum `school.user_role`.
 *
 * Se ensancha a VARCHAR(64) para admitir indistintamente:
 *   - role          -> 'teacher', 'coordinator', ...
 *   - class / grade -> id numérico
 *   - specific_user -> id numérico
 */
/**
 * Lee el tipo real de la columna consultando information_schema.
 * (Knex `columnInfo` no devuelve `dataType` cuando la tabla está en otro
 * esquema distinto al `searchPath`.)
 */
async function targetIdDataType(knex) {
  const result = await knex.raw(
    `SELECT data_type
       FROM information_schema.columns
      WHERE table_schema = 'school'
        AND table_name = 'announcement_targets'
        AND column_name = 'target_id'`
  )
  return result.rows && result.rows[0] ? result.rows[0].data_type : null
}

exports.up = async function (knex) {
  if (!(await knex.schema.withSchema('school').hasTable('announcement_targets'))) {
    return
  }

  const hasColumn = await knex.schema.withSchema('school').hasColumn('announcement_targets', 'target_id')
  if (!hasColumn) return

  const dataType = await targetIdDataType(knex)
  if (dataType === 'integer') {
    await knex.raw('ALTER TABLE school.announcement_targets ALTER COLUMN target_id TYPE VARCHAR(64)')
  }
}

exports.down = async function (knex) {
  if (!(await knex.schema.withSchema('school').hasTable('announcement_targets'))) {
    return
  }

  const dataType = await targetIdDataType(knex)
  if (dataType === 'character varying') {
    // Solo es posible si no hay valores no numéricos almacenados.
    await knex.raw(`
      ALTER TABLE school.announcement_targets
      ALTER COLUMN target_id TYPE INTEGER
      USING NULLIF(regexp_replace(target_id, '\\D', '', 'g'), '')::INTEGER
    `)
  }
}
