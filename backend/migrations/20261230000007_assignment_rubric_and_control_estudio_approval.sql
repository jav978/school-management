-- Migration: Assignment rubric (escala de estimación), required formats, full 20-question questionnaire
-- for Computación (Dispositivos Periféricos), and Control de Estudios endorsement (visto bueno).
-- Amplify-safe: no BEGIN/COMMIT, idempotent.

ALTER TABLE school.assignments
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(25) NOT NULL DEFAULT 'approved'
    CHECK (approval_status IN ('pending', 'approved')),
  ADD COLUMN IF NOT EXISTS approved_by INTEGER REFERENCES school.users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS required_formats JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS rubric JSONB DEFAULT '[]'::jsonb;

-- Update both Computación "Dispositivos Periféricos" assignments (3er Año & 5to Año)
-- with the complete 20-question questionnaire, mandatory formats (PowerPoint + PDF con membrete),
-- and grading rubric (escala de estimación sobre 20 pts).
UPDATE school.assignments a
SET
  description = 'Investigación guiada sobre Dispositivos Periféricos (entrada, salida, mixtos y almacenamiento). Entregables obligatorios: (1) Presentación en PowerPoint (.pptx) y (2) Cuestionario de 20 preguntas resuelto en PDF con el membrete oficial del colegio. (Próximamente se adjuntará la plantilla modelo).',
  required_formats = '["Presentación PowerPoint (.pptx)", "Cuestionario resuelto en PDF con membrete del colegio"]'::jsonb,
  rubric = '[
    {"criterion": "Cuestionario de 20 preguntas (PDF con membrete y fuentes)", "points": 8, "percent": 40, "scale": "1–8 pts"},
    {"criterion": "Láminas / presentación en PowerPoint (diseño, clasificación e imágenes)", "points": 7, "percent": 35, "scale": "1–7 pts"},
    {"criterion": "Calidad de la investigación técnica y citas bibliográficas", "points": 3, "percent": 15, "scale": "1–3 pts"},
    {"criterion": "Ortografía, presentación, seguimiento de plantilla y puntualidad", "points": 2, "percent": 10, "scale": "1–2 pts"}
  ]'::jsonb,
  instructions = E'ENTREGABLES OBLIGATORIOS:\n• Presentación en PowerPoint (.pptx) — conceptos, clasificación, imágenes y ejemplos reales.\n• Cuestionario de 20 preguntas resuelto en PDF con el membrete del colegio.\n• Incluir fuentes consultadas al final.\n\nCUESTIONARIO DE 20 PREGUNTAS — DISPOSITIVOS PERIFÉRICOS:\n\nBloque A · Conceptos y Clasificación\n1. ¿Qué es un dispositivo periférico y cuál es su función principal dentro de un sistema informático?\n2. ¿Cómo se clasifican los dispositivos periféricos según el flujo de información?\n3. Define qué son los periféricos de entrada y menciona 5 ejemplos (incluyendo mouse/ratón y teclado).\n4. Define qué son los periféricos de salida y menciona 5 ejemplos (incluyendo monitor e impresora).\n5. ¿Qué son los periféricos mixtos (entrada/salida) y da 4 ejemplos actuales?\n6. Clasifica los siguientes dispositivos explicando su función: mouse, teclado, escáner, micrófono, impresora multifuncional, proyector, altavoces y memoria USB.\n7. ¿Qué diferencia existe entre un mouse óptico, uno láser y uno inalámbrico?\n8. Compara las impresoras de inyección de tinta, láser y 3D indicando en qué caso conviene cada una.\n\nBloque B · Importancia por Entorno\n9. ¿Cuál es la importancia de los dispositivos periféricos en la escuela y el aprendizaje moderno?\n10. ¿Qué papel cumplen los periféricos en una oficina o entorno administrativo?\n11. ¿Cómo facilitan los dispositivos periféricos la vida cotidiana en el hogar?\n12. ¿Cuál es la importancia y el impacto de los periféricos especializados en la industria y la medicina?\n\nBloque C · Aspectos Técnicos y Conectividad\n13. ¿Qué puertos e interfaces se utilizan para conectar periféricos actualmente (USB-A, USB-C, HDMI, Thunderbolt, Jack 3.5mm)?\n14. ¿Cómo funcionan las conexiones inalámbricas Bluetooth, Wi-Fi Direct y NFC en los periféricos modernos?\n15. ¿Qué es un controlador (driver) y por qué es necesario para que un periférico funcione correctamente?\n16. ¿Qué significa la tecnología Plug and Play y qué ventajas ofrece al usuario?\n\nBloque D · Tecnología Moderna, IA y Domótica\n17. ¿Cómo se interrelacionan los periféricos con smartphones, tabletas y computadoras en un ecosistema conectado?\n18. ¿Qué relación tienen los periféricos actuales (micrófonos, cámaras, sensores) con la Inteligencia Artificial (IA)?\n19. ¿Cómo participan los sensores y actuadores como periféricos en la domótica (hogares inteligentes)?\n20. Propón un ejemplo innovador de dispositivo periférico del futuro y explica cómo beneficiaría a la educación o a la sociedad.\n\nAL TERMINAR DE LEER: pulsa "Aceptar asignación" para notificar al docente y a Control de Estudios.',
  approval_status = 'approved',
  approved_at = COALESCE(a.approved_at, NOW()),
  approved_by = COALESCE(a.approved_by, (SELECT id FROM school.users WHERE role IN ('control_estudio', 'admin') ORDER BY CASE role WHEN 'control_estudio' THEN 1 ELSE 2 END LIMIT 1))
FROM school.class_subjects cs
JOIN school.classes c ON c.id = cs.class_id
WHERE a.class_subject_id = cs.id
  AND a.title = 'Investigación: Dispositivos Periféricos (PowerPoint + Cuestionario)'
  AND a.is_deleted = false
  AND c.name IN ('3er Año Sección U', '5to Año Sección U');
