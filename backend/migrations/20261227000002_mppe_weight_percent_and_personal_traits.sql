-- Migration: Evaluation Weight Percent (% <-> Points base 20) & Official MPPE Personal Traits (Rasgos Personales y Formativos)

ALTER TABLE school.evaluation_instrument_templates
  ADD COLUMN IF NOT EXISTS default_weight_percent NUMERIC(5,2) NOT NULL DEFAULT 100;

ALTER TABLE school.evaluation_instruments
  ADD COLUMN IF NOT EXISTS weight_percent NUMERIC(5,2) NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS include_traits BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS traits_points NUMERIC(5,2) NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS traits_json JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Seed Official MPPE Venezuela Personal & Formative Traits Template (Ser y Convivir — 10% = 2 pts)
INSERT INTO school.evaluation_instrument_templates
  (code, name, instrument_type, evaluation_type, education_level, grading_scale, default_max_points, default_weight_percent, supports_group, description, scale_labels_json, criteria_json, is_system)
VALUES
  (
    'MPPE-RASGOS-ACTITUDINAL',
    'Escala de Estimación — Rasgos Personales y Formativos (Ser y Convivir · MPPE)',
    'escala_estimacion',
    'rasgos_personales',
    'todos',
    'cuantitativa_20',
    2,
    10,
    false,
    'Evaluación actitudinal oficial MPPE (LOE Art. 44 / Ser y Convivir): pondera los 2 puntos (10% del momento) mediante 8 rasgos observables de 0.25 pts cada uno.',
    '["Siempre (S)", "A Veces (AV)", "Nunca (N)"]'::jsonb,
    '[
      {"id":"r1","label":"Responsabilidad y Puntualidad: asiste puntualmente, entrega asignaciones a tiempo y trae sus materiales de clase","points":0.25,"selected":true},
      {"id":"r2","label":"Presentación Personal y Uso del Uniforme Reglamentario: porta correctamente el uniforme escolar y cuida su higiene personal","points":0.25,"selected":true},
      {"id":"r3","label":"Participación Activa y Pertinente en Clase: interviene constructivamente, escucha con atención y demuestra interés por aprender","points":0.25,"selected":true},
      {"id":"r4","label":"Comportamiento, Disciplina y Acuerdos de Convivencia: mantiene conducta respetuosa en el aula y acata orientaciones docentes","points":0.25,"selected":true},
      {"id":"r5","label":"Respeto, Solidaridad y Trabajo en Equipo: trata con cordialidad a docentes y compañeros y coopera en actividades grupales","points":0.25,"selected":true},
      {"id":"r6","label":"Pulcritud, Orden y Cuidado de los Bienes del Plantel: mantiene ordenado su puesto, cuadernos y resguarda mobiliario/equipos","points":0.25,"selected":true},
      {"id":"r7","label":"Honestidad Académica e Integridad: realiza sus evaluaciones con transparencia, evita el plagio y asume sus compromisos","points":0.25,"selected":true},
      {"id":"r8","label":"Iniciativa, Esfuerzo y Superación Personal: muestra constancia, actitud positiva ante correcciones y deseo de superación","points":0.25,"selected":true}
    ]'::jsonb,
    true
  )
ON CONFLICT (code) DO UPDATE SET
  default_max_points = EXCLUDED.default_max_points,
  default_weight_percent = EXCLUDED.default_weight_percent,
  criteria_json = EXCLUDED.criteria_json,
  description = EXCLUDED.description,
  updated_at = NOW();
