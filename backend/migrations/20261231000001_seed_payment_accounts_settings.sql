-- Migration: Seed official U.E. Colegio Santa Luisa 2026-2027 bank accounts & payment instructions
-- Extracted from official school flyers & admission PDF.
-- Amplify-safe: no BEGIN/COMMIT, idempotent.

UPDATE school.institutions
SET settings = jsonb_set(
  COALESCE(settings, '{}'::jsonb),
  '{payment_instructions}',
  '{
    "holder_name": "Asociación Civil U.E. Colegio Santa Luisa",
    "rif": "J-31562801-5",
    "notification_email": "staluisainscripciones@gmail.com",
    "notification_phone": "0412-0999773",
    "office_hours": "07:30 am a 12:00 pm",
    "due_note": "La mensualidad se pagará los primeros cinco (05) días de cada mes.",
    "solvency_note": "Es requisito indispensable contar con la solvencia de pago para renovar la inscripción y visualizar boletas.",
    "admission_note": "Atención por orden de llegada para todos los grados.",
    "accounts": [
      {
        "id": "banesco",
        "title": "Proyecto de Inversión, Matrícula y Mensualidad (Colegio)",
        "bank_name": "Banco Banesco",
        "bank_code": "0134",
        "account_type": "Cuenta Corriente",
        "account_number": "0134-0202-71-2021032579",
        "pago_movil_phone": "0426 151 7512",
        "pago_movil_rif": "J-31562801-5",
        "holder_name": "Asociación Civil UE Colegio Santa Luisa",
        "concepts": [
          "Plan de Inversión (pago único por familia): $50",
          "Matrícula de Inscripción (por estudiante): $60",
          "Mensualidad (50% Colegio): $30"
        ]
      },
      {
        "id": "bdv",
        "title": "Contribución para el Personal / Sociedad de Padres",
        "bank_name": "Banco de Venezuela",
        "bank_code": "0102",
        "account_type": "Cuenta Corriente",
        "account_number": "0102-0460-77-0000078100",
        "pago_movil_phone": "0412 709 3324",
        "pago_movil_rif": "J-31562801-5",
        "holder_name": "Asociación Civil UE Colegio Santa Luisa",
        "concepts": [
          "Mensualidad (50% Contribución / Colaboración): $30 (Total mes: $60)"
        ]
      }
    ]
  }'::jsonb,
  true
),
updated_at = NOW()
WHERE id = (SELECT id FROM school.institutions ORDER BY id ASC LIMIT 1);
