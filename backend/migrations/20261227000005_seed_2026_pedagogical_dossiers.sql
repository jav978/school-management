-- Seed Corrected 1er Lapso 2026-2027 Pedagogical Dossiers (1er a 5to Año Computación + 3er Año Orientación)
-- Idempotent: looks up class_subjects by grade & subject pattern and inserts only if no active plan exists for moment 1.

DO $$
DECLARE
  v_year_id INTEGER;
  v_admin_id INTEGER;
  v_cs RECORD;
  v_plan_id INTEGER;
  v_general_comp JSONB;
  v_general_ori JSONB;
  v_traits_comp JSONB;
  v_traits_ori JSONB;
  v_eval1_id INTEGER;
  v_eval2_id INTEGER;
  v_eval3_id INTEGER;
  v_rasgos_id INTEGER;
BEGIN
  SELECT id INTO v_year_id FROM school.academic_years ORDER BY is_current DESC, id ASC LIMIT 1;
  SELECT id INTO v_admin_id FROM school.users WHERE role = 'admin' AND is_deleted = FALSE ORDER BY id ASC LIMIT 1;

  -- Corrected 100.00% General Scale (fixes 41.67 + 25.67 = 100.67% -> exact 25.00%!)
  v_general_comp := '[
    {"criterion":"1. Dominio Conceptual y Contenido","indicator":"Precisión de los datos, conceptos explicados y claridad técnica según el tema.","level_desc":"Identifica y aplica los conceptos técnicos correspondientes al año sin confusiones.","percent":41.67,"points":2.5},
    {"criterion":"2. Aplicación Práctica y Formato","indicator":"Uso del procesador de texto, presentaciones, diseño gráfico y gestión de archivos.","level_desc":"Aplica formatos, jerarquía visual, estilos, tablas e imágenes con orden técnico.","percent":25.00,"points":1.5},
    {"criterion":"3. Seguimiento de Instrucciones","indicator":"Cumplimiento de estructura solicitada, guardado con nomenclatura correcta y extensión.","level_desc":"Sigue íntegramente los pasos y pautas indicadas por el docente en clase.","percent":16.67,"points":1.0},
    {"criterion":"4. Puntualidad y Uso del Laboratorio","indicator":"Entrega dentro de la sesión de clase y uso responsable de la estación de trabajo.","level_desc":"Concluye su práctica en el tiempo pautado y deja su estación en orden.","percent":16.66,"points":1.0}
  ]'::jsonb;

  v_general_ori := '[
    {"criterion":"1. Dominio Conceptual y Reflexión Crítica","indicator":"Comprensión de valores ciudadanos, identidad, convivencia escolar y marco LOPNNA/CRBV.","level_desc":"Argumenta con claridad sobre identidad, empatía, prevención del acoso y buen trato.","percent":41.67,"points":2.5},
    {"criterion":"2. Producción Colaborativa y Expresión","indicator":"Calidad del decálogo, análisis de casos, campaña grupal y exposición oral.","level_desc":"Presenta propuestas creativas, organizadas y con expresión oral/escrita respetuosa.","percent":25.00,"points":1.5},
    {"criterion":"3. Seguimiento de Pautas y Trabajo en Equipo","indicator":"Cumplimiento de roles asignados, escucha activa y organización de recursos.","level_desc":"Coopera activamente con sus compañeros y sigue todas las pautas metodológicas.","percent":16.67,"points":1.0},
    {"criterion":"4. Puntualidad, Respeto y Participación","indicator":"Entrega oportuna y trato respetuoso durante mesas redondas y socializaciones.","level_desc":"Participa de forma asertiva respetando opiniones diversas y tiempos de cierre.","percent":16.66,"points":1.0}
  ]'::jsonb;

  v_traits_comp := '[
    {"label":"Responsabilidad y Puntualidad","description":"Asiste puntualmente a las sesiones de laboratorio, entrega en los lapsos establecidos y porta adecuadamente el uniforme escolar.","points":0.5},
    {"label":"Hábitos de Trabajo y Seguridad","description":"Sigue las normas de convivencia digital, mantiene el orden, la pulcritud y cuida los equipos y mobiliario del laboratorio.","points":0.5},
    {"label":"Convivencia, Cortesía y Respeto","description":"Muestra trato respetuoso hacia el docente y sus compañeros, emplea vocabulario adecuado y trabaja cooperativamente.","points":0.5},
    {"label":"Participación e Iniciativa","description":"Manifiesta interés activo en las actividades prácticas, formula preguntas pertinentes y demuestra autonomía en las herramientas.","points":0.5}
  ]'::jsonb;

  v_traits_ori := '[
    {"label":"Responsabilidad y Puntualidad","description":"Asiste puntualmente a las sesiones de Orientación, cumple los acuerdos escolares y porta adecuadamente el uniforme.","points":0.5},
    {"label":"Escucha Activa y Empatía","description":"Escucha con atención a sus compañeros, respeta turnos de palabra y demuestra empatía ante diversas realidades.","points":0.5},
    {"label":"Convivencia, Cortesía y Respeto","description":"Promueve el buen trato, evita conductas de acoso o exclusión y contribuye a un clima armónico en el aula.","points":0.5},
    {"label":"Participación e Iniciativa Ciudadana","description":"Aporta ideas constructivas en los debates y demuestra liderazgo positivo y sentido de pertenencia escolar.","points":0.5}
  ]'::jsonb;

  -- =========================================================================
  -- 1ER AÑO — COMPUTACIÓN (Lunes 10:15 AM a 1:25 PM · G1/G2)
  -- =========================================================================
  SELECT cs.id, cs.class_id, cs.subject_id, cs.teacher_id INTO v_cs
  FROM school.class_subjects cs
  JOIN school.classes c ON c.id = cs.class_id
  JOIN school.grades g ON g.id = c.grade_id
  JOIN school.subjects s ON s.id = cs.subject_id
  WHERE g.name ILIKE '%1er Año%' AND s.name ILIKE '%Computaci%'
  LIMIT 1;

  IF v_cs.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.pedagogical_plans (
      class_subject_id, academic_year_id, moment, area_formacion,
      tema_indispensable, tema_generador, tema_proyecto,
      schedule_label, use_subgroups, subgroup_split_index,
      general_scale_json, traits_scheme, traits_json, created_by
    ) VALUES (
      v_cs.id, v_year_id, 1, 'COMPUTACIÓN (G.C.R.P.)',
      'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
      'LOS SISTEMAS INFORMÁTICOS Y LA EVOLUCIÓN TECNOLÓGICA EN LA SOCIEDAD CONTEMPORÁNEA',
      'SOMOS DEFENSORES DE VIDA',
      'Lunes 10:15 AM a 1:25 PM', TRUE, 19,
      v_general_comp, '4x0.5', v_traits_comp, v_admin_id
    ) RETURNING id INTO v_plan_id;

    -- Sync 4 evaluations (3x30% + 10% Rasgos = 20 pts) if empty
    IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 1, '101001', 'Dispositivos periféricos y flujo de datos', 'Periféricos y Word', 'Taller 1: Documento digital en Word 2024', 6, 30, '2026-10-26', TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 2, '101002', 'Componentes del computador y periféricos', 'Componentes / PPT', 'Taller 2: Presentación básica en PowerPoint 2024', 6, 30, '2026-11-02', TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 3, '101003', 'Tipos de archivos y herramientas ofimáticas', 'Archivos y PPT', 'Taller 3: Presentación multimedia en PowerPoint 2024', 6, 30, '2026-11-16', TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 4, '101004', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua de rasgos personales en laboratorio (4 × 0.5 pts)', 2, 10, '2026-11-23', TRUE, v_admin_id) RETURNING id INTO v_rasgos_id;
    END IF;

    INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
      (v_plan_id, 1, '2026-09-14', '2026-09-18', '2026-09-14', 'diagnostico', 'Diagnóstico e inducción al entorno del laboratorio', 'Normas de convivencia en laboratorio, uso correcto de equipos y relevamiento de conocimientos previos.', 'Dinámica de interacción guiada, sondeo grupal y prueba diagnóstica digital.', 'Diagnóstico inicial', 'registro_descriptivo', NULL, 0, 0, 1),
      (v_plan_id, 2, '2026-09-21', '2026-09-25', '2026-09-21', 'formativa', 'Historia de la informática y Microsoft Word', 'Definición de informática, pioneros, navegación por Word, márgenes, fuentes, estilos y tablas.', 'Clase magistral con diapositivas y práctica guiada en laboratorio.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 2),
      (v_plan_id, 3, '2026-09-28', '2026-10-02', '2026-09-28', 'formativa', 'Generaciones de computadoras. Hardware y Software', '1ra a 6ta generación (válvulas, transistores, CI, PC, redes, IA). Arquitectura básica.', 'Infografía comparativa, cuadro sinóptico en Word y discusión guiada.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 3),
      (v_plan_id, 4, '2026-10-05', '2026-10-09', '2026-10-05', 'formativa', 'Arquitectura general: Hardware y Software (cont.)', 'Exploración directa de equipos e identificación de especificaciones de sistema.', 'Elaboración de mapa mental en laboratorio.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 4),
      (v_plan_id, 5, '2026-10-12', '2026-10-16', '2026-10-12', 'formativa', 'Componentes internos del computador', 'CPU, placa base, memoria RAM, disco duro/SSD, fuente de poder y tarjetas de expansión.', 'Demostración física de componentes desensamblados y cuadro descriptivo.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 5),
      (v_plan_id, 6, '2026-10-19', '2026-10-23', '2026-10-19', 'formativa', 'Archivos informáticos, formatos y unidades de medida', 'Extensiones (.docx, .pdf, .jpg, .mp4, .zip), carpetas y unidades (Byte, KB, MB, GB).', 'Práctica en explorador de archivos y organización jerárquica.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 6),
      (v_plan_id, 7, '2026-10-26', '2026-10-30', '2026-10-26', 'sumativa', 'EVALUACIÓN 1: Dispositivos periféricos y flujo de datos', 'Periféricos de entrada, salida y mixtos/almacenamiento maquetados en Microsoft Word 2024.', 'Creación de documento digital formal con tabla descriptiva e imágenes.', 'Taller 1: Documento digital en Word 2024', 'lista_cotejo', v_eval1_id, 30, 6, 7),
      (v_plan_id, 8, '2026-11-02', '2026-11-06', '2026-11-02', 'sumativa', 'EVALUACIÓN 2: Componentes del computador y periféricos', 'Creación de presentación básica en PowerPoint 2024 con fondos, texto e imágenes.', 'Aplicación en laboratorio: diseño de láminas sobre componentes internos y periféricos.', 'Taller 2: Presentación básica en PowerPoint', 'lista_cotejo', v_eval2_id, 30, 6, 8),
      (v_plan_id, 9, '2026-11-09', '2026-11-13', '2026-11-09', 'formativa', 'Integración de contenidos y preparación evaluativa', 'Repaso integral: hardware, archivos, transiciones y animaciones en PowerPoint.', 'Simulación de taller y verificación de pautas de diseño.', 'Práctica preparatoria', 'ninguno', NULL, 0, 0, 9),
      (v_plan_id, 10, '2026-11-16', '2026-11-20', '2026-11-16', 'sumativa', 'EVALUACIÓN 3: Tipos de archivos y PowerPoint multimedia', 'Presentación multimedia estructurada con patrones, efectos de transición y guardado correcto.', 'Elaboración y defensa breve de presentación multimedia en PowerPoint 2024.', 'Taller 3: Presentación multimedia PowerPoint', 'lista_cotejo', v_eval3_id, 30, 6, 10),
      (v_plan_id, 11, '2026-11-23', '2026-11-27', '2026-11-23', 'superacion_6696', 'Superación Pedagógica (Circular 006696) y Rasgos', 'Consolidación de Rasgos Personales (10% = 2 pts) y nivelación de actividades pendientes.', 'Aplicación de actividades de Superación Pedagógica Circular 006696.', 'Circular 006696 + Rasgos (2 pts)', 'escala_estimacion', v_rasgos_id, 0, 0, 11),
      (v_plan_id, 12, '2026-11-30', '2026-12-04', '2026-11-30', 'cierre', 'Entrega de Notas y Consejo Pedagógico', 'Consolidación de calificaciones definitivas del 1er Lapso.', 'Revisión y entrega de planillas a Control de Estudios.', 'Entrega de Notas', 'ninguno', NULL, 0, 0, 12),
      (v_plan_id, 13, '2026-12-07', '2026-12-11', '2026-12-07', 'cierre', 'Cierre pedagógico y socialización de logros', 'Entrevista pedagógica de cierre y retroalimentación estudiantil.', 'Socialización de logros alcanzados en el lapso.', 'Cierre de Lapso', 'ninguno', NULL, 0, 0, 13),
      (v_plan_id, 14, '2026-12-14', '2026-12-15', '2026-12-14', 'consejo', 'Fin del Primer Momento Pedagógico', 'Estampa navideña, entrega de informes a las familias y Consejo Docente (15/12/2026).', 'Jornada institucional de cierre del 1er Momento.', 'Consejo Docente', 'ninguno', NULL, 0, 0, 14);

    -- Seed 3 corrected Lista de Cotejo instruments for 1er Año (7 indicators summing exactly to 20 pts / 6.0 pts!)
    IF NOT EXISTS (SELECT 1 FROM school.evaluation_instruments WHERE class_subject_id = v_cs.id AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_instruments (teacher_id, class_subject_id, class_id, subject_id, term_label, academic_year, title, topic, objective, evaluation_date, instrument_type, evaluation_type, education_level, grading_scale, max_points, weight_percent, work_mode, criteria_json, status, created_by)
      VALUES
      (v_cs.teacher_id, v_cs.id, v_cs.class_id, v_cs.subject_id, '1er Momento', '2026-2027',
        'Evaluación 1: Creación y maquetación de Documento Digital (Word 2024)',
        'Configuración de Márgenes, Inserción de Datos y Estilo del Documento',
        'Demostrar dominio en la configuración de página, búsqueda e inserción de datos y maquetación básica de documentos digitales en Word 2024.',
        '2026-10-26', 'lista_cotejo', 'taller_practico', 'media_general', 'cuantitativa_20', 6, 30, 'individual',
        '[{"label":"Configura correctamente tamaño Carta, orientación y márgenes solicitados","points":2,"selected":true},{"label":"Aplica fuentes legibles, tamaños diferenciados y alineación adecuada","points":2,"selected":true},{"label":"Maqueta el documento utilizando Estilos Rápidos (Título 1, Normal) y espaciado limpio","points":2,"selected":true},{"label":"Inserta al menos una imagen alusiva cuidando tamaño, centrado y ajuste con el texto","points":2,"selected":true},{"label":"Investiga e inserta información relevante limpiando el formato de origen","points":4,"selected":true},{"label":"Guarda el archivo con el nombre solicitado en formato .docx dentro de Documentos","points":4,"selected":true},{"label":"Entrega puntualmente dentro de la sesión de laboratorio siguiendo los pasos","points":4,"selected":true}]'::jsonb,
        'active', v_admin_id),
      (v_cs.teacher_id, v_cs.id, v_cs.class_id, v_cs.subject_id, '1er Momento', '2026-2027',
        'Evaluación 2: Presentación Básica sobre Componentes Internos y Periféricos (PowerPoint 2024)',
        'Entorno de PowerPoint, Fondos, Colores e Imágenes',
        'Iniciar al estudiante en el entorno de PowerPoint 2024 mediante la creación de diapositivas, personalización de fondos, colores, textos e inserción de imágenes.',
        '2026-11-02', 'lista_cotejo', 'taller_practico', 'media_general', 'cuantitativa_20', 6, 30, 'individual',
        '[{"label":"Inserta la cantidad de diapositivas solicitadas con diseño adecuado","points":2,"selected":true},{"label":"Personaliza fondo o tema con paleta legible sin fatigar la vista","points":2,"selected":true},{"label":"Aplica fuente, tamaño, color y alineación ordenada en títulos y textos","points":2,"selected":true},{"label":"Inserta imágenes de componentes y periféricos sin deformar proporciones","points":2,"selected":true},{"label":"Sintetiza ideas puntuales evitando bloques extensos de texto","points":4,"selected":true},{"label":"Guarda el archivo con nombre indicado en formato .pptx en Documentos","points":4,"selected":true},{"label":"Termina en la sesión de laboratorio y cuida su estación de trabajo","points":4,"selected":true}]'::jsonb,
        'active', v_admin_id),
      (v_cs.teacher_id, v_cs.id, v_cs.class_id, v_cs.subject_id, '1er Momento', '2026-2027',
        'Evaluación 3: Presentación Multimedia con Patrones y Diseño Visual (PowerPoint 2024)',
        'Configuración, Patrones y Diseño Base en PowerPoint 2024',
        'Demostrar dominio en la configuración de patrones, diseño visual y entorno multimedia de PowerPoint 2024.',
        '2026-11-16', 'lista_cotejo', 'taller_practico', 'media_general', 'cuantitativa_20', 6, 30, 'individual',
        '[{"label":"Configura correctamente el tamaño de diapositiva y entorno de trabajo","points":2,"selected":true},{"label":"Aplica paleta de colores coherente y tipografía legible","points":2,"selected":true},{"label":"Utiliza la herramienta Diseñador o un Patrón de diapositivas","points":2,"selected":true},{"label":"Inserta imágenes, formas o elementos multimedia de calidad","points":2,"selected":true},{"label":"Sintetiza el contenido correctamente evitando copiar y pegar excesivo","points":4,"selected":true},{"label":"Guarda el archivo correctamente (.pptx) en la carpeta Documentos","points":4,"selected":true},{"label":"Entrega puntualmente siguiendo todas las instrucciones dadas","points":4,"selected":true}]'::jsonb,
        'active', v_admin_id);
    END IF;
  END IF;

  -- =========================================================================
  -- 2DO AÑO — COMPUTACIÓN (Martes 10:15 AM a 1:25 PM · G1/G2)
  -- =========================================================================
  SELECT cs.id, cs.class_id, cs.subject_id, cs.teacher_id INTO v_cs
  FROM school.class_subjects cs
  JOIN school.classes c ON c.id = cs.class_id
  JOIN school.grades g ON g.id = c.grade_id
  JOIN school.subjects s ON s.id = cs.subject_id
  WHERE g.name ILIKE '%2do Año%' AND s.name ILIKE '%Computaci%'
  LIMIT 1;

  IF v_cs.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.pedagogical_plans (
      class_subject_id, academic_year_id, moment, area_formacion,
      tema_indispensable, tema_generador, tema_proyecto,
      schedule_label, use_subgroups, subgroup_split_index,
      general_scale_json, traits_scheme, traits_json, created_by
    ) VALUES (
      v_cs.id, v_year_id, 1, 'COMPUTACIÓN (G.C.R.P.)',
      'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
      'LOS SISTEMAS INFORMÁTICOS Y LA EVOLUCIÓN TECNOLÓGICA EN LA SOCIEDAD CONTEMPORÁNEA',
      'SOMOS DEFENSORES DE VIDA',
      'Martes 10:15 AM a 1:25 PM', TRUE, 18,
      v_general_comp, '4x0.5', v_traits_comp, v_admin_id
    ) RETURNING id INTO v_plan_id;

    v_eval1_id := NULL; v_eval2_id := NULL; v_eval3_id := NULL; v_rasgos_id := NULL;
    IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 1, '201001', 'Dispositivos periféricos y flujo de datos (PowerPoint)', 'Periféricos PPT', 'Taller 1: Presentación en PowerPoint 2024', 6, 30, '2026-10-20', TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 2, '201002', 'Tipos de archivos y herramientas ofimáticas', 'Infografía / PPT', 'Taller 2: Infografía y presentación animada', 6, 30, '2026-11-03', TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 3, '201003', 'Componentes del computador y documento Word', 'Documento Word', 'Taller 3: Trabajo escrito digital en Word 2024', 6, 30, '2026-11-17', TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 4, '201004', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua de rasgos personales (4 × 0.5 pts)', 2, 10, '2026-11-24', TRUE, v_admin_id) RETURNING id INTO v_rasgos_id;
    END IF;

    INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
      (v_plan_id, 1, '2026-09-14', '2026-09-18', '2026-09-15', 'diagnostico', 'Diagnóstico e inducción al laboratorio', 'Normas de convivencia, uso correcto de equipos y evaluación diagnóstica.', 'Dinámica guiada y diagnóstico de destrezas digitales.', 'Diagnóstico inicial', 'registro_descriptivo', NULL, 0, 0, 1),
      (v_plan_id, 2, '2026-09-21', '2026-09-25', '2026-09-22', 'formativa', 'Historia de la informática y cálculo automatizado', 'Ábaco, Pascalina, telar de Jacquard y máquina analítica de Babbage.', 'Clase magistral y análisis grupal.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 2),
      (v_plan_id, 3, '2026-09-28', '2026-10-02', '2026-09-29', 'formativa', 'Entorno y herramientas de Microsoft PowerPoint', 'Menús, diseños, transiciones y animación de elementos.', 'Demostración guiada y exploración práctica.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 3),
      (v_plan_id, 4, '2026-10-05', '2026-10-09', '2026-10-06', 'formativa', 'Arquitectura general: Hardware y Software', 'Dualidad física y lógica: sistemas operativos vs aplicaciones.', 'Exploración directa de especificaciones del equipo.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 4),
      (v_plan_id, 5, '2026-10-12', '2026-10-16', '2026-10-13', 'formativa', 'Componentes internos y dispositivos periféricos', 'CPU, placa base, RAM, SSD, fuente de poder y periféricos.', 'Soporte visual con piezas físicas desensambladas.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 5),
      (v_plan_id, 6, '2026-10-19', '2026-10-23', '2026-10-20', 'sumativa', 'EVALUACIÓN 1: Dispositivos periféricos en PowerPoint', 'Maquetación de láminas con transiciones, animaciones e imágenes.', 'Creación de presentación digital en PowerPoint 2024.', 'Taller 1: Presentación en PowerPoint', 'escala_estimacion', v_eval1_id, 30, 6, 6),
      (v_plan_id, 7, '2026-10-26', '2026-10-30', '2026-10-27', 'formativa', 'Archivos informáticos, formatos y medidas', 'Extensiones (.docx, .pdf, .jpg, .mp4, .zip) y unidades Byte–GB.', 'Práctica en explorador de archivos y jerarquía de carpetas.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 7),
      (v_plan_id, 8, '2026-11-02', '2026-11-06', '2026-11-03', 'sumativa', 'EVALUACIÓN 2: Infografía y presentación animada', 'Diseño visual, transiciones, animaciones y síntesis de contenido.', 'Aplicación en parejas: infografía y esquema digital en PowerPoint.', 'Taller 2: Infografía / Presentación animada', 'lista_cotejo', v_eval2_id, 30, 6, 8),
      (v_plan_id, 9, '2026-11-09', '2026-11-13', '2026-11-10', 'formativa', 'Integración ofimática: Microsoft Word formal', 'Márgenes, estilos, interlineado, sangrías y tablas.', 'Creación de documento modelo en Word.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 9),
      (v_plan_id, 10, '2026-11-16', '2026-11-20', '2026-11-17', 'sumativa', 'EVALUACIÓN 3: Trabajo escrito digital en Word', 'Arquitectura interna, periféricos y gestión de archivos en Word 2024.', 'Elaboración de documento digital estructurado con tablas e imágenes.', 'Taller 3: Documento digital en Word', 'lista_cotejo', v_eval3_id, 30, 6, 10),
      (v_plan_id, 11, '2026-11-23', '2026-11-27', '2026-11-24', 'superacion_6696', 'Superación Pedagógica (Circular 006696) y Rasgos', 'Rasgos Personales (10% = 2 pts) y nivelación de actividades pendientes.', 'Actividades de Superación Pedagógica Circular 006696.', 'Circular 006696 + Rasgos (2 pts)', 'escala_estimacion', v_rasgos_id, 0, 0, 11),
      (v_plan_id, 12, '2026-11-30', '2026-12-04', '2026-12-01', 'cierre', 'Entrega de Notas y Consejo Pedagógico', 'Consolidación de notas finales del 1er Lapso.', 'Entrega de planillas a Control de Estudios.', 'Entrega de Notas', 'ninguno', NULL, 0, 0, 12),
      (v_plan_id, 13, '2026-12-07', '2026-12-11', '2026-12-08', 'cierre', 'Cierre pedagógico y socialización de logros', 'Entrevista pedagógica de cierre y entrega de resultados.', 'Socialización de resultados con estudiantes.', 'Cierre de Lapso', 'ninguno', NULL, 0, 0, 13),
      (v_plan_id, 14, '2026-12-14', '2026-12-15', '2026-12-14', 'consejo', 'Fin del Primer Momento Pedagógico', 'Estampa navideña, entrega de informes a las familias y Consejo Docente.', 'Cierre institucional del 1er Momento.', 'Consejo Docente', 'ninguno', NULL, 0, 0, 14);
  END IF;

  -- =========================================================================
  -- 3ER AÑO — COMPUTACIÓN (Jueves 10:15 AM a 1:25 PM · G1/G2)
  -- =========================================================================
  SELECT cs.id, cs.class_id, cs.subject_id, cs.teacher_id INTO v_cs
  FROM school.class_subjects cs
  JOIN school.classes c ON c.id = cs.class_id
  JOIN school.grades g ON g.id = c.grade_id
  JOIN school.subjects s ON s.id = cs.subject_id
  WHERE g.name ILIKE '%3er Año%' AND s.name ILIKE '%Computaci%'
  LIMIT 1;

  IF v_cs.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.pedagogical_plans (
      class_subject_id, academic_year_id, moment, area_formacion,
      tema_indispensable, tema_generador, tema_proyecto,
      schedule_label, use_subgroups, subgroup_split_index,
      general_scale_json, traits_scheme, traits_json, created_by
    ) VALUES (
      v_cs.id, v_year_id, 1, 'COMPUTACIÓN (G.C.R.P.)',
      'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
      'LOS SISTEMAS INFORMÁTICOS Y LA EVOLUCIÓN TECNOLÓGICA EN LA SOCIEDAD CONTEMPORÁNEA',
      'SOMOS DEFENSORES DE VIDA',
      'Jueves 10:15 AM a 1:25 PM', TRUE, 19,
      v_general_comp, '4x0.5', v_traits_comp, v_admin_id
    ) RETURNING id INTO v_plan_id;

    v_eval1_id := NULL; v_eval2_id := NULL; v_eval3_id := NULL; v_rasgos_id := NULL;
    IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 1, '301001', 'Dispositivos periféricos e Infografía en Canva', 'Infografía Canva', 'Taller 1: Diseño digital e Infografía en Canva', 6, 30, '2026-10-22', TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 2, '301002', 'Componentes del computador y periféricos', 'Taller 2: Infografía', 'Taller 2: Infografía / Presentación estructurada', 6, 30, '2026-11-05', TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 3, '301003', 'Gestión de archivos y prueba de laboratorio', 'Prueba Laboratorio', 'Taller 3: Prueba práctica en máquina (archivos y Word)', 6, 30, '2026-11-19', TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 4, '301004', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua de rasgos personales (4 × 0.5 pts)', 2, 10, '2026-11-26', TRUE, v_admin_id) RETURNING id INTO v_rasgos_id;
    END IF;

    INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
      (v_plan_id, 1, '2026-09-14', '2026-09-18', '2026-09-17', 'diagnostico', 'Diagnóstico e inducción al laboratorio', 'Normas de convivencia, uso correcto de equipos y relevamiento previo.', 'Prueba diagnóstica digital y entrega de planificación.', 'Diagnóstico inicial', 'registro_descriptivo', NULL, 0, 0, 1),
      (v_plan_id, 2, '2026-09-21', '2026-09-25', '2026-09-24', 'formativa', 'Historia de la informática y cálculo automatizado', 'Antecedentes: ábaco, Pascalina, telar de Jacquard y Charles Babbage.', 'Presentación con diapositivas y actividad en libreta.', 'Actividad práctica en libreta', 'lista_cotejo', NULL, 0, 0, 2),
      (v_plan_id, 3, '2026-09-28', '2026-10-02', '2026-10-01', 'formativa', 'Generaciones de computadoras (1ra a 6ta)', 'Evolución del hardware, redes, portabilidad, IA y computación cuántica.', 'Cuadro sinóptico e introducción a Word.', 'Cuadro sinóptico formativo', 'escala_estimacion', NULL, 0, 0, 3),
      (v_plan_id, 4, '2026-10-05', '2026-10-09', '2026-10-08', 'formativa', 'Arquitectura general: Hardware y Software', 'Sistemas operativos vs software de aplicación y utilidades.', 'Exploración directa de equipos y taller de reconocimiento.', 'Taller de reconocimiento', 'lista_cotejo', NULL, 0, 0, 4),
      (v_plan_id, 5, '2026-10-12', '2026-10-16', '2026-10-15', 'formativa', 'Componentes internos del computador', 'CPU, placa base, RAM, SSD, fuente de poder y tarjetas.', 'Soporte visual con piezas físicas e informe breve.', 'Registro de componentes', 'lista_cotejo', NULL, 0, 0, 5),
      (v_plan_id, 6, '2026-10-19', '2026-10-23', '2026-10-22', 'sumativa', 'EVALUACIÓN 1: Infografía digital en Canva', 'Periféricos de entrada, salida y mixtos en diseño visual en Canva.', 'Elaboración de documento/infografía digital en Canva.', 'Taller 1: Infografía digital en Canva', 'lista_cotejo', v_eval1_id, 30, 6, 6),
      (v_plan_id, 7, '2026-10-26', '2026-10-30', '2026-10-29', 'formativa', 'Archivos informáticos, formatos y unidades', 'Extensiones y organización jerárquica en explorador.', 'Ejercicio práctico en laboratorio.', 'Ejercicio práctico', 'lista_cotejo', NULL, 0, 0, 7),
      (v_plan_id, 8, '2026-11-02', '2026-11-06', '2026-11-05', 'sumativa', 'EVALUACIÓN 2: Componentes del computador y periféricos', 'Infografía o presentación estructurada sobre arquitectura interna.', 'Aplicación individual/parejas en laboratorio.', 'Taller 2: Infografía / Presentación', 'escala_estimacion', v_eval2_id, 30, 6, 8),
      (v_plan_id, 9, '2026-11-09', '2026-11-13', '2026-11-12', 'formativa', 'Integración y preparación evaluativa', 'Repaso integral de gestión de archivos y maquetación formal.', 'Revisión de borradores y simulación de taller.', 'Revisión preparatoria', 'ninguno', NULL, 0, 0, 9),
      (v_plan_id, 10, '2026-11-16', '2026-11-20', '2026-11-19', 'sumativa', 'EVALUACIÓN 3: Prueba práctica de laboratorio', 'Clasificación de archivos, directorios y tablas estructuradas en Word.', 'Prueba práctica en máquina con jerarquía y precisión técnica.', 'Taller 3: Prueba de laboratorio', 'escala_estimacion', v_eval3_id, 30, 6, 10),
      (v_plan_id, 11, '2026-11-23', '2026-11-27', '2026-11-26', 'superacion_6696', 'Superación Pedagógica (Circular 006696) y Rasgos', 'Rasgos Personales (10% = 2 pts) y nivelación pedagógica.', 'Aplicación de actividades de Superación Circular 006696.', 'Circular 006696 + Rasgos (2 pts)', 'escala_estimacion', v_rasgos_id, 0, 0, 11),
      (v_plan_id, 12, '2026-11-30', '2026-12-04', '2026-12-03', 'cierre', 'Entrega de Notas y Consejo Pedagógico', 'Consolidación de notas finales del 1er Lapso.', 'Entrega de planillas definitivas.', 'Entrega de Notas', 'ninguno', NULL, 0, 0, 12),
      (v_plan_id, 13, '2026-12-07', '2026-12-11', '2026-12-10', 'cierre', 'Cierre pedagógico y socialización de logros', 'Entrevista pedagógica de cierre del 1er Lapso.', 'Socialización de resultados.', 'Cierre de Lapso', 'ninguno', NULL, 0, 0, 13),
      (v_plan_id, 14, '2026-12-14', '2026-12-15', '2026-12-15', 'consejo', 'Fin del Primer Momento Pedagógico', 'Entrega de informes a las familias y Consejo Docente.', 'Cierre institucional.', 'Consejo Docente', 'ninguno', NULL, 0, 0, 14);

    IF NOT EXISTS (SELECT 1 FROM school.evaluation_instruments WHERE class_subject_id = v_cs.id AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_instruments (teacher_id, class_subject_id, class_id, subject_id, term_label, academic_year, title, topic, objective, evaluation_date, instrument_type, evaluation_type, education_level, grading_scale, max_points, weight_percent, work_mode, criteria_json, status, created_by)
      VALUES (v_cs.teacher_id, v_cs.id, v_cs.class_id, v_cs.subject_id, '1er Momento', '2026-2027',
        'Evaluación 1: Creación de Diseño Digital en Canva',
        'Configuración, plantillas, elementos gráficos y diseño visual en Canva',
        'Demostrar dominio en la configuración de dimensiones, uso de herramientas de diseño visual y manejo del entorno de Canva.',
        '2026-10-22', 'lista_cotejo', 'infografia', 'media_general', 'cuantitativa_20', 6, 30, 'individual',
        '[{"label":"Configura correctamente dimensiones o plantilla según el formato requerido","points":2,"selected":true},{"label":"Aplica paleta de colores coherente y tipografías legibles con jerarquía visual","points":2,"selected":true},{"label":"Utiliza armónicamente marcos, cuadrículas y gráficos sin sobrecargar el lienzo","points":2,"selected":true},{"label":"Inserta imágenes de alta calidad ajustando transparencia, posición y capas","points":2,"selected":true},{"label":"Sintetiza la información evidenciando capacidad de análisis acorde al nivel","points":4,"selected":true},{"label":"Descarga el diseño en formato exigido (PDF/PNG) o comparte con permisos correctos","points":4,"selected":true},{"label":"Entrega puntualmente siguiendo todas las pautas del proyecto","points":4,"selected":true}]'::jsonb,
        'active', v_admin_id);
    END IF;
  END IF;

  -- =========================================================================
  -- 3ER AÑO — ORIENTACIÓN Y CONVIVENCIA (Miércoles 11:55 AM a 1:25 PM · SIN subgrupos)
  -- =========================================================================
  SELECT cs.id, cs.class_id, cs.subject_id, cs.teacher_id INTO v_cs
  FROM school.class_subjects cs
  JOIN school.classes c ON c.id = cs.class_id
  JOIN school.grades g ON g.id = c.grade_id
  JOIN school.subjects s ON s.id = cs.subject_id
  WHERE g.name ILIKE '%3er Año%' AND s.name ILIKE '%Orientaci%'
  LIMIT 1;

  IF v_cs.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.pedagogical_plans (
      class_subject_id, academic_year_id, moment, area_formacion,
      tema_indispensable, tema_generador, tema_proyecto,
      schedule_label, use_subgroups, subgroup_split_index,
      general_scale_json, traits_scheme, traits_json, created_by
    ) VALUES (
      v_cs.id, v_year_id, 1, 'ORIENTACIÓN Y CONVIVENCIA',
      'CIUDADANÍA, PAZ, IDENTIDAD Y DERECHOS HUMANOS EN LA SOCIEDAD CONTEMPORÁNEA',
      'IDENTIDAD INDIVIDUAL Y GRUPAL / CONVIVENCIA, NORMAS Y RESPONSABILIDAD COLECTIVA',
      'SOMOS DEFENSORES DE VIDA: CONSTRUYENDO ESPACIOS DE PAZ Y CONVIVENCIA ESCOLAR',
      'Miércoles 11:55 AM a 1:25 PM', FALSE, NULL,
      v_general_ori, '4x0.5', v_traits_ori, v_admin_id
    ) RETURNING id INTO v_plan_id;

    v_eval1_id := NULL; v_eval2_id := NULL; v_eval3_id := NULL; v_rasgos_id := NULL;
    IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 1, '302001', 'Identidad, empatía y valores de convivencia', 'Decálogo Convivencia', 'Taller Grupal 1: Decálogo de Convivencia y Empatía de 3er Año', 6, 30, '2026-10-21', TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 2, '302002', 'Resolución de conflictos y prevención de violencia', 'Casos y Mediación', 'Taller Grupal 2: Resolución de casos prácticos y mesa redonda', 6, 30, '2026-11-04', TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 3, '302003', 'Campaña escolar por la tolerancia y la paz', 'Campaña Paz', 'Campaña Grupal y Exposición: Semana de la Paz y el Buen Trato', 6, 30, '2026-11-18', TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 4, '302004', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua de convivencia, escucha activa y participación (4 × 0.5 pts)', 2, 10, '2026-11-25', TRUE, v_admin_id) RETURNING id INTO v_rasgos_id;
    END IF;

    INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
      (v_plan_id, 1, '2026-09-14', '2026-09-18', '2026-09-16', 'diagnostico', 'Bienvenida, acuerdos de aula y diagnóstico', 'Normas de convivencia escolar, acuerdos grupales y diagnóstico socioemocional.', 'Dinámica de presentación, lluvia de ideas y fichas reflexivas.', 'Diagnóstico inicial', 'registro_descriptivo', NULL, 0, 0, 1),
      (v_plan_id, 2, '2026-09-21', '2026-09-25', '2026-09-23', 'formativa', 'Reconocimiento de la identidad personal y autoestima', 'Autoconcepto: ¿Quién soy?, fortalezas, áreas de mejora e intereses.', 'Taller vivencial "El mapa de mi identidad" y debate guiado.', 'Actividad reflexiva', 'escala_estimacion', NULL, 0, 0, 2),
      (v_plan_id, 3, '2026-09-28', '2026-10-02', '2026-09-30', 'formativa', 'Inteligencia emocional y autorregulación', 'Gestión de emociones básicas, asertividad y comunicación no violenta.', 'Estudio de situaciones cotidianas y dramatización breve.', 'Práctica reflexiva grupal', 'registro_anecdotico', NULL, 0, 0, 3),
      (v_plan_id, 4, '2026-10-05', '2026-10-09', '2026-10-07', 'formativa', 'Sentido de pertenencia y cohesión del grupo', 'Empatía, amistad, solidaridad y trabajo en equipo en el liceo.', 'Dinámicas de integración y metas grupales del año escolar.', 'Seguimiento cooperativo', 'lista_cotejo', NULL, 0, 0, 4),
      (v_plan_id, 5, '2026-10-12', '2026-10-16', '2026-10-14', 'formativa', 'Normas sociales y acuerdos escolares (LOPNNA / CRBV)', 'Deberes y derechos estudiantiles y corresponsabilidad ciudadana.', 'Conversatorio interactivo sobre marco normativo del colegio.', 'Participación en cuaderno', 'registro_descriptivo', NULL, 0, 0, 5),
      (v_plan_id, 6, '2026-10-19', '2026-10-23', '2026-10-21', 'sumativa', 'EVALUACIÓN 1: Identidad, empatía y convivencia', 'Aplicación práctica de autoconocimiento, escucha activa y resolución pacífica.', 'Taller Grupal 1: Elaboración y exposición del "Decálogo de Convivencia y Empatía".', 'Taller Grupal 1: Decálogo de Convivencia', 'escala_estimacion', v_eval1_id, 30, 6, 6),
      (v_plan_id, 7, '2026-10-26', '2026-10-30', '2026-10-28', 'formativa', 'Prevención del acoso escolar y violencia entre pares', 'Violencia verbal, física y ciberacoso; consecuencias y canales de denuncia.', 'Análisis de testimonios y mensajes preventivos para carteleras.', 'Actividad de concienciación', 'lista_cotejo', NULL, 0, 0, 7),
      (v_plan_id, 8, '2026-11-02', '2026-11-06', '2026-11-04', 'sumativa', 'EVALUACIÓN 2: Resolución de conflictos y mediación', 'Análisis crítico de casos sobre convivencia, respeto y mediación.', 'Taller Grupal 2: Resolución de casos prácticos y mesa redonda.', 'Taller Grupal 2: Casos y Mesa Redonda', 'escala_estimacion', v_eval2_id, 30, 6, 8),
      (v_plan_id, 9, '2026-11-09', '2026-11-13', '2026-11-11', 'formativa', 'Ciudadanía, proyecto de vida y toma de decisiones', 'Presión de grupo, metas a mediano plazo y decisiones responsables.', 'Árbol de decisiones personal y diálogo reflexivo guiado.', 'Producción escrita reflexiva', 'registro_descriptivo', NULL, 0, 0, 9),
      (v_plan_id, 10, '2026-11-16', '2026-11-20', '2026-11-18', 'sumativa', 'EVALUACIÓN 3: Campaña escolar por la tolerancia y la paz', 'Difusión de valores, respeto a la diversidad e integración estudiantil.', 'Campaña Grupal y Exposición: "Semana de la Paz y el Buen Trato".', 'Evaluación Sumativa 3: Campaña de la Paz', 'escala_estimacion', v_eval3_id, 30, 6, 10),
      (v_plan_id, 11, '2026-11-23', '2026-11-27', '2026-11-25', 'superacion_6696', 'Superación Pedagógica (Circular 006696) y Rasgos', 'Consolidación de Rasgos Personales (10% = 2 pts) y nivelación.', 'Actividades de Superación Pedagógica Circular 006696.', 'Circular 006696 + Rasgos (2 pts)', 'escala_estimacion', v_rasgos_id, 0, 0, 11),
      (v_plan_id, 12, '2026-11-30', '2026-12-04', '2026-12-02', 'cierre', 'Entrega de Notas y Consejo Pedagógico', 'Consolidación de notas finales del 1er Lapso.', 'Entrega de planillas a Control de Estudios.', 'Entrega de Notas', 'ninguno', NULL, 0, 0, 12),
      (v_plan_id, 13, '2026-12-07', '2026-12-11', '2026-12-09', 'cierre', 'Cierre pedagógico y socialización de logros', 'Entrevista pedagógica de cierre con el grupo guía.', 'Socialización de logros alcanzados.', 'Cierre de Lapso', 'ninguno', NULL, 0, 0, 13),
      (v_plan_id, 14, '2026-12-14', '2026-12-15', '2026-12-14', 'consejo', 'Fin del Primer Momento Pedagógico', 'Entrega de informes a las familias y Consejo Docente.', 'Cierre institucional.', 'Consejo Docente', 'ninguno', NULL, 0, 0, 14);
  END IF;

  -- =========================================================================
  -- 4TO AÑO — COMPUTACIÓN (Martes / Miércoles 1:45 PM a 3:15 PM · G1/G2)
  -- =========================================================================
  SELECT cs.id, cs.class_id, cs.subject_id, cs.teacher_id INTO v_cs
  FROM school.class_subjects cs
  JOIN school.classes c ON c.id = cs.class_id
  JOIN school.grades g ON g.id = c.grade_id
  JOIN school.subjects s ON s.id = cs.subject_id
  WHERE g.name ILIKE '%4to Año%' AND s.name ILIKE '%Computaci%'
  LIMIT 1;

  IF v_cs.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.pedagogical_plans (
      class_subject_id, academic_year_id, moment, area_formacion,
      tema_indispensable, tema_generador, tema_proyecto,
      schedule_label, use_subgroups, subgroup_split_index,
      general_scale_json, traits_scheme, traits_json, created_by
    ) VALUES (
      v_cs.id, v_year_id, 1, 'COMPUTACIÓN (G.C.R.P.)',
      'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
      'LOS SISTEMAS INFORMÁTICOS Y LA EVOLUCIÓN TECNOLÓGICA EN LA SOCIEDAD CONTEMPORÁNEA',
      'SOMOS DEFENSORES DE VIDA',
      'Martes / Miércoles 1:45 PM a 3:15 PM', TRUE, 18,
      v_general_comp, '4x0.5', v_traits_comp, v_admin_id
    ) RETURNING id INTO v_plan_id;

    v_eval1_id := NULL; v_eval2_id := NULL; v_eval3_id := NULL; v_rasgos_id := NULL;
    IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 1, '401001', 'Documento monográfico editorial en Word 2024', 'Monografía Word', 'Taller 1: Monografía digital con portada, estilos, SmartArt e índice', 6, 30, '2026-10-20', TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 2, '401002', 'Infografía Digital en Canva (Arquitectura del PC)', 'Infografía Canva', 'Taller 2: Proyecto de diseño de infografía en Canva (PNG/PDF)', 6, 30, '2026-11-11', TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 3, '401003', 'Presentación Digital y Gestión de Archivos', 'Presentación/Arch.', 'Taller 3: Exposición Canva integrada a Word y casos de gestión de archivos', 6, 30, '2026-11-25', TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 4, '401004', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua de rasgos personales (4 × 0.5 pts)', 2, 10, '2026-12-02', TRUE, v_admin_id) RETURNING id INTO v_rasgos_id;
    END IF;

    INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
      (v_plan_id, 1, '2026-09-14', '2026-09-18', '2026-09-15', 'diagnostico', 'Diagnóstico e inducción al laboratorio', 'Normas de convivencia, uso correcto de equipos y evaluación diagnóstica.', 'Dinámica guiada y prueba diagnóstica digital.', 'Diagnóstico inicial', 'registro_descriptivo', NULL, 0, 0, 1),
      (v_plan_id, 2, '2026-09-21', '2026-09-25', '2026-09-22', 'formativa', 'Historia de la informática y cálculo automatizado', 'Antecedentes históricos de la computación y pioneros.', 'Clase magistral y actividad práctica en libreta.', 'Actividad en libreta', 'lista_cotejo', NULL, 0, 0, 2),
      (v_plan_id, 3, '2026-09-28', '2026-10-02', '2026-09-29', 'formativa', 'Generaciones de computadoras (1ra a 6ta)', 'Evolución tecnológica, portabilidad, IA y computación cuántica.', 'Infografía comparativa y cuadro sinóptico.', 'Cuadro sinóptico', 'escala_estimacion', NULL, 0, 0, 3),
      (v_plan_id, 4, '2026-10-05', '2026-10-09', '2026-10-06', 'formativa', 'Arquitectura general: Hardware y Software', 'Sistemas operativos vs aplicaciones y especificaciones de sistema.', 'Exploración directa de equipos en laboratorio.', 'Taller de reconocimiento', 'lista_cotejo', NULL, 0, 0, 4),
      (v_plan_id, 5, '2026-10-12', '2026-10-16', '2026-10-14', 'formativa', 'Componentes internos y periféricos', 'CPU, placa base, RAM, SSD, fuente de poder y periféricos.', 'Demostración con piezas desensambladas e informe breve.', 'Registro de componentes', 'lista_cotejo', NULL, 0, 0, 5),
      (v_plan_id, 6, '2026-10-19', '2026-10-23', '2026-10-20', 'sumativa', 'EVALUACIÓN 1: Documento monográfico en Word 2024', 'Historia y generaciones con maquetación editorial completa.', 'Informe individual con portada, estilos, SmartArt, tablas e índice.', 'Taller 1: Monografía digital en Word', 'escala_estimacion', v_eval1_id, 30, 6, 6),
      (v_plan_id, 7, '2026-10-26', '2026-10-30', '2026-10-28', 'formativa', 'Archivos informáticos, formatos y unidades', 'Extensiones, rutas, carpetas y unidades Byte–GB.', 'Ejercicio práctico en explorador de archivos.', 'Ejercicio práctico', 'lista_cotejo', NULL, 0, 0, 7),
      (v_plan_id, 8, '2026-11-02', '2026-11-06', '2026-11-04', 'formativa', 'Retroalimentación y taller práctico de diseño', 'Corrección de Evaluación 1 y estructura visual de infografías.', 'Sesión práctica de maquetación visual en Canva.', 'Práctica de diseño', 'lista_cotejo', NULL, 0, 0, 8),
      (v_plan_id, 9, '2026-11-09', '2026-11-13', '2026-11-11', 'sumativa', 'EVALUACIÓN 2: Infografía Digital en Canva', 'Partes internas y periféricos con síntesis visual y rigor técnico.', 'Diseño, alineación y exportación en PNG/PDF en Canva.', 'Taller 2: Infografía en Canva', 'lista_cotejo', v_eval2_id, 30, 6, 9),
      (v_plan_id, 10, '2026-11-16', '2026-11-20', '2026-11-18', 'formativa', 'Gestión avanzada de archivos e integración', 'Clasificación, compresión y vinculación de láminas Canva a Word.', 'Práctica guiada preparatoria en laboratorio.', 'Práctica guiada', 'lista_cotejo', NULL, 0, 0, 10),
      (v_plan_id, 11, '2026-11-23', '2026-11-27', '2026-11-25', 'sumativa', 'EVALUACIÓN 3: Presentación Digital y Gestión de Archivos', 'Casos prácticos de rutas, extensiones, compresión y defensa en Canva.', 'Prueba combinada en máquina y defensa técnica.', 'Taller 3: Presentación y caso práctico', 'escala_estimacion', v_eval3_id, 30, 6, 11),
      (v_plan_id, 12, '2026-11-30', '2026-12-04', '2026-12-02', 'superacion_6696', 'Superación Pedagógica (Circular 006696) y Rasgos', 'Consolidación de Rasgos Personales (10% = 2 pts) y nivelación.', 'Actividades de Superación Circular 006696.', 'Circular 006696 + Rasgos (2 pts)', 'escala_estimacion', v_rasgos_id, 0, 0, 12),
      (v_plan_id, 13, '2026-12-07', '2026-12-11', '2026-12-09', 'cierre', 'Entrega de Notas y Cierre Pedagógico', 'Consolidación de notas finales y socialización de logros.', 'Cierre del 1er Lapso.', 'Entrega de Notas / Cierre', 'ninguno', NULL, 0, 0, 13),
      (v_plan_id, 14, '2026-12-14', '2026-12-15', '2026-12-14', 'consejo', 'Fin del Primer Momento Pedagógico', 'Entrega de informes a las familias y Consejo Docente.', 'Cierre institucional.', 'Consejo Docente', 'ninguno', NULL, 0, 0, 14);
  END IF;

  -- =========================================================================
  -- 5TO AÑO — COMPUTACIÓN (Miércoles 8:55 AM a 11:55 AM · G1/G2)
  -- =========================================================================
  SELECT cs.id, cs.class_id, cs.subject_id, cs.teacher_id INTO v_cs
  FROM school.class_subjects cs
  JOIN school.classes c ON c.id = cs.class_id
  JOIN school.grades g ON g.id = c.grade_id
  JOIN school.subjects s ON s.id = cs.subject_id
  WHERE g.name ILIKE '%5to Año%' AND s.name ILIKE '%Computaci%'
  LIMIT 1;

  IF v_cs.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE
  ) THEN
    INSERT INTO school.pedagogical_plans (
      class_subject_id, academic_year_id, moment, area_formacion,
      tema_indispensable, tema_generador, tema_proyecto,
      schedule_label, use_subgroups, subgroup_split_index,
      general_scale_json, traits_scheme, traits_json, created_by
    ) VALUES (
      v_cs.id, v_year_id, 1, 'COMPUTACIÓN (G.C.R.P.)',
      'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
      'LOS SISTEMAS INFORMÁTICOS Y LA EVOLUCIÓN TECNOLÓGICA EN LA SOCIEDAD CONTEMPORÁNEA',
      'SOMOS DEFENSORES DE VIDA',
      'Miércoles 8:55 AM a 11:55 AM', TRUE, 16,
      v_general_comp, '4x0.5', v_traits_comp, v_admin_id
    ) RETURNING id INTO v_plan_id;

    v_eval1_id := NULL; v_eval2_id := NULL; v_eval3_id := NULL; v_rasgos_id := NULL;
    IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE) THEN
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 1, '501001', 'Documento monográfico editorial en Word 2024', 'Monografía Word', 'Taller 1: Monografía digital con portada, estilos, SmartArt e índice', 6, 30, '2026-10-21', TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 2, '501002', 'Infografía Digital en Canva (Arquitectura del PC)', 'Infografía Canva', 'Taller 2: Proyecto de diseño de infografía en Canva (PNG/PDF)', 6, 30, '2026-11-11', TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 3, '501003', 'Presentación Digital en Canva y Gestión de Archivos', 'Presentación/Arch.', 'Taller 3: Exposición interactiva en Canva integrada a informe Word', 6, 30, '2026-11-25', TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
      INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
      VALUES (v_cs.id, v_year_id, 1, 4, '501004', 'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua de rasgos personales (4 × 0.5 pts)', 2, 10, '2026-12-02', TRUE, v_admin_id) RETURNING id INTO v_rasgos_id;
    END IF;

    INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
      (v_plan_id, 1, '2026-09-14', '2026-09-18', '2026-09-16', 'diagnostico', 'Diagnóstico e inducción al laboratorio', 'Normas de convivencia, uso de equipos y diagnóstico previo.', 'Prueba diagnóstica digital y entrega de planificación.', 'Diagnóstico inicial', 'registro_descriptivo', NULL, 0, 0, 1),
      (v_plan_id, 2, '2026-09-21', '2026-09-25', '2026-09-23', 'formativa', 'Historia de la informática y cálculo automatizado', 'Antecedentes históricos de la computación.', 'Clase magistral y actividad en libreta.', 'Actividad en libreta', 'lista_cotejo', NULL, 0, 0, 2),
      (v_plan_id, 3, '2026-09-28', '2026-10-02', '2026-09-30', 'formativa', 'Generaciones de computadoras (1ra a 6ta)', 'Hardware, redes, IA y computación cuántica.', 'Cuadro sinóptico e introducción a Word.', 'Cuadro sinóptico', 'escala_estimacion', NULL, 0, 0, 3),
      (v_plan_id, 4, '2026-10-05', '2026-10-09', '2026-10-07', 'formativa', 'Arquitectura general: Hardware y Software', 'Sistemas operativos y software de aplicación.', 'Exploración directa de equipos en laboratorio.', 'Taller de reconocimiento', 'lista_cotejo', NULL, 0, 0, 4),
      (v_plan_id, 5, '2026-10-12', '2026-10-16', '2026-10-14', 'formativa', 'Componentes internos y periféricos', 'CPU, placa base, RAM, SSD, fuente de poder y periféricos.', 'Soporte visual con piezas físicas e informe breve.', 'Registro de componentes', 'lista_cotejo', NULL, 0, 0, 5),
      (v_plan_id, 6, '2026-10-19', '2026-10-23', '2026-10-21', 'sumativa', 'EVALUACIÓN 1: Documento monográfico en Word 2024', 'Historia y generaciones tecnológicas con maquetación editorial.', 'Informe en Word con portada, estilos, SmartArt, tablas e índice.', 'Taller 1: Monografía digital en Word', 'escala_estimacion', v_eval1_id, 30, 6, 6),
      (v_plan_id, 7, '2026-10-26', '2026-10-30', '2026-10-28', 'formativa', 'Archivos informáticos, formatos y unidades', 'Extensiones, rutas, directorios y unidades de medida.', 'Ejercicio práctico en explorador de archivos.', 'Ejercicio práctico', 'lista_cotejo', NULL, 0, 0, 7),
      (v_plan_id, 8, '2026-11-02', '2026-11-06', '2026-11-04', 'formativa', 'Integración de contenidos y preparación evaluativa', 'Repaso integral y revisión de borradores.', 'Simulación de taller y preparación de rúbricas.', 'Revisión preparatoria', 'ninguno', NULL, 0, 0, 8),
      (v_plan_id, 9, '2026-11-09', '2026-11-13', '2026-11-11', 'sumativa', 'EVALUACIÓN 2: Infografía Digital en Canva', 'Componentes internos y periféricos con rigor técnico.', 'Diseño, alineación y exportación PNG/PDF en Canva.', 'Taller 2: Infografía en Canva', 'lista_cotejo', v_eval2_id, 30, 6, 9),
      (v_plan_id, 10, '2026-11-16', '2026-11-20', '2026-11-18', 'formativa', 'Retroalimentación y taller práctico de diseño', 'Práctica avanzada de gestión de archivos y maquetación.', 'Sesión práctica preparatoria.', 'Práctica de diseño', 'lista_cotejo', NULL, 0, 0, 10),
      (v_plan_id, 11, '2026-11-23', '2026-11-27', '2026-11-25', 'sumativa', 'EVALUACIÓN 3: Presentación Digital en Canva y Archivos', 'Exposición interactiva en Canva integrada a Word y casos de archivos.', 'Prueba combinada en máquina y defensa técnica.', 'Taller 3: Presentación y caso práctico', 'escala_estimacion', v_eval3_id, 30, 6, 11),
      (v_plan_id, 12, '2026-11-30', '2026-12-04', '2026-12-02', 'superacion_6696', 'Superación Pedagógica (Circular 006696) y Rasgos', 'Rasgos Personales (10% = 2 pts) y nivelación de actividades pendientes.', 'Aplicación de actividades Circular 006696.', 'Circular 006696 + Rasgos (2 pts)', 'escala_estimacion', v_rasgos_id, 0, 0, 12),
      (v_plan_id, 13, '2026-12-07', '2026-12-11', '2026-12-09', 'cierre', 'Entrega de Notas y Cierre Pedagógico', 'Consolidación de notas finales y socialización de logros.', 'Cierre del 1er Lapso.', 'Entrega de Notas / Cierre', 'ninguno', NULL, 0, 0, 13),
      (v_plan_id, 14, '2026-12-14', '2026-12-15', '2026-12-14', 'consejo', 'Fin del Primer Momento Pedagógico', 'Entrega de informes a las familias y Consejo Docente.', 'Cierre institucional.', 'Consejo Docente', 'ninguno', NULL, 0, 0, 14);
  END IF;
END $$;
