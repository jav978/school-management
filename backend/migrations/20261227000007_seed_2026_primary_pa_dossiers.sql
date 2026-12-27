-- Seed Corrected 1er Momento 2026-2027 Proyectos de Aprendizaje (PA) for Preschool & Primary (Inicial + 1er a 6to Grado)
-- Idempotent: inserts only if no active pedagogical_plan exists for (class_subject_id, moment=1).

DO $$
DECLARE
  v_year_id INTEGER;
  v_admin_id INTEGER;
  v_cs RECORD;
  v_plan_id INTEGER;
  v_g RECORD;
  v_is_paint BOOLEAN;
  v_eval1_id INTEGER;
  v_eval2_id INTEGER;
  v_eval3_id INTEGER;
  v_d1 DATE;
  v_metas_paint JSONB;
  v_metas_hw JSONB;
  v_comp_paint JSONB;
  v_ind_paint JSONB;
  v_comp_hw JSONB;
  v_ind_hw JSONB;
  v_tecnicas JSONB;
  v_instr_list JSONB;
  v_ejes JSONB;
  v_recursos_paint JSONB;
  v_recursos_hw JSONB;
BEGIN
  SELECT id INTO v_year_id FROM school.academic_years ORDER BY is_current DESC, id ASC LIMIT 1;
  SELECT id INTO v_admin_id FROM school.users WHERE role = 'admin' AND is_deleted = FALSE ORDER BY id ASC LIMIT 1;

  v_metas_paint := '[
    "Ubicar y abrir el programa Microsoft Paint",
    "Identificar los componentes básicos de la interfaz de Paint",
    "Dibujar con el lápiz de Paint y cambiar colores",
    "Utilizar el borrador para corregir trazos",
    "Colorear con la brocha, el bote de pintura y el lápiz",
    "Insertar imágenes 2D, 3D y adhesivos en plantillas",
    "Encender y apagar el equipo siguiendo normas del laboratorio",
    "Usar correctamente el ratón (mouse) y el teclado",
    "Guardar su trabajo digital en la carpeta indicada",
    "Reconocer las partes básicas del computador (Hardware y Software)"
  ]'::jsonb;

  v_metas_hw := '[
    "Conocer la historia de la computadora y los elementos básicos del computador",
    "Reconocer los componentes internos: procesador (CPU), placa base, memoria RAM y disco duro",
    "Reconocer los componentes externos: monitor, teclado, ratón y periféricos",
    "Diferenciar el hardware del software y conocer sistemas operativos y aplicaciones",
    "Explicar la interacción entre el hardware y el software",
    "Distinguir dispositivos de entrada, salida y mixtos con ejemplos actuales",
    "Atender y ejecutar las indicaciones del docente en el laboratorio",
    "Encender y apagar correctamente el equipo cuidando la estación de trabajo"
  ]'::jsonb;

  v_comp_paint := '[
    "Conoce la terminología básica del editor gráfico Paint",
    "Aplica herramientas simples de dibujo y coloreo",
    "Selecciona y combina colores y formas geométricas",
    "Integra elementos visuales (2D, 3D y adhesivos)",
    "Comunica ideas visualmente y reconoce el entorno gráfico",
    "Identifica elementos básicos del computador y periféricos",
    "Usa correctamente el ratón (mouse) y el teclado",
    "Atiende y ejecuta instrucciones del docente"
  ]'::jsonb;

  v_ind_paint := '[
    "Ubica y abre el programa Paint de forma autónoma",
    "Identifica la barra de herramientas y paleta de colores",
    "Dibuja figuras simples con lápiz y cambia colores",
    "Utiliza el borrador, la brocha y el relleno de color",
    "Inserta y posiciona imágenes 2D, 3D y adhesivos",
    "Enciende y apaga el equipo respetando las normas",
    "Ubica y guarda sus archivos de dibujo correctamente"
  ]'::jsonb;

  v_comp_hw := '[
    "Conoce hechos principales de la historia de la computadora",
    "Identifica los elementos básicos del computador",
    "Reconoce componentes internos (CPU, placa base, RAM, disco duro) y externos",
    "Diferencia claramente hardware de software",
    "Reconoce sistemas operativos y aplicaciones de uso cotidiano",
    "Comprende la interacción entre hardware y software",
    "Clasifica dispositivos de entrada, salida y mixtos",
    "Usa correctamente el ratón, el teclado y sigue instrucciones"
  ]'::jsonb;

  v_ind_hw := '[
    "Narra hechos relevantes de la historia de la computadora",
    "Nombra componentes internos y externos con su función básica",
    "Diferencia ejemplos reales de hardware y software",
    "Identifica un sistema operativo y aplicaciones comunes",
    "Explica cómo trabajan juntos el hardware y el software",
    "Clasifica dispositivos de entrada, salida o mixtos (USB, impresora, pantalla táctil)",
    "Enciende y apaga el equipo siguiendo las normas de laboratorio"
  ]'::jsonb;

  v_tecnicas := '["Exposición", "Demostración práctica", "Intercambio oral con los estudiantes"]'::jsonb;
  v_instr_list := '["Escala de estimación (C / P / I)", "Registro anecdótico", "Lista de cotejo"]'::jsonb;
  v_ejes := '["Diagnóstico", "Trabajo liberador", "Ambiente y salud integral", "Lenguaje y TIC"]'::jsonb;
  v_recursos_paint := '["Computador", "Microsoft Paint", "Dibujos digitales", "Videos educativos", "Presentaciones PowerPoint", "Proyector", "Cuentos digitales"]'::jsonb;
  v_recursos_hw := '["Computador", "Videos educativos", "Presentaciones PowerPoint", "Plataforma Tomi", "Recursos IA educativa", "Proyector"]'::jsonb;

  FOR v_g IN
    SELECT * FROM (VALUES
      ('Inicial', 'Educación Inicial (Preescolar)', TRUE,  'Lunes (1 bloque 45 min)',  DATE '2026-09-14', 11),
      ('1er Grado', 'Primer Grado',                   TRUE,  'Lunes (1 bloque 45 min)',  DATE '2026-09-14', 20),
      ('2do Grado', 'Segundo Grado',                  TRUE,  'Lunes (1 bloque 45 min)',  DATE '2026-09-14', 19),
      ('3er Grado', 'Tercer Grado',                   TRUE,  'Martes (1 bloque 45 min)', DATE '2026-09-15', 19),
      ('4to Grado', 'Cuarto Grado',                   FALSE, 'Jueves (2 bloques 90 min)',DATE '2026-09-17', 19),
      ('5to Grado', 'Quinto Grado',                   FALSE, 'Jueves (2 bloques 90 min)',DATE '2026-09-17', 20),
      ('6to Grado', 'Sexto Grado',                    FALSE, 'Martes (2 bloques 90 min)',DATE '2026-09-15', 19)
    ) AS t(grade_pattern, grade_title, is_paint, sched_label, first_date, split_idx)
  LOOP
    SELECT cs.id, cs.class_id, cs.subject_id, cs.teacher_id INTO v_cs
    FROM school.class_subjects cs
    JOIN school.classes c ON c.id = cs.class_id
    JOIN school.grades g ON g.id = c.grade_id
    JOIN school.subjects s ON s.id = cs.subject_id
    WHERE g.name ILIKE ('%' || v_g.grade_pattern || '%') AND s.name ILIKE '%Computaci%'
    LIMIT 1;

    IF v_cs.id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM school.pedagogical_plans WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE
    ) THEN
      v_is_paint := v_g.is_paint;
      v_d1 := v_g.first_date;

      INSERT INTO school.pedagogical_plans (
        class_subject_id, academic_year_id, moment, plan_mode, area_formacion,
        proyecto_numero, lema_institucional,
        tema_indispensable, tema_generador, tema_proyecto,
        proposito, metas_json, objetivo_peic,
        recursos_json, ejes_json, competencias_json, indicadores_json, tecnicas_json, instrumentos_list_json,
        schedule_label, use_subgroups, subgroup_split_index,
        created_by
      ) VALUES (
        v_cs.id, v_year_id, 1, 'proyecto_aprendizaje', 'COMPUTACIÓN',
        '1', 'La escuela que queremos comienza contigo: cada gesto, cada idea, cada paso cuenta',
        'CIENCIA, TECNOLOGÍA E INNOVACIÓN PARA EL DESARROLLO PRODUCTIVO',
        CASE WHEN v_is_paint THEN 'EXPLORACIÓN CREATIVA Y EXPRESIÓN DIGITAL EN MICROSOFT PAINT' ELSE 'CONOCIENDO EL COMPUTADOR: HARDWARE, SOFTWARE Y PERIFÉRICOS' END,
        '"Somos defensores de vida" con el Computador dibujamos para Vivir el valor de la Paz',
        'Defender y prevenir la vida mediante el uso creativo, seguro y responsable del computador.',
        CASE WHEN v_is_paint THEN v_metas_paint ELSE v_metas_hw END,
        'Fomentar el uso del computador en artes plásticas digitales y alfabetización tecnológica, estimulando la creatividad y el pensamiento visual.',
        CASE WHEN v_is_paint THEN v_recursos_paint ELSE v_recursos_hw END,
        v_ejes,
        CASE WHEN v_is_paint THEN v_comp_paint ELSE v_comp_hw END,
        CASE WHEN v_is_paint THEN v_ind_paint ELSE v_ind_hw END,
        v_tecnicas, v_instr_list,
        v_g.sched_label, TRUE, v_g.split_idx,
        v_admin_id
      ) RETURNING id INTO v_plan_id;

      -- Sync 3 Qualitative Evaluations (C / P / I) in evaluation_plan_items if empty
      v_eval1_id := NULL; v_eval2_id := NULL; v_eval3_id := NULL;
      IF NOT EXISTS (SELECT 1 FROM school.evaluation_plan_items WHERE class_subject_id = v_cs.id AND moment = 1 AND is_deleted = FALSE) THEN
        IF v_is_paint THEN
          INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
          VALUES (v_cs.id, v_year_id, 1, 1, 'PA1001', 'Apertura de Paint, componentes, lápiz y cambio de colores', 'Paint Básico', 'Evaluación 1: Dibujo guiado de figura simple y reconocimiento de Paint (C/P/I)', 0, 0, v_d1 + 42, TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
          INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
          VALUES (v_cs.id, v_year_id, 1, 2, 'PA1002', 'Uso del borrador, herramientas de coloreo e imágenes 2D', 'Coloreo e Imág. 2D', 'Evaluación 2: Dibujo coloreado con brocha/bote, borrador e imagen 2D (C/P/I)', 0, 0, v_d1 + 56, TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
          INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
          VALUES (v_cs.id, v_year_id, 1, 3, 'PA1003', 'Proyecto final de dibujo: imágenes 3D, adhesivos y guardado', 'Proyecto Paint 3D', 'Evaluación 3: Producción creativa completa integrando todas las herramientas (C/P/I)', 0, 0, v_d1 + 63, TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
        ELSE
          INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
          VALUES (v_cs.id, v_year_id, 1, 1, 'PA2001', 'Historia del computador y componentes internos (CPU, RAM, disco)', 'Historia y Comp. Int.', 'Evaluación 1: Identificación oral y práctica de componentes internos (C/P/I)', 0, 0, v_d1 + 42, TRUE, v_admin_id) RETURNING id INTO v_eval1_id;
          INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
          VALUES (v_cs.id, v_year_id, 1, 2, 'PA2002', 'Componentes externos, periféricos y diferencia Hardware vs Software', 'Hardware y Software', 'Evaluación 2: Clasificación de periféricos, sistemas operativos y aplicaciones (C/P/I)', 0, 0, v_d1 + 56, TRUE, v_admin_id) RETURNING id INTO v_eval2_id;
          INSERT INTO school.evaluation_plan_items (class_subject_id, academic_year_id, moment, slot_index, item_code, topic_competency, short_label, activity_name, max_points, weight_percent, evaluation_date, is_active_in_calc, created_by)
          VALUES (v_cs.id, v_year_id, 1, 3, 'PA2003', 'Interacción Hardware/Software y dispositivos de entrada y salida', 'Disp. Entrada/Salida', 'Evaluación 3: Clasificación de dispositivos de entrada, salida y mixtos (C/P/I)', 0, 0, v_d1 + 63, TRUE, v_admin_id) RETURNING id INTO v_eval3_id;
        END IF;
      END IF;

      -- 13 Structured Weeks aligned to the real class weekday of each grade
      IF v_is_paint THEN
        INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
          (v_plan_id, 1,  '2026-09-14', '2026-09-18', v_d1 + 0,  'diagnostico', 'Bienvenida, normas del laboratorio e introducción a Paint', 'Encendido y apagado seguro del equipo, normas de uso y entorno inicial de Paint.', '¿Conociendo la herramienta de diseño gráfico Paint? Demostración guiada.', 'Diagnóstico inicial', 'registro_anecdotico', NULL, 0, 0, 1),
          (v_plan_id, 2,  '2026-09-21', '2026-09-25', v_d1 + 7,  'diagnostico', 'Dibujar con el lápiz y cambiar colores', 'Uso del mouse (ratón), trazos con el lápiz de Paint y selección de colores.', '¿Cómo uso el programa Paint? Práctica de figura simple con colores.', 'Observación diagnóstica', 'lista_cotejo', NULL, 0, 0, 2),
          (v_plan_id, 3,  '2026-09-28', '2026-10-02', v_d1 + 14, 'formativa',   'Uso del borrador y corrección de trazos', 'Herramienta borrador, control del pulso con el ratón y limpieza del lienzo.', '¿Qué puedo hacer en Paint? Práctica de dibujo y corrección guiada.', 'Práctica formativa', 'escala_estimacion', NULL, 0, 0, 3),
          (v_plan_id, 4,  '2026-10-05', '2026-10-09', v_d1 + 21, 'formativa',   'Colorear con la brocha y paleta de colores', 'Partes de la pantalla de Paint, selección de pinceles y brochas.', '¿Cuáles son las partes de la pantalla en Paint? Coloreo libre guiado.', 'Práctica formativa', 'escala_estimacion', NULL, 0, 0, 4),
          (v_plan_id, 5,  '2026-10-12', '2026-10-16', v_d1 + 28, 'formativa',   'Rellenar con el bote de pintura y formas', 'Uso del bote de pintura en figuras cerradas y formas geométricas.', '¿Cómo empleo las herramientas de Paint para dibujar y colorear?', 'Práctica formativa', 'lista_cotejo', NULL, 0, 0, 5),
          (v_plan_id, 6,  '2026-10-19', '2026-10-23', v_d1 + 35, 'formativa',   'Elementos básicos del computador y periféricos', 'Monitor, teclado, ratón y dispositivos periféricos básicos.', '¿Qué es una computadora y para qué sirven el teclado, mouse y monitor?', 'Intercambio oral', 'registro_anecdotico', NULL, 0, 0, 6),
          (v_plan_id, 7,  '2026-10-26', '2026-10-30', v_d1 + 42, 'sumativa',    'EVALUACIÓN 1: Conocimientos básicos de Paint', 'Apertura de Paint, identificación de componentes, dibujo con lápiz y colores.', 'Pregunta oral y dibujo de figura simple (casa) cambiando colores.', 'Evaluación Cualitativa 1 (C/P/I)', 'escala_estimacion', v_eval1_id, 0, 0, 7),
          (v_plan_id, 8,  '2026-11-02', '2026-11-06', v_d1 + 49, 'formativa',   'Inserción de imágenes 2D y guardado de dibujos', 'Cómo abrir, insertar imágenes 2D y guardar un dibujo en la carpeta indicada.', '¿Cómo abro y guardo un dibujo? Práctica guiada con imágenes 2D.', 'Práctica formativa', 'lista_cotejo', NULL, 0, 0, 8),
          (v_plan_id, 9,  '2026-11-09', '2026-11-13', v_d1 + 56, 'sumativa',    'EVALUACIÓN 2: Coloreo, borrador e imágenes 2D', 'Uso integrado de brocha, bote de pintura, borrador e inserción de imagen 2D.', 'Dibujo de figura compuesta (árbol y flor 2D) con corrección y coloreo.', 'Evaluación Cualitativa 2 (C/P/I)', 'escala_estimacion', v_eval2_id, 0, 0, 9),
          (v_plan_id, 10, '2026-11-16', '2026-11-20', v_d1 + 63, 'sumativa',    'EVALUACIÓN 3: Proyecto final (imágenes 3D y adhesivos)', 'Integración de herramientas de dibujo, imágenes 3D, adhesivos y guardado.', 'Proyecto final creativo: "Dibujamos para vivir el valor de la Paz".', 'Evaluación Cualitativa 3 (C/P/I)', 'escala_estimacion', v_eval3_id, 0, 0, 10),
          (v_plan_id, 11, '2026-11-23', '2026-11-27', v_d1 + 70, 'formativa',   'Presentación y socialización de proyectos', 'Exposición de dibujos digitales y retroalimentación positiva grupal.', 'Presentación de trabajos de los niños y revisión de logros.', 'Socialización', 'registro_anecdotico', NULL, 0, 0, 11),
          (v_plan_id, 12, '2026-11-30', '2026-12-04', v_d1 + 77, 'formativa',   'Celebración y repaso lúdico del aprendizaje', 'Resumen de habilidades adquiridas y actividades recreativas digitales.', 'Repaso lúdico y consolidación de indicadores.', 'Cierre formativo', 'lista_cotejo', NULL, 0, 0, 12),
          (v_plan_id, 13, '2026-12-07', '2026-12-11', v_d1 + 84, 'cierre',      'Cierre de Proyecto y Entrega de Boletas', 'Cierre pedagógico del Primer Momento y entrega de informes (09–10/12/2026).', 'Socialización de logros con representantes.', 'Entrega de Boletas', 'ninguno', NULL, 0, 0, 13);
      ELSE
        INSERT INTO school.pedagogical_plan_weeks (pedagogical_plan_id, week_number, date_start, date_end, session_date, week_type, referente_teorico, contenido_detallado, actividad_aprendizaje, actividad_evaluativa, instrument_type, plan_item_id, weight_percent, max_points, sort_order) VALUES
          (v_plan_id, 1,  '2026-09-14', '2026-09-18', v_d1 + 0,  'diagnostico', 'Bienvenida, diagnóstico y elementos básicos', 'Qué es un computador, para qué sirve y normas del laboratorio.', '¿Qué es un computador y para qué sirve? Diagnóstico grupal.', 'Diagnóstico inicial', 'registro_anecdotico', NULL, 0, 0, 1),
          (v_plan_id, 2,  '2026-09-21', '2026-09-25', v_d1 + 7,  'diagnostico', 'Historia de la computadora', 'Evolución histórica de las computadoras hasta la actualidad.', '¿Cómo y cuándo se inventó la computadora? Video educativo y diálogo.', 'Intercambio oral', 'lista_cotejo', NULL, 0, 0, 2),
          (v_plan_id, 3,  '2026-09-28', '2026-10-02', v_d1 + 14, 'formativa',   'Componentes internos: CPU y placa base', 'Función del procesador (CPU) y la placa base dentro del computador.', '¿Qué hacen el procesador y la placa base? Presentación visual.', 'Práctica formativa', 'escala_estimacion', NULL, 0, 0, 3),
          (v_plan_id, 4,  '2026-10-05', '2026-10-09', v_d1 + 21, 'formativa',   'Componentes internos: Memoria RAM y disco duro', 'Diferencia entre memoria de trabajo (RAM) y almacenamiento permanente.', '¿Para qué sirven la memoria RAM y el disco duro? Repaso visual.', 'Práctica formativa', 'escala_estimacion', NULL, 0, 0, 4),
          (v_plan_id, 5,  '2026-10-12', '2026-10-16', v_d1 + 28, 'formativa',   'Componentes externos: monitor, teclado y ratón', 'Reconocimiento físico y práctica ergonómica del teclado y el ratón.', '¿Cómo son y cómo se usan el monitor, teclado y ratón? Plataforma Tomi.', 'Demostración práctica', 'lista_cotejo', NULL, 0, 0, 5),
          (v_plan_id, 6,  '2026-10-19', '2026-10-23', v_d1 + 35, 'formativa',   'Periféricos del computador', 'Definición y ejemplos cotidianos de periféricos conectados al PC.', '¿Qué son los periféricos y cuáles conozco? Exploración guiada.', 'Práctica formativa', 'lista_cotejo', NULL, 0, 0, 6),
          (v_plan_id, 7,  '2026-10-26', '2026-10-30', v_d1 + 42, 'sumativa',    'EVALUACIÓN 1: Historia y componentes internos', 'Verificación de historia del computador y función de CPU, placa, RAM y disco.', 'Pregunta oral y relación práctica de componentes internos con su función.', 'Evaluación Cualitativa 1 (C/P/I)', 'escala_estimacion', v_eval1_id, 0, 0, 7),
          (v_plan_id, 8,  '2026-11-02', '2026-11-06', v_d1 + 49, 'formativa',   'Software: sistemas operativos y aplicaciones', 'Diferencia entre Hardware y Software; sistemas operativos y apps.', '¿Qué es un sistema operativo y para qué uso las aplicaciones?', 'Práctica formativa', 'escala_estimacion', NULL, 0, 0, 8),
          (v_plan_id, 9,  '2026-11-09', '2026-11-13', v_d1 + 56, 'sumativa',    'EVALUACIÓN 2: Periféricos, Hardware y Software', 'Diferenciación práctica entre Hardware y Software; sistemas operativos y apps.', 'Clasificación guiada de ejemplos en hardware y software en laboratorio.', 'Evaluación Cualitativa 2 (C/P/I)', 'escala_estimacion', v_eval2_id, 0, 0, 9),
          (v_plan_id, 10, '2026-11-16', '2026-11-20', v_d1 + 63, 'sumativa',    'EVALUACIÓN 3: Interacción y Dispositivos E/S', 'Interacción Hardware/Software y clasificación de dispositivos de entrada/salida/mixtos.', 'Clasificación práctica de impresora, pantalla táctil, USB, redes y casco VR.', 'Evaluación Cualitativa 3 (C/P/I)', 'escala_estimacion', v_eval3_id, 0, 0, 10),
          (v_plan_id, 11, '2026-11-23', '2026-11-27', v_d1 + 70, 'formativa',   'Ejemplos avanzados y refuerzo de dispositivos E/S', 'Consolidación y nivelación pedagógica de indicadores pendientes.', 'Actividades prácticas de refuerzo en laboratorio.', 'Refuerzo formativo', 'lista_cotejo', NULL, 0, 0, 11),
          (v_plan_id, 12, '2026-11-30', '2026-12-04', v_d1 + 77, 'formativa',   'Síntesis e integración del Primer Momento', 'Resumen general sobre el computador y sus aportes creativos.', '¿Qué aprendimos sobre el computador? Socialización grupal.', 'Socialización', 'registro_anecdotico', NULL, 0, 0, 12),
          (v_plan_id, 13, '2026-12-07', '2026-12-11', v_d1 + 84, 'cierre',      'Cierre de Proyecto y Entrega de Boletas', 'Cierre pedagógico del Primer Momento y entrega de informes (09–10/12/2026).', 'Socialización de logros con las familias.', 'Entrega de Boletas', 'ninguno', NULL, 0, 0, 13);
      END IF;
    END IF;
  END LOOP;
END $$;
