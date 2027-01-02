-- Seed 2do Momento 2026-2027 (11 enero – 26 marzo 2027) for all 13 cátedras
-- Idempotent: only inserts when no active plan/items exist for moment = 2.

DO $$
DECLARE
  v_year_id INTEGER;
  v_admin_id INTEGER;
  v_cs_id INTEGER;
  v_plan_id INTEGER;
  v_general_comp JSONB;
  v_general_ori JSONB;
  v_traits_comp JSONB;
  v_traits_ori JSONB;
  v_e1 INTEGER;
  v_e2 INTEGER;
  v_e3 INTEGER;
  v_e4 INTEGER;
  v_e5 INTEGER;
  v_rec RECORD;
BEGIN
  SELECT id INTO v_year_id FROM school.academic_years ORDER BY is_current DESC, id ASC LIMIT 1;
  SELECT id INTO v_admin_id FROM school.users WHERE role = 'admin' AND is_deleted = FALSE ORDER BY id ASC LIMIT 1;

  v_general_comp := '[
    {"criterion":"1. Dominio Conceptual y Contenido","indicator":"Precisión de los datos, conceptos explicados y claridad técnica según el tema.","level_desc":"Identifica y aplica los conceptos técnicos correspondientes al año sin confusiones.","percent":41.67,"points":2.5},
    {"criterion":"2. Aplicación Práctica y Formato","indicator":"Uso correcto de herramientas digitales (presentaciones, hojas de cálculo, búsqueda web y formato).","level_desc":"Maqueta y ejecuta producciones digitales con orden técnico y presentación limpia.","percent":25.00,"points":1.5},
    {"criterion":"3. Seguimiento de Instrucciones","indicator":"Cumplimiento de estructura solicitada, nomenclatura de guardado y extensión pautada.","level_desc":"Sigue íntegramente los pasos y pautas indicadas por el docente en clase.","percent":16.67,"points":1.0},
    {"criterion":"4. Puntualidad y Uso del Laboratorio","indicator":"Entrega dentro de la sesión de clase y uso responsable de la estación de trabajo.","level_desc":"Concluye su práctica en el tiempo pautado y deja su estación en orden.","percent":16.66,"points":1.0}
  ]'::jsonb;

  v_general_ori := '[
    {"criterion":"1. Dominio Conceptual y Reflexión Crítica","indicator":"Comprensión de ciberbullying, dignidad humana, tolerancia y técnicas de estudio.","level_desc":"Argumenta con claridad sobre respeto digital, empatía y hábitos de estudio.","percent":41.67,"points":2.5},
    {"criterion":"2. Producción Colaborativa y Expresión","indicator":"Calidad de los talleres grupales, análisis de casos y exposición oral.","level_desc":"Presenta propuestas creativas, organizadas y con expresión respetuosa.","percent":25.00,"points":1.5},
    {"criterion":"3. Seguimiento de Pautas y Trabajo en Equipo","indicator":"Cumplimiento de roles asignados, escucha activa y organización de recursos.","level_desc":"Coopera activamente con sus compañeros y sigue las pautas metodológicas.","percent":16.67,"points":1.0},
    {"criterion":"4. Puntualidad, Respeto y Participación","indicator":"Entrega oportuna y trato respetuoso durante debates y socializaciones.","level_desc":"Participa de forma asertiva respetando opiniones diversas.","percent":16.66,"points":1.0}
  ]'::jsonb;

  v_traits_comp := '[
    {"label":"Responsabilidad y Puntualidad","description":"Asiste puntualmente a laboratorio, entrega en los lapsos establecidos y porta adecuadamente el uniforme.","points":0.5},
    {"label":"Hábitos de Trabajo y Seguridad","description":"Sigue las normas de convivencia digital, mantiene el orden y cuida los equipos del laboratorio.","points":0.5},
    {"label":"Convivencia, Cortesía y Respeto","description":"Muestra trato respetuoso hacia el docente y sus compañeros y trabaja cooperativamente.","points":0.5},
    {"label":"Participación e Iniciativa","description":"Manifiesta interés activo en las prácticas, formula preguntas pertinentes y demuestra autonomía.","points":0.5}
  ]'::jsonb;

  v_traits_ori := '[
    {"label":"Responsabilidad y Puntualidad","description":"Asiste puntualmente a Orientación, cumple los acuerdos escolares y porta adecuadamente el uniforme.","points":0.5},
    {"label":"Escucha Activa y Empatía","description":"Escucha con atención a sus compañeros, respeta turnos y demuestra empatía.","points":0.5},
    {"label":"Convivencia, Cortesía y Respeto","description":"Promueve el buen trato, evita conductas de acoso o exclusión y cuida el clima del aula.","points":0.5},
    {"label":"Participación e Iniciativa Ciudadana","description":"Aporta ideas constructivas en los debates y demuestra liderazgo positivo.","points":0.5}
  ]'::jsonb;

  -- =========================================================================
  -- A. INICIAL Y PRIMARIA (C/P/I · 4 EVALUACIONES C/U)
  -- =========================================================================
  FOR v_rec IN
    SELECT * FROM (VALUES
      -- cs_id, schedule_label, tema_proyecto,
      -- c1_t, c1_s, c1_a, c2_t, c2_s, c2_a, c3_t, c3_s, c3_a, c4_t, c4_s, c4_a
      (5, 'Lunes', 'SOMOS DEFENSORES DE VIDA: Paint y Dispositivos Periféricos (Inicial)',
       'Normas del laboratorio, encendido y apagado seguro', 'Normas y equipo', 'Observación guiada en laboratorio (C/P/I)',
       'Reconocimiento de partes del computador y periféricos básicos', 'Partes y periféricos', 'Video educativo IA y coloreado guiado en Paint (C/P/I)',
       'Uso del mouse, lápiz, brocha y pote de pintura en Paint', 'Dibujo en Paint', 'Creación de dibujo digital temático sobre periféricos (C/P/I)',
       'Borrador, colores y guardado de dibujo digital con apoyo', 'Cierre en Paint', 'Entrega de proyecto gráfico final en Paint (C/P/I)'),

      (6, 'Lunes', 'SOMOS DEFENSORES DE VIDA: Paint y Periféricos (1er Grado)',
       'Normas de laboratorio, encendido/apagado y cuidado del equipo', 'Normas y cuidado', 'Lista de cotejo y escala de estimación (C/P/I)',
       'Partes principales del computador (monitor, teclado, mouse, CPU)', 'Partes del PC', 'Proyección de video IA y dibujo guiado en Paint (C/P/I)',
       'Periféricos básicos de entrada y salida (dibujo y reconocimiento)', 'Periféricos E/S', 'Coloreado y etiquetado sencillo en Paint (C/P/I)',
       'Integración de formas, colores y guardado de archivo en Paint', 'Proyecto Paint', 'Lámina digital final de periféricos en Paint (C/P/I)'),

      (7, 'Lunes', 'SOMOS DEFENSORES DE VIDA: Paint y Periféricos (2do Grado)',
       'Encendido/apagado autónomo y normas de seguridad digital', 'Seguridad y uso', 'Escala de estimación práctica en laboratorio (C/P/I)',
       'Componentes externos y periféricos de entrada (teclado, mouse, escáner, micrófono)', 'Perif. Entrada', 'Video IA e ilustración práctica en Paint (C/P/I)',
       'Periféricos de salida (monitor, impresora, cornetas) en Paint', 'Perif. Salida', 'Composición gráfica y rotulado con texto en Paint (C/P/I)',
       'Guardado ordenado y presentación del dibujo de periféricos', 'Proyecto Paint', 'Dibujo digital completo con etiquetas y colores (C/P/I)'),

      (8, 'Martes', 'SOMOS DEFENSORES DE VIDA: Paint y Periféricos (3er Grado)',
       'Normas de uso del laboratorio y gestión básica de carpetas', 'Normas y carpetas', 'Práctica guiada con lista de cotejo (C/P/I)',
       'Hardware vs. Software y periféricos de entrada, salida y mixtos', 'Hardware y E/S', 'Video educativo IA y mapa visual en Paint (C/P/I)',
       'Uso creativo de formas, texto, colores y recorte en Paint', 'Herram. Paint', 'Diseño de afiche digital sobre dispositivos periféricos (C/P/I)',
       'Organización, guardado y socialización de producciones digitales', 'Cierre Paint', 'Presentación final de afiche en Paint (C/P/I)'),

      (4, 'Jueves', 'TOMi Digital: El Teclado e Historia de la Computación (4to Grado)',
       'Historia básica de la computación (ábaco a microprocesador)', 'Historia PC', 'Actividad interactiva en TOMi Digital (C/P/I)',
       'Estructura del teclado: teclas alfanuméricas, numéricas y de función', 'Partes Teclado', 'Identificación interactiva y práctica guiada en laboratorio (C/P/I)',
       'Teclas especiales (Enter, Shift, Espacio, Retroceso, Bloq Mayús)', 'Teclas Especiales', 'Taller práctico de digitación y reto en TOMi Digital (C/P/I)',
       'Evaluación integradora: teclado e historia de la computación', 'Reto TOMi Final', 'Quiz gamificado y práctica final en TOMi Digital (C/P/I)'),

      (9, 'Jueves', 'TOMi Digital: El Teclado e Historia de la Computación (5to Grado)',
       'Generaciones de las computadoras e hitos tecnológicos', 'Generaciones PC', 'Quiz y línea de tiempo en TOMi Digital (C/P/I)',
       'Dominio del teclado: zonas, postura y escritura rápida', 'Zonas Teclado', 'Práctica cronometrada en laboratorio y TOMi Digital (C/P/I)',
       'Atajos esenciales de teclado (Ctrl+C, Ctrl+V, Ctrl+Z, Ctrl+S)', 'Atajos Teclado', 'Ejercicio práctico de edición con atajos (C/P/I)',
       'Evaluación integradora en TOMi Digital sobre historia y teclado', 'Reto TOMi Final', 'Evaluación interactiva consolidada en TOMi Digital (C/P/I)'),

      (10, 'Martes', 'TOMi Digital: El Teclado e Historia de la Computación (6to Grado)',
       'Evolución histórica: pioneros, PC modernas e IA', 'Evolución e IA', 'Actividad interactiva y análisis en TOMi Digital (C/P/I)',
       'Teclado completo: combinaciones, símbolos y teclas de navegación', 'Teclado Avanzado', 'Práctica de precisión y símbolos especiales (C/P/I)',
       'Atajos de productividad (copiar, pegar, buscar, guardar, seleccionar todo)', 'Atajos Product.', 'Taller práctico de productividad con teclado (C/P/I)',
       'Evaluación integradora: historia de la computación y dominio del teclado', 'Reto TOMi Final', 'Desafío interactivo final en TOMi Digital (C/P/I)')
    ) AS t(cs_id, schedule_label, tema_proyecto, c1_t, c1_s, c1_a, c2_t, c2_s, c2_a, c3_t, c3_s, c3_a, c4_t, c4_s, c4_a)
  LOOP
    IF EXISTS (SELECT 1 FROM school.class_subjects WHERE id = v_rec.cs_id AND is_deleted = FALSE) THEN
      IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND is_deleted = FALSE) THEN
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 1, '20' || v_rec.cs_id || '01', v_rec.c1_t, v_rec.c1_s, v_rec.c1_a, 0, 0, '2027-01-29', TRUE, v_admin_id) RETURNING id INTO v_e1;
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 2, '20' || v_rec.cs_id || '02', v_rec.c2_t, v_rec.c2_s, v_rec.c2_a, 0, 0, '2027-02-19', TRUE, v_admin_id) RETURNING id INTO v_e2;
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 3, '20' || v_rec.cs_id || '03', v_rec.c3_t, v_rec.c3_s, v_rec.c3_a, 0, 0, '2027-03-05', TRUE, v_admin_id) RETURNING id INTO v_e3;
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 4, '20' || v_rec.cs_id || '04', v_rec.c4_t, v_rec.c4_s, v_rec.c4_a, 0, 0, '2027-03-19', TRUE, v_admin_id) RETURNING id INTO v_e4;
      ELSE
        SELECT id INTO v_e1 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 1 AND is_deleted = FALSE LIMIT 1;
        SELECT id INTO v_e2 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 2 AND is_deleted = FALSE LIMIT 1;
        SELECT id INTO v_e3 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 3 AND is_deleted = FALSE LIMIT 1;
        SELECT id INTO v_e4 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 4 AND is_deleted = FALSE LIMIT 1;
      END IF;

      IF NOT EXISTS (SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND is_deleted = FALSE) THEN
        INSERT INTO school.pedagogical_plans (
          class_subject_id, academic_year_id, moment, area_formacion,
          tema_indispensable, tema_generador, tema_proyecto,
          schedule_label, use_subgroups, subgroup_split_index,
          general_scale_json, traits_scheme, traits_json, created_by
        ) VALUES (
          v_rec.cs_id, v_year_id, 2, 'COMPUTACIÓN',
          'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
          CASE WHEN v_rec.cs_id IN (4,9,10) THEN 'EL TECLADO Y LA HISTORIA DE LA COMPUTACIÓN CON TOMI DIGITAL' ELSE 'MICROSOFT PAINT Y DISPOSITIVOS PERIFÉRICOS CON APOYO VISUAL' END,
          v_rec.tema_proyecto,
          v_rec.schedule_label, TRUE, 16,
          v_general_comp, '4x0.5', v_traits_comp, v_admin_id
        ) RETURNING id INTO v_plan_id;

        INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
          (v_plan_id, 1, '2027-01-11', '2027-01-15', '2027-01-11', 'diagnostico', 'Bienvenida 2do Momento y diagnóstico', 'Repaso de normas del laboratorio y diagnóstico de saberes previos.', 'Conversatorio y exploración guiada.', 'Diagnóstico inicial (C/P/I)', 'registro_descriptivo', NULL, 0, 0, 1),
          (v_plan_id, 2, '2027-01-18', '2027-01-22', '2027-01-18', 'formativa', v_rec.c1_t, 'Desarrollo guiado con apoyo visual y práctica en laboratorio.', 'Demostración práctica.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 2),
          (v_plan_id, 3, '2027-01-25', '2027-01-29', '2027-01-29', 'sumativa', 'EVALUACIÓN 1: ' || v_rec.c1_t, 'Consolidación de la primera competencia del 2do Momento.', v_rec.c1_a, v_rec.c1_s, 'escala_estimacion', v_e1, 0, 0, 3),
          (v_plan_id, 4, '2027-02-01', '2027-02-05', '2027-02-01', 'formativa', v_rec.c2_t, 'Introducción y ejercicios prácticos con recursos multimedia.', 'Práctica dirigida en equipos.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 4),
          (v_plan_id, 5, '2027-02-08', '2027-02-12', '2027-02-08', 'formativa', 'Asueto de Carnaval y refuerzo visual', 'Actividades de repaso breve de los conceptos trabajados.', 'Dinámica lúdica de refuerzo.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 5),
          (v_plan_id, 6, '2027-02-15', '2027-02-19', '2027-02-19', 'sumativa', 'EVALUACIÓN 2: ' || v_rec.c2_t, 'Verificación de logro cualitativo (C/P/I).', v_rec.c2_a, v_rec.c2_s, 'escala_estimacion', v_e2, 0, 0, 6),
          (v_plan_id, 7, '2027-02-22', '2027-02-26', '2027-02-22', 'formativa', v_rec.c3_t, 'Ejercicios prácticos progresivos en laboratorio.', 'Trabajo guiado individual y grupal.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 7),
          (v_plan_id, 8, '2027-03-01', '2027-03-05', '2027-03-05', 'sumativa', 'EVALUACIÓN 3: ' || v_rec.c3_t, 'Valoración continua mediante escala de estimación (C/P/I).', v_rec.c3_a, v_rec.c3_s, 'lista_cotejo', v_e3, 0, 0, 8),
          (v_plan_id, 9, '2027-03-08', '2027-03-12', '2027-03-08', 'formativa', 'Integración y preparación de cierre', 'Repaso general de las competencias del 2do Momento.', 'Actividad lúdica de repaso.', 'Práctica preparatoria', 'ninguno', NULL, 0, 0, 9),
          (v_plan_id, 10, '2027-03-15', '2027-03-19', '2027-03-19', 'sumativa', 'EVALUACIÓN 4: ' || v_rec.c4_t, 'Consolidación final cualitativa del 2do Momento (C/P/I).', v_rec.c4_a, v_rec.c4_s, 'escala_estimacion', v_e4, 0, 0, 10),
          (v_plan_id, 11, '2027-03-22', '2027-03-26', '2027-03-26', 'cierre', 'Cierre pedagógico 2do Momento', 'Consolidación de escalas C/P/I, literales MPPE y entrega de informes.', 'Socialización de logros.', 'Cierre de Momento', 'registro_descriptivo', NULL, 0, 0, 11);
      END IF;
    END IF;
  END LOOP;

  -- =========================================================================
  -- B. MEDIA GENERAL (20 PTS / 100% · 5 EVALUACIONES: 25+25+20+20+10%)
  -- =========================================================================
  FOR v_rec IN
    SELECT * FROM (VALUES
      (11, 'COMPUTACIÓN (G.C.R.P.)', 'Lunes 10:15 AM a 1:25 PM', 'POWERPOINT Y BÚSQUEDA EN INTERNET — 2DO MOMENTO', FALSE,
       'Entorno avanzado y navegación en PowerPoint 2024', 'PPT Navegación', 'Taller 1: Estructura y diseño de láminas en PowerPoint (25%)',
       'Búsqueda efectiva de información en Internet y síntesis textual', 'Búsqueda Web', 'Taller 2: Investigación web e inserción de fuentes (25%)',
       'Transiciones, animaciones y multimedia en presentaciones', 'Efectos PPT', 'Evaluación 3: Presentación animada en equipo (20%)',
       'Exportación de presentaciones (PDF/Video) y defensa grupal', 'Exportación PPT', 'Taller 4: Defensa grupal y exportación (20%)',
       'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua en laboratorio (4 × 0.5 pts · 10%)'),

      (12, 'COMPUTACIÓN (G.C.R.P.)', 'Martes 10:15 AM a 1:25 PM', 'DOMINIO DE POWERPOINT E INVESTIGACIÓN DIGITAL — 2DO MOMENTO', FALSE,
       'Diseño de plantillas, patrón de diapositivas y navegación', 'Patrones PPT', 'Taller 1: Plantilla personalizada en PowerPoint (25%)',
       'Búsqueda confiable en Internet, citado básico y curación de texto', 'Búsqueda Web', 'Taller 2: Informe visual con fuentes verificadas (25%)',
       'Animaciones sincronizadas, transiciones y objetos multimedia', 'Animación PPT', 'Evaluación 3: Presentación multimedia interactiva (20%)',
       'Exportación a PDF/MP4 y exposición grupal en laboratorio', 'Export. y Exp.', 'Taller 4: Defensa y exportación de proyecto (20%)',
       'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua en laboratorio (4 × 0.5 pts · 10%)'),

      (13, 'COMPUTACIÓN (G.C.R.P.)', 'Jueves 10:15 AM a 1:25 PM', 'NOCIONES DE MICROSOFT EXCEL — 2DO MOMENTO', FALSE,
       'Interfaz de Excel: libro, hojas, filas, columnas, celdas y formatos', 'Excel Básico', 'Taller 1: Tabla estructurada con formatos y bordes (25%)',
       'Fórmulas aritméticas básicas y operadores (+, -, *, /)', 'Fórmulas', 'Taller 2: Presupuesto escolar con fórmulas en Excel (25%)',
       'Funciones estadísticas básicas (SUMA, PROMEDIO, MAX, MIN)', 'Funciones Bás.', 'Evaluación 3: Planilla de calificaciones automatizada (20%)',
       'Gráficos de barras y circulares e impresión profesional', 'Gráficos Excel', 'Taller 4: Informe gráfico en Excel (20%)',
       'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua en laboratorio (4 × 0.5 pts · 10%)'),

      (14, 'ORIENTACIÓN Y CONVIVENCIA', 'Miércoles 10:15 AM a 11:55 AM', 'CIBERBULLYING, DIGNIDAD HUMANA, TOLERANCIA Y TÉCNICAS DE ESTUDIO', TRUE,
       'Ciberbullying y ciudadanía digital responsable', 'Ciberbullying', 'Taller Grupal 1: Campaña preventiva contra el ciberbullying (25%)',
       'Respeto a la dignidad humana y prevención de la violencia', 'Dignidad Humana', 'Taller Grupal 2: Análisis de casos y derechos humanos (25%)',
       'Tolerancia, empatía y resolución pacífica de conflictos', 'Tolerancia', 'Evaluación 3: Dramatización o foro sobre tolerancia (20%)',
       'Técnicas de estudio: mapas mentales, resúmenes y horario personal', 'Téc. Estudio', 'Taller 4: Portafolio de técnicas de estudio aplicadas (20%)',
       'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua de convivencia y respeto (4 × 0.5 pts · 10%)'),

      (15, 'COMPUTACIÓN (G.C.R.P.)', 'Martes / Miércoles 1:45 PM a 3:15 PM', 'MICROSOFT EXCEL INTERMEDIO — 2DO MOMENTO', FALSE,
       'Referencias relativas, absolutas y fórmulas compuestas', 'Ref. Excel', 'Taller 1: Modelo de cálculo con referencias fijas (25%)',
       'Funciones lógicas y condicionales (SI, CONTAR.SI, SUMAR.SI)', 'Función SI', 'Taller 2: Automatización lógica de datos en Excel (25%)',
       'Validación de datos, formato condicional y filtros avanzados', 'Validación', 'Evaluación 3: Base de datos validada y filtrada (20%)',
       'Gráficos dinámicos, tablas de resumen y exportación PDF', 'Gráficos Avanz.', 'Taller 4: Tablero básico de resultados en Excel (20%)',
       'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua en laboratorio (4 × 0.5 pts · 10%)'),

      (16, 'COMPUTACIÓN (G.C.R.P.)', 'Miércoles 8:55 AM a 11:55 AM', 'MICROSOFT EXCEL APLICADO Y ANÁLISIS DE DATOS — 2DO MOMENTO', FALSE,
       'Fórmulas anidadas, referencias entre hojas y consolidación', 'Excel Avanzado', 'Taller 1: Libro multi-hoja consolidado en Excel (25%)',
       'Funciones de búsqueda y lógicas (BUSCARV/BUSCARX, SI anidado)', 'Búsqueda/SI', 'Taller 2: Sistema de consulta automatizado en Excel (25%)',
       'Tablas dinámicas, segmentación y formato condicional', 'Tablas Dinám.', 'Evaluación 3: Análisis estadístico con tablas dinámicas (20%)',
       'Dashboard ejecutivo en Excel y sustentación práctica', 'Dashboard', 'Taller 4: Proyecto final Excel y defensa (20%)',
       'Rasgos Personales y Formativos (Ser y Convivir)', 'Rasgos MPPE', 'Evaluación continua en laboratorio (4 × 0.5 pts · 10%)')
    ) AS t(cs_id, area_formacion, schedule_label, tema_proyecto, is_ori,
           c1_t, c1_s, c1_a, c2_t, c2_s, c2_a, c3_t, c3_s, c3_a, c4_t, c4_s, c4_a, c5_t, c5_s, c5_a)
  LOOP
    IF EXISTS (SELECT 1 FROM school.class_subjects WHERE id = v_rec.cs_id AND is_deleted = FALSE) THEN
      IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND is_deleted = FALSE) THEN
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 1, '20' || v_rec.cs_id || '01', v_rec.c1_t, v_rec.c1_s, v_rec.c1_a, 5, 25, '2027-01-29', TRUE, v_admin_id) RETURNING id INTO v_e1;
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 2, '20' || v_rec.cs_id || '02', v_rec.c2_t, v_rec.c2_s, v_rec.c2_a, 5, 25, '2027-02-19', TRUE, v_admin_id) RETURNING id INTO v_e2;
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 3, '20' || v_rec.cs_id || '03', v_rec.c3_t, v_rec.c3_s, v_rec.c3_a, 4, 20, '2027-03-05', TRUE, v_admin_id) RETURNING id INTO v_e3;
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 4, '20' || v_rec.cs_id || '04', v_rec.c4_t, v_rec.c4_s, v_rec.c4_a, 4, 20, '2027-03-19', TRUE, v_admin_id) RETURNING id INTO v_e4;
        INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
        VALUES (v_rec.cs_id, v_year_id, 2, 5, '20' || v_rec.cs_id || '05', v_rec.c5_t, v_rec.c5_s, v_rec.c5_a, 2, 10, '2027-03-23', TRUE, v_admin_id) RETURNING id INTO v_e5;
      ELSE
        SELECT id INTO v_e1 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 1 AND is_deleted = FALSE LIMIT 1;
        SELECT id INTO v_e2 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 2 AND is_deleted = FALSE LIMIT 1;
        SELECT id INTO v_e3 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 3 AND is_deleted = FALSE LIMIT 1;
        SELECT id INTO v_e4 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 4 AND is_deleted = FALSE LIMIT 1;
        SELECT id INTO v_e5 FROM school.evaluation_plan_items WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND slot_index = 5 AND is_deleted = FALSE LIMIT 1;
      END IF;

      IF NOT EXISTS (SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_rec.cs_id AND moment = 2 AND is_deleted = FALSE) THEN
        INSERT INTO school.pedagogical_plans (
          class_subject_id, academic_year_id, moment, area_formacion,
          tema_indispensable, tema_generador, tema_proyecto,
          schedule_label, use_subgroups, subgroup_split_index,
          general_scale_json, traits_scheme, traits_json, created_by
        ) VALUES (
          v_rec.cs_id, v_year_id, 2, v_rec.area_formacion,
          CASE WHEN v_rec.is_ori THEN 'CIUDADANÍA, PAZ, IDENTIDAD Y DERECHOS HUMANOS' ELSE 'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO' END,
          v_rec.tema_proyecto,
          'SOMOS DEFENSORES DE VIDA',
          v_rec.schedule_label, TRUE, 19,
          CASE WHEN v_rec.is_ori THEN v_general_ori ELSE v_general_comp END,
          '4x0.5',
          CASE WHEN v_rec.is_ori THEN v_traits_ori ELSE v_traits_comp END,
          v_admin_id
        ) RETURNING id INTO v_plan_id;

        INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
          (v_plan_id, 1, '2027-01-11', '2027-01-15', '2027-01-11', 'diagnostico', 'Inicio 2do Momento y entrega del Plan de Evaluación', 'Presentación de competencias, fechas, ponderaciones (18 pts + 2 pts Rasgos) y normas.', 'Socialización y diagnóstico inicial.', 'Diagnóstico formativo', 'registro_descriptivo', NULL, 0, 0, 1),
          (v_plan_id, 2, '2027-01-18', '2027-01-22', '2027-01-18', 'formativa', v_rec.c1_t, 'Desarrollo teórico-práctico y ejemplos guiados.', 'Clase demostrativa y práctica en aula/laboratorio.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 2),
          (v_plan_id, 3, '2027-01-25', '2027-01-29', '2027-01-29', 'sumativa', 'EVALUACIÓN 1: ' || v_rec.c1_t, 'Evaluación sumativa de la primera unidad (25% / 5 pts).', v_rec.c1_a, v_rec.c1_s, 'escala_estimacion', v_e1, 25, 5, 3),
          (v_plan_id, 4, '2027-02-01', '2027-02-05', '2027-02-01', 'formativa', v_rec.c2_t, 'Ejercicios prácticos progresivos y orientación docente.', 'Práctica individual o en parejas.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 4),
          (v_plan_id, 5, '2027-02-08', '2027-02-12', '2027-02-08', 'formativa', 'Asueto de Carnaval y preparación evaluativa', 'Consolidación de contenidos y despeje de dudas.', 'Repaso dirigido.', 'Práctica formativa', 'ninguno', NULL, 0, 0, 5),
          (v_plan_id, 6, '2027-02-15', '2027-02-19', '2027-02-19', 'sumativa', 'EVALUACIÓN 2: ' || v_rec.c2_t, 'Evaluación sumativa de la segunda unidad (25% / 5 pts).', v_rec.c2_a, v_rec.c2_s, 'lista_cotejo', v_e2, 25, 5, 6),
          (v_plan_id, 7, '2027-02-22', '2027-02-26', '2027-02-22', 'formativa', v_rec.c3_t, 'Desarrollo de ejercicios aplicados y análisis de casos.', 'Taller práctico preparatorio.', 'Práctica guiada', 'ninguno', NULL, 0, 0, 7),
          (v_plan_id, 8, '2027-03-01', '2027-03-05', '2027-03-05', 'sumativa', 'EVALUACIÓN 3: ' || v_rec.c3_t, 'Evaluación sumativa de la tercera unidad (20% / 4 pts).', v_rec.c3_a, v_rec.c3_s, 'escala_estimacion', v_e3, 20, 4, 8),
          (v_plan_id, 9, '2027-03-08', '2027-03-12', '2027-03-08', 'formativa', 'Integración y preparación del proyecto final', 'Asesoría de proyectos y revisión de pautas de evaluación.', 'Simulación y corrección de borradores.', 'Práctica preparatoria', 'ninguno', NULL, 0, 0, 9),
          (v_plan_id, 10, '2027-03-15', '2027-03-19', '2027-03-19', 'sumativa', 'EVALUACIÓN 4: ' || v_rec.c4_t, 'Evaluación sumativa final (20% / 4 pts).', v_rec.c4_a, v_rec.c4_s, 'lista_cotejo', v_e4, 20, 4, 10),
          (v_plan_id, 11, '2027-03-22', '2027-03-26', '2027-03-23', 'cierre', 'Rasgos Personales (10%), Superación 6696 y Cierre de Momento', 'Consolidación de nota final (20 pts = 100%), recuperación Circular 006696 y entrega de notas.', v_rec.c5_a, 'Rasgos (10% = 2 pts) y Cierre', 'escala_estimacion', v_e5, 10, 2, 11);
      END IF;
    END IF;
  END LOOP;
END $$;
