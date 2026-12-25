const fs = require('fs')
const path = require('path')

exports.up = async function (knex) {
  const sqlPath = path.resolve(__dirname, '../migrations/20261225000002_rbac_dual_grading_mppe.sql')
  const sql = fs.readFileSync(sqlPath, 'utf8')
  await knex.raw(sql)
}

exports.down = async function (knex) {
  await knex.raw(`
    ALTER TABLE school.academic_plannings
      DROP COLUMN IF EXISTS class_subject_id,
      DROP COLUMN IF EXISTS grading_mode,
      DROP COLUMN IF EXISTS education_level;
    ALTER TABLE school.report_card_subjects
      DROP COLUMN IF EXISTS grading_mode,
      DROP COLUMN IF EXISTS qualitative_code,
      DROP COLUMN IF EXISTS mppe_literal,
      DROP COLUMN IF EXISTS pedagogical_observation;
    ALTER TABLE school.assignment_submissions
      DROP COLUMN IF EXISTS grading_mode,
      DROP COLUMN IF EXISTS qualitative_code,
      DROP COLUMN IF EXISTS mppe_literal,
      DROP COLUMN IF EXISTS pedagogical_observation;
    ALTER TABLE school.exam_results
      DROP COLUMN IF EXISTS grading_mode,
      DROP COLUMN IF EXISTS qualitative_code,
      DROP COLUMN IF EXISTS mppe_literal,
      DROP COLUMN IF EXISTS pedagogical_observation,
      DROP COLUMN IF EXISTS weight_percent;
    ALTER TABLE school.grade_scales
      DROP COLUMN IF EXISTS scale_type,
      DROP COLUMN IF EXISTS code;
    ALTER TABLE school.grades
      DROP CONSTRAINT IF EXISTS chk_grades_education_level,
      DROP CONSTRAINT IF EXISTS chk_grades_grading_mode,
      DROP COLUMN IF EXISTS education_level,
      DROP COLUMN IF EXISTS grading_mode;
  `)
}
