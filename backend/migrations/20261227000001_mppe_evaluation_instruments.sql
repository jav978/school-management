-- Migration: MPPE Venezuela Evaluation Instruments & Institutional Templates
-- Managed by Control de Estudios / Admin; selectable & printable by Teachers (Individual / Grupal)

CREATE TABLE IF NOT EXISTS school.evaluation_instrument_templates (
  id SERIAL PRIMARY KEY,
  code VARCHAR(60) UNIQUE NOT NULL,
  name VARCHAR(160) NOT NULL,
  instrument_type VARCHAR(40) NOT NULL,
  evaluation_type VARCHAR(60) NOT NULL,
  education_level VARCHAR(30) NOT NULL DEFAULT 'todos',
  grading_scale VARCHAR(30) NOT NULL DEFAULT 'cuantitativa_20',
  default_max_points NUMERIC(5,2) NOT NULL DEFAULT 20,
  supports_group BOOLEAN NOT NULL DEFAULT true,
  description TEXT,
  scale_labels_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  criteria_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_system BOOLEAN NOT NULL DEFAULT true,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_by INTEGER REFERENCES school.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  deleted_by INTEGER REFERENCES school.users(id),
  is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_eval_instr_tpl_type ON school.evaluation_instrument_templates(instrument_type, evaluation_type);
CREATE INDEX IF NOT EXISTS idx_eval_instr_tpl_level ON school.evaluation_instrument_templates(education_level, status);

CREATE TABLE IF NOT EXISTS school.evaluation_instruments (
  id SERIAL PRIMARY KEY,
  template_id INTEGER REFERENCES school.evaluation_instrument_templates(id),
  teacher_id INTEGER REFERENCES school.teachers(id),
  class_subject_id INTEGER REFERENCES school.class_subjects(id),
  class_id INTEGER REFERENCES school.classes(id),
  subject_id INTEGER REFERENCES school.subjects(id),
  term_label VARCHAR(40) NOT NULL DEFAULT '1er Momento',
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026-2027',
  title VARCHAR(200) NOT NULL,
  topic TEXT,
  evaluation_date DATE,
  instrument_type VARCHAR(40) NOT NULL,
  evaluation_type VARCHAR(60) NOT NULL,
  education_level VARCHAR(30) NOT NULL DEFAULT 'media_general',
  grading_scale VARCHAR(30) NOT NULL DEFAULT 'cuantitativa_20',
  max_points NUMERIC(5,2) NOT NULL DEFAULT 20,
  work_mode VARCHAR(20) NOT NULL DEFAULT 'individual',
  group_size INTEGER DEFAULT 1,
  groups_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  scale_labels_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  criteria_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  instructions TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_by INTEGER REFERENCES school.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  deleted_by INTEGER REFERENCES school.users(id),
  is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_eval_instr_teacher ON school.evaluation_instruments(teacher_id, is_deleted);
CREATE INDEX IF NOT EXISTS idx_eval_instr_cs ON school.evaluation_instruments(class_subject_id, is_deleted);

-- Seed 14 Official MPPE Venezuela Institutional Templates (Idempotent)
INSERT INTO school.evaluation_instrument_templates
  (code, name, instrument_type, evaluation_type, education_level, grading_scale, default_max_points, supports_group, description, scale_labels_json, criteria_json, is_system)
VALUES
  (
    'MPPE-INFOGRAFIA-RUB',
    'Rúbrica Analítica — Infografía',
    'rubrica_analitica',
    'infografia',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Evalúa capacidad de síntesis, jerarquía visual, coherencia texto-imagen, ortografía y originalidad en infografías físicas o digitales.',
    '["Sobresaliente (4)", "Satisfactorio (3)", "En Proceso (2)", "Inicial (1)"]'::jsonb,
    '[
      {"id":"c1","label":"Síntesis y pertinencia del contenido","points":5,"selected":true,"levels":["Resume con precisión los conceptos clave sin omitir ideas centrales.","Incluye la mayoría de las ideas clave con buena precisión.","Presenta ideas parciales o con exceso de texto sin sintetizar.","Contenido incompleto o desconectado del tema asignado."]},
      {"id":"c2","label":"Jerarquía visual, diseño y diagramación","points":4,"selected":true,"levels":["Composición limpia, lectura fluida y contraste impecable.","Diseño ordenado y legible con leves mejoras de espacio.","Distribución saturada o jerarquía poco clara.","Desorganizado y difícil de leer."]},
      {"id":"c3","label":"Coherencia entre imágenes, gráficos y texto","points":4,"selected":true,"levels":["Los recursos visuales refuerzan y explican el contenido.","Imágenes pertinentes y bien integradas.","Algunos gráficos son decorativos sin relación clara.","Ausencia de apoyos visuales o irrelevantes."]},
      {"id":"c4","label":"Ortografía, redacción y gramática","points":4,"selected":true,"levels":["Sin errores ortográficos ni de redacción.","De 1 a 2 errores menores que no afectan comprensión.","De 3 a 5 errores ortográficos frecuentes.","Más de 5 errores que dificultan la lectura."]},
      {"id":"c5","label":"Creatividad, fuentes y puntualidad en la entrega","points":3,"selected":true,"levels":["Propuesta original, cita fuentes y entrega puntual.","Buen aporte creativo y entrega a tiempo.","Originalidad básica o sin referencias.","Copia literal o entrega fuera de plazo sin justificación."]}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-EXPOSICION-ESC',
    'Escala de Estimación — Exposición / Presentación Oral',
    'escala_estimacion',
    'exposicion',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Valora el dominio conceptual, la expresión oral, los recursos visuales de apoyo, la postura y el desempeño grupal o individual.',
    '["Excelente", "Bueno", "Regular", "Requiere Apoyo"]'::jsonb,
    '[
      {"id":"c1","label":"Dominio y seguridad en el tema expuesto","points":6,"selected":true},
      {"id":"c2","label":"Claridad, tono de voz, dicción y vocabulario técnico","points":4,"selected":true},
      {"id":"c3","label":"Calidad del recurso de apoyo (lámina, diapositivas o pizarra)","points":4,"selected":true},
      {"id":"c4","label":"Organización lógica, manejo del tiempo y postura corporal","points":3,"selected":true},
      {"id":"c5","label":"Capacidad para responder preguntas y cohesión del equipo","points":3,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-MAQUETA-RUB',
    'Rúbrica Analítica — Maqueta / Modelo Tridimensional',
    'rubrica_analitica',
    'maqueta',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Instrumento para evaluar fidelidad conceptual, aprovechamiento de materiales, pulcritud constructiva, leyenda y defensa oral.',
    '["Consolidado / Excelente (4)", "Satisfactorio (3)", "En Proceso (2)", "Iniciado (1)"]'::jsonb,
    '[
      {"id":"c1","label":"Fidelidad científica / conceptual y proporción","points":6,"selected":true,"levels":["Representa con total exactitud todos los componentes solicitados.","Representa la mayoría de los elementos con buena proporción.","Omite partes importantes o presenta desproporciones.","No corresponde al modelo solicitado."]},
      {"id":"c2","label":"Creatividad y aprovechamiento de materiales (reciclables/didácticos)","points":4,"selected":true,"levels":["Uso ingenioso, sostenible y muy bien adaptado de materiales.","Buena selección de materiales acordes al modelo.","Materiales básicos con poco aprovechamiento.","Materiales improvisados o inadecuados."]},
      {"id":"c3","label":"Acabado, estabilidad estructural y pulcritud","points":4,"selected":true,"levels":["Acabado limpio, firme y visualmente sobresaliente.","Buen acabado general con mínimos detalles.","Presenta piezas flojas o manchas visibles.","Inestable y con descuido evidente."]},
      {"id":"c4","label":"Identificación, rotulado y leyenda explicativa","points":3,"selected":true,"levels":["Todas las partes correctamente rotuladas y legibles.","Rotulado casi completo con buena legibilidad.","Etiquetas incompletas o con errores.","Sin rotulado ni identificación."]},
      {"id":"c5","label":"Defensa oral y explicación del funcionamiento","points":3,"selected":true,"levels":["Explica con fluidez y dominio cada componente.","Explica adecuadamente el modelo.","Explicación memorizada o incompleta.","No logra explicar la maqueta construida."]}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-CUADRO-COMP-LC',
    'Lista de Cotejo — Cuadro Comparativo',
    'lista_cotejo',
    'cuadro_comparativo',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Verifica de forma objetiva la presencia de variables de comparación, exactitud de semejanzas y diferencias, síntesis y ortografía.',
    '["Sí / Logrado", "No / No Logrado"]'::jsonb,
    '[
      {"id":"c1","label":"Identifica correctamente todos los elementos o conceptos a comparar","points":4,"selected":true},
      {"id":"c2","label":"Establece parámetros o criterios claros de comparación","points":4,"selected":true},
      {"id":"c3","label":"Señala semejanzas y diferencias con precisión conceptual","points":5,"selected":true},
      {"id":"c4","label":"Redacta ideas sintetizadas y coherentes en cada casilla","points":4,"selected":true},
      {"id":"c5","label":"Presenta buena ortografía, pulcritud y estructura tabular ordenada","points":3,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-CUADERNO-LC',
    'Lista de Cotejo — Revisión de Cuaderno / Portafolio',
    'lista_cotejo',
    'cuaderno',
    'todos',
    'cuantitativa_20',
    20,
    false,
    'Evalúa el seguimiento continuo de actividades en clase, fechas, márgenes, caligrafía, ortografía y responsabilidad individual.',
    '["Sí / Cumple", "No / Incumple"]'::jsonb,
    '[
      {"id":"c1","label":"Mantiene el cuaderno completo con todos los temas y actividades al día","points":5,"selected":true},
      {"id":"c2","label":"Incluye membrete, fecha, título y márgenes reglamentarios","points":3,"selected":true},
      {"id":"c3","label":"Demuestra orden, pulcritud, letra legible y buen cuidado del cuaderno","points":4,"selected":true},
      {"id":"c4","label":"Aplica correcciones indicadas por el docente y buena ortografía","points":4,"selected":true},
      {"id":"c5","label":"Cumple puntualmente con las tareas asignadas para el hogar","points":4,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-MAPA-MENTAL-ESC',
    'Escala de Estimación — Mapa Mental / Conceptual',
    'escala_estimacion',
    'mapa_mental',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Evalúa jerarquización de conceptos, palabras de enlace, síntesis visual y comprensión global del tema.',
    '["Excelente", "Bueno", "Regular", "Mejorable"]'::jsonb,
    '[
      {"id":"c1","label":"Idea o concepto central claramente definido y destacado","points":4,"selected":true},
      {"id":"c2","label":"Jerarquización lógica de ramas primarias y secundarias","points":5,"selected":true},
      {"id":"c3","label":"Uso pertinente de palabras clave, conectores o símbolos","points":5,"selected":true},
      {"id":"c4","label":"Armonía visual, color y legibilidad","points":3,"selected":true},
      {"id":"c5","label":"Ortografía correcta y entrega puntual","points":3,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-TALLER-LAB-LC',
    'Lista de Cotejo — Taller Práctico / Laboratorio',
    'lista_cotejo',
    'taller_practico',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Ideal para prácticas de Computación, Biología, Química, Física y Matemática: verifica procedimiento, uso de equipos y resultados.',
    '["Sí / Evidenciado", "No / Pendiente"]'::jsonb,
    '[
      {"id":"c1","label":"Sigue paso a paso las instrucciones y normas del laboratorio/taller","points":4,"selected":true},
      {"id":"c2","label":"Utiliza adecuadamente las herramientas, software o instrumentos","points":5,"selected":true},
      {"id":"c3","label":"Resuelve correctamente los ejercicios o práctica planteada","points":6,"selected":true},
      {"id":"c4","label":"Mantiene disciplina, orden y resguardo del puesto de trabajo","points":2,"selected":true},
      {"id":"c5","label":"Entrega el producto/informe final completo dentro del bloque asignado","points":3,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-ENSAYO-RUB',
    'Rúbrica Analítica — Trabajo Escrito / Ensayo / Informe',
    'rubrica_analitica',
    'trabajo_escrito',
    'media_general',
    'cuantitativa_20',
    20,
    true,
    'Instrumento para Educación Media General: evalúa estructura formal, profundidad investigativa, análisis crítico, redacción y citas.',
    '["Sobresaliente (4)", "Satisfactorio (3)", "Básico (2)", "Inicial (1)"]'::jsonb,
    '[
      {"id":"c1","label":"Estructura formal (portada, introducción, desarrollo, conclusión)","points":3,"selected":true,"levels":["Cumple impecablemente cada sección requerida.","Incluye todas las secciones con leves detalles de formato.","Omite una sección estructural importante.","Carece de estructura formal."]},
      {"id":"c2","label":"Profundidad conceptual y sustento investigativo","points":6,"selected":true,"levels":["Aborda el tema con rigor, análisis propio y ejemplos pertinentes.","Desarrollo correcto con buena base teórica.","Desarrollo superficial o meramente descriptivo.","Contenido erróneo o copiado sin análisis."]},
      {"id":"c3","label":"Coherencia argumentativa y pensamiento crítico","points":5,"selected":true,"levels":["Argumentos sólidos, hilados y con postura fundamentada.","Ideas claras con buena continuidad lógica.","Saltos lógicos o argumentos débiles.","Ideas inconexas."]},
      {"id":"c4","label":"Redacción, vocabulario académico y ortografía","points":3,"selected":true,"levels":["Redacción fluida y sin errores ortográficos.","Redacción clara con 1–2 errores leves.","Errores frecuentes de puntuación u ortografía.","Redacción confusa con múltiples faltas."]},
      {"id":"c5","label":"Referencias bibliográficas y presentación","points":3,"selected":true,"levels":["Fuentes confiables debidamente citadas y presentación pulcra.","Incluye fuentes básicas y buena presentación.","Referencias incompletas.","Sin referencias bibliográficas."]}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-DEBATE-HOL',
    'Rúbrica Holística — Debate / Mesa Redonda / Dramatización',
    'rubrica_holistica',
    'debate_dramatizacion',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Evaluación global de expresión argumentativa, respeto al turno de palabra, desenvolvimiento escénico y trabajo colaborativo.',
    '["Nivel 4 — Destacado (18-20)", "Nivel 3 — Competente (15-17)", "Nivel 2 — En Desarrollo (11-14)", "Nivel 1 — Inicial (1-10)"]'::jsonb,
    '[
      {"id":"c1","label":"Argumentación sustentada y pertinencia de los aportes","points":6,"selected":true},
      {"id":"c2","label":"Expresión verbal, lenguaje corporal y seguridad escénica","points":5,"selected":true},
      {"id":"c3","label":"Escucha activa, respeto a opiniones contrarias y normas de convivencia","points":4,"selected":true},
      {"id":"c4","label":"Coordinación, roles definidos y cooperación del equipo","points":5,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-PROYECTO-PA-RUB',
    'Rúbrica Analítica — Proyecto de Aprendizaje (PA) / Socioproductivo',
    'rubrica_analitica',
    'proyecto_aprendizaje',
    'todos',
    'cuantitativa_20',
    20,
    true,
    'Alineado con la metodología MPPE de Proyectos de Aprendizaje en Primaria y Media General.',
    '["Consolidado (4)", "Avanzado (3)", "En Proceso (2)", "Iniciado (1)"]'::jsonb,
    '[
      {"id":"c1","label":"Formulación del propósito y pertinencia con el entorno escolar","points":4,"selected":true,"levels":["Propósito claro, contextualizado y altamente relevante.","Propósito claro y acorde al tema.","Propósito ambiguo o poco delimitado.","Sin propósito definido."]},
      {"id":"c2","label":"Ejecución planificada y registro de evidencias","points":5,"selected":true,"levels":["Cumple cada fase con evidencias documentadas completas.","Cumple la mayoría de las fases con buen registro.","Avances irregulares o evidencias escasas.","Sin seguimiento ni evidencias."]},
      {"id":"c3","label":"Calidad del producto final integrador","points":6,"selected":true,"levels":["Producto sólido, creativo y plenamente funcional.","Buen producto con detalles menores.","Producto parcial o poco acabado.","Producto incompleto."]},
      {"id":"c4","label":"Socialización, defensa y trabajo colaborativo","points":5,"selected":true,"levels":["Socialización sobresaliente con participación equitativa.","Buena defensa y colaboración.","Participación desigual en el equipo.","No logra sustentar el proyecto."]}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-PRIMARIA-CPI-ESC',
    'Escala de Estimación Cualitativa MPPE (C / P / I) — Educación Primaria e Inicial',
    'escala_estimacion',
    'lectura_produccion',
    'primaria',
    'cualitativa_cpi',
    20,
    false,
    'Instrumento cualitativo oficial MPPE para Educación Inicial y Primaria (1er a 6to Grado): Consolidado (C), En Proceso (P), Iniciado (I).',
    '["C — Consolidado", "P — En Proceso", "I — Iniciado", "NE — No Evidenciado"]'::jsonb,
    '[
      {"id":"c1","label":"Comprende instrucciones orales y escritas acordes a su grado","points":0,"selected":true},
      {"id":"c2","label":"Realiza lectura fluida con entonación y comprensión de textos","points":0,"selected":true},
      {"id":"c3","label":"Produce textos coherentes respetando trazado, márgenes y signos","points":0,"selected":true},
      {"id":"c4","label":"Aplica nociones lógico-matemáticas en situaciones cotidianas","points":0,"selected":true},
      {"id":"c5","label":"Participa con respeto, autonomía y hábitos de trabajo en el aula","points":0,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-PRIMARIA-OBS',
    'Guía de Observación / Registro Descriptivo MPPE — Inicial y Primaria',
    'guia_observacion',
    'observacion_aula',
    'inicial',
    'cualitativa_cpi',
    20,
    true,
    'Registro sistemático de competencias, habilidades socioemocionales, motricidad y hábitos diarios en Educación Inicial y Primaria.',
    '["C — Consolidado", "P — En Proceso", "I — Iniciado"]'::jsonb,
    '[
      {"id":"c1","label":"Interacción social, cooperación y respeto de normas de grupo","points":0,"selected":true},
      {"id":"c2","label":"Expresión oral, vocabulario y comunicación de ideas y emociones","points":0,"selected":true},
      {"id":"c3","label":"Motricidad fina y gruesa en actividades lúdicas y gráficas","points":0,"selected":true},
      {"id":"c4","label":"Atención, seguimiento de rutinas y autonomía personal","points":0,"selected":true},
      {"id":"c5","label":"Curiosidad, creatividad y resolución de pequeños retos","points":0,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-EXAMEN-ABIERTO',
    'Tabla de Especificaciones — Examen Escrito Abierto (Desarrollo)',
    'prueba_escrita',
    'examen_abierto',
    'media_general',
    'cuantitativa_20',
    20,
    false,
    'Estructura de corrección objetiva para pruebas escritas de desarrollo/ensayo abierto (sin instrumento de observación externo, define peso por pregunta).',
    '["Puntuación Obtenida / Máxima"]'::jsonb,
    '[
      {"id":"c1","label":"Ítem 1 — Pregunta de análisis conceptual y definición propia","points":5,"selected":true},
      {"id":"c2","label":"Ítem 2 — Resolución de problema aplicado o estudio de caso","points":6,"selected":true},
      {"id":"c3","label":"Ítem 3 — Argumentación comparativa y fundamentación teórica","points":5,"selected":true},
      {"id":"c4","label":"Ítem 4 — Síntesis crítica, redacción y uso de terminología","points":4,"selected":true}
    ]'::jsonb,
    true
  ),
  (
    'MPPE-EXAMEN-MIXTO',
    'Tabla de Especificaciones — Examen Escrito Mixto (Objetivo + Desarrollo)',
    'prueba_escrita',
    'examen_mixto',
    'todos',
    'cuantitativa_20',
    20,
    false,
    'Clave de corrección MPPE para pruebas escritas mixtas: combina parte objetiva (selección simple, V/F, completación) con desarrollo o resolución práctica.',
    '["Puntuación Obtenida / Máxima"]'::jsonb,
    '[
      {"id":"c1","label":"Parte I — Selección simple / Verdadero y Falso (conocimiento base)","points":5,"selected":true},
      {"id":"c2","label":"Parte II — Completación / Pareo de conceptos clave","points":4,"selected":true},
      {"id":"c3","label":"Parte III — Preguntas de desarrollo breve o análisis","points":5,"selected":true},
      {"id":"c4","label":"Parte IV — Ejercicios prácticos / Resolución de problemas","points":6,"selected":true}
    ]'::jsonb,
    true
  )
ON CONFLICT (code) DO NOTHING;
