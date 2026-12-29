-- Migration: Seed Venezuelan MPPE 2026-2027 Official School Calendar, Holidays & Core Efemérides
-- Amplify-safe: NO BEGIN/COMMIT wrapper, 100% idempotent.

INSERT INTO school.events (institution_id, title, description, event_type, start_datetime, end_datetime, all_day, is_public, is_published, color_hex, tags, status, is_deleted)
SELECT 1, v.title, v.description, v.event_type::school.event_type,
       (v.ev_date || 'T08:00:00-04:00')::timestamptz,
       (v.ev_date || 'T17:00:00-04:00')::timestamptz,
       true, true, true, v.color_hex, v.tags::jsonb, 'upcoming', false
FROM (VALUES
  ('2026-09-14', 'Inicio del Año Escolar 2026–2027 (I Momento)', 'Apertura oficial de actividades pedagógicas y administrativas para Educación Inicial, Primaria y Media General.', 'academic', '#2563EB', '["mppe","momento","inicio"]'),
  ('2026-09-15', 'Día Internacional de la Democracia', 'Efeméride cívica orientada al diálogo ciudadano y convivencia escolar.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-09-21', 'Día Internacional de la Paz', 'Actividades formativas sobre mediación pacífica, buen trato y valores vicencianos.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-09-27', 'Día Nacional de la Contraloría Social y Día Mundial del Turismo', 'Reflexión pedagógica sobre patrimonio, ciudadanía y responsabilidad.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-10-01', 'Inicio de Octubre · Mes de la Salud Integral y la Alimentación', 'Jornadas escolares de hábitos saludables y prevención.', 'academic', '#2563EB', '["mppe","efemeride"]'),
  ('2026-10-05', 'Día Mundial de los Docentes', 'Reconocimiento a la labor educativa, pedagógica y formativa de los docentes.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-10-12', 'Día de la Resistencia Indígena', 'Feriado nacional. Valoración de la diversidad cultural e historia ancestral.', 'holiday', '#DC2626', '["mppe","feriado","efemeride"]'),
  ('2026-10-16', 'Día Mundial de la Alimentación', 'Proyectos pedagógicos y charlas sobre soberanía alimentaria.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-10-24', 'Natalicio del Libertador de los Niños (Simón Bolívar — Natalicio de Rafael Urdaneta)', 'Efeméride histórica sobre el legado patriótico del General Rafael Urdaneta.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-10-28', 'Natalicio de Simón Rodríguez', 'Homenaje al maestro del Libertador y pensador de la educación popular.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-11-01', 'Día de Todos los Santos', 'Fecha conmemorativa tradicional de la comunidad educativa.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-11-18', 'Día de la Alimentación en Venezuela', 'Celebración escolar con muestras gastronómicas y educación nutricional.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-11-20', 'Día Universal de los Derechos del Niño', 'Actividades sobre LOPNNA, protección integral y deberes estudiantiles.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-11-25', 'Día Internacional para la Eliminación de la Violencia contra la Mujer', 'Sensibilización en convivencia escolar, respeto y buen trato.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-11-29', 'Natalicio de Andrés Bello', 'Homenaje al humanista, pedagogo y redactor del Código Civil.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-12-03', 'Día Internacional de las Personas con Discapacidad', 'Jornada de inclusión educativa, accesibilidad y empatía.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-12-10', 'Día de los Derechos Humanos', 'Actividades cívicas sobre dignidad humana, paz y justicia.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-12-11', 'Cierre de Evaluaciones del I Momento Pedagógico', 'Entrega de sábanas, informes de especialistas y boletas del 1er Lapso.', 'academic', '#2563EB', '["mppe","momento","cierre"]'),
  ('2026-12-17', 'Conmemoración del Fallecimiento del Libertador Simón Bolívar', 'Acto cívico escolar en honor al Padre de la Patria.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2026-12-24', 'Asueto Navideño — Víspera de Navidad', 'Feriado nacional y receso escolar decembrino.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2026-12-25', 'Navidad', 'Feriado nacional.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2026-12-31', 'Fin de Año', 'Feriado nacional y receso escolar.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2027-01-01', 'Año Nuevo', 'Feriado nacional.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2027-01-07', 'Reinicio de Actividades Escolares (II Momento Pedagógico)', 'Arranque del 2do Lapso 2026–2027 en todos los niveles.', 'academic', '#2563EB', '["mppe","momento","inicio"]'),
  ('2027-01-15', 'Día del Maestro en Venezuela', 'Celebración institucional en homenaje a las maestras y maestros.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2027-02-08', 'Lunes de Carnaval', 'Feriado nacional — Asueto de Carnaval.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2027-02-09', 'Martes de Carnaval', 'Feriado nacional — Asueto de Carnaval.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2027-02-12', 'Día de la Juventud (Batalla de La Victoria)', 'Actos culturales, deportivos y conmemorativos en Media General.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2027-03-08', 'Día Internacional de la Mujer', 'Reconocimiento al liderazgo y aporte de la mujer en la educación.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2027-03-22', 'Día Mundial del Agua', 'Actividades ecológicas y conciencia ambiental.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2027-03-25', 'Jueves Santo', 'Feriado nacional — Receso de Semana Santa.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2027-03-26', 'Viernes Santo', 'Feriado nacional — Receso de Semana Santa.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2027-04-19', 'Declaración de la Independencia de Venezuela', 'Feriado nacional y acto cívico escolar.', 'holiday', '#DC2626', '["mppe","feriado","efemeride"]'),
  ('2027-04-23', 'Día Mundial del Libro y del Idioma', 'Jornadas de lectura, poesía y expresión oral en Primaria y Media.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2027-05-01', 'Día Internacional del Trabajador', 'Feriado nacional.', 'holiday', '#DC2626', '["mppe","feriado"]'),
  ('2027-05-25', 'Día del Himno Nacional', 'Acto cívico cultural en homenaje a los símbolos patrios.', 'cultural', '#D97706', '["mppe","efemeride"]'),
  ('2027-06-24', 'Batalla de Carabobo', 'Feriado nacional.', 'holiday', '#DC2626', '["mppe","feriado","efemeride"]'),
  ('2027-07-05', 'Día de la Independencia de Venezuela', 'Feriado nacional y cierre solemne del año escolar.', 'holiday', '#DC2626', '["mppe","feriado","efemeride"]'),
  ('2027-07-24', 'Natalicio del Libertador Simón Bolívar', 'Feriado nacional.', 'holiday', '#DC2626', '["mppe","feriado","efemeride"]')
) AS v(ev_date, title, description, event_type, color_hex, tags)
WHERE NOT EXISTS (
  SELECT 1 FROM school.events e
  WHERE e.title = v.title
    AND e.start_datetime::date = v.ev_date::date
    AND e.is_deleted = false
);
