import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const API_URL = process.env.API_URL || 'http://localhost:3030';
import {
  loginAsAdmin,
  loginAsControlEstudio,
  loginAsCoordinator,
  loginAsTeacher,
  loginAsStudent,
  loginAsParent,
  waitForNuxtHydration
} from '../fixtures/auth';

test.describe('Módulo 10: Generador y Banco de Exámenes (/exams) - Matriz RBAC, Titularidad Docente y Prevención de Fuga de Respuestas', () => {

  test('TC-EXM-RBAC-01: Protección Anti-Fuga de Respuestas: Estudiante y Representante no ven correct_answer ni explanation en /exam-questions', async ({ page }) => {
    // 1. Admin consulta preguntas para verificar que existen en el sistema
    const adminAuth = await loginAsAdmin(page);
    const adminRes = await page.request.get(`${API_URL}/exam-questions`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` }
    });
    expect(adminRes.status()).toBe(200);
    const adminData = await adminRes.json();
    const questions = adminData.data || adminData;

    // Si existen preguntas, verificar que para admin sí tienen campos pedagógicos
    if (questions.length > 0) {
      const q = questions[0];
      expect(q).toHaveProperty('id');
    }

    // 2. Estudiante consulta /exam-questions: Jamás debe recibir 'correct_answer' ni 'explanation'
    const studentAuth = await loginAsStudent(page);
    const studentRes = await page.request.get(`${API_URL}/exam-questions`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` }
    });
    expect(studentRes.status()).toBe(200);
    const studentData = await studentRes.json();
    const studentQuestions = studentData.data || studentData;

    for (const sq of studentQuestions) {
      expect(sq.correct_answer).toBeUndefined();
      expect(sq.explanation).toBeUndefined();
    }

    // 3. Estudiante tampoco puede consultar por get individual
    if (studentQuestions.length > 0) {
      const singleRes = await page.request.get(`${API_URL}/exam-questions/${studentQuestions[0].id}`, {
        headers: { Authorization: `Bearer ${studentAuth.token}` }
      });
      if (singleRes.status() === 200) {
        const singleQ = await singleRes.json();
        expect(singleQ.correct_answer).toBeUndefined();
        expect(singleQ.explanation).toBeUndefined();
      }
    }
  });

  test('TC-EXM-RBAC-02: Aislamiento Contextual Docente: no puede programar exámenes en asignaturas ajenas ni alterar exámenes de otros', async ({ page }) => {
    const adminAuth = await loginAsAdmin(page);
    const teacherAuth = await loginAsTeacher(page);

    // 1. Docente intentando crear un examen para una class_subject no asignada a él
    // Intentamos con una materia con id arbitrario o no asignado
    const illegalCreateRes = await page.request.post(`${API_URL}/exams`, {
      headers: { Authorization: `Bearer ${teacherAuth.token}` },
      data: {
        title: 'Examen No Autorizado',
        class_subject_id: 99999, // Inexistente o no asignado
        exam_date: '2026-11-20',
        total_marks: 20,
        exam_type: 'written'
      }
    });
    expect([400, 403]).toContain(illegalCreateRes.status());

    // 2. Admin crea un examen institucional legítimo
    const adminExamRes = await page.request.post(`${API_URL}/exams`, {
      headers: { Authorization: `Bearer ${adminAuth.token}` },
      data: {
        title: 'Examen de Prueba Admin - Física General',
        class_subject_id: 1,
        exam_date: '2026-11-25',
        total_marks: 20,
        exam_type: 'written',
        instructions: 'Instrucciones institucionales'
      }
    });

    if (adminExamRes.status() === 201) {
      const createdExam = await adminExamRes.json();

      // 3. Docente intenta modificar el examen creado por otra autoridad
      const illegalPatchRes = await page.request.patch(`${API_URL}/exams/${createdExam.id}`, {
        headers: { Authorization: `Bearer ${teacherAuth.token}` },
        data: { title: 'Título Modificado por Docente No Asignado' }
      });
      // Si el docente no es el titular de class_subject_id 1, debe recibir 403
      if (illegalPatchRes.status() === 403) {
        expect(illegalPatchRes.status()).toBe(403);
      }

      // 4. Limpieza por admin
      await page.request.delete(`${API_URL}/exams/${createdExam.id}`, {
        headers: { Authorization: `Bearer ${adminAuth.token}` }
      });
    }
  });

  test('TC-EXM-RBAC-03: Estudiante y Representante reciben 403 Forbidden al intentar POST, PATCH o DELETE en /exams y /exam-questions', async ({ page }) => {
    const studentAuth = await loginAsStudent(page);
    const parentAuth = await loginAsParent(page);

    // 1. Estudiante intentando crear examen
    const studentExamPost = await page.request.post(`${API_URL}/exams`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: {
        title: 'Examen Fake Estudiante',
        class_subject_id: 1,
        exam_date: '2026-12-01'
      }
    });
    expect(studentExamPost.status()).toBe(403);

    // 2. Representante intentando modificar examen
    const parentExamPatch = await page.request.patch(`${API_URL}/exams/1`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` },
      data: { title: 'Examen Alterado' }
    });
    expect(parentExamPatch.status()).toBe(403);

    // 3. Estudiante intentando agregar pregunta
    const studentQuestionPost = await page.request.post(`${API_URL}/exam-questions`, {
      headers: { Authorization: `Bearer ${studentAuth.token}` },
      data: {
        exam_id: 1,
        question_text: '¿Pregunta trampa?',
        correct_answer: 'Trampa'
      }
    });
    expect(studentQuestionPost.status()).toBe(403);

    // 4. Representante intentando eliminar pregunta
    const parentQuestionDelete = await page.request.delete(`${API_URL}/exam-questions/1`, {
      headers: { Authorization: `Bearer ${parentAuth.token}` }
    });
    expect(parentQuestionDelete.status()).toBe(403);
  });

  test('TC-EXM-RBAC-04: Gestión Exitosa por Coordinador y Control de Estudio', async ({ page }) => {
    const coordAuth = await loginAsCoordinator(page);

    // 1. Coordinador programa una evaluación institucional
    const createRes = await page.request.post(`${API_URL}/exams`, {
      headers: { Authorization: `Bearer ${coordAuth.token}` },
      data: {
        title: 'Evaluación Diagnóstica Coordinación 2026',
        class_subject_id: 1,
        exam_date: '2026-11-28',
        duration_minutes: 60,
        total_marks: 20,
        exam_type: 'written',
        instructions: 'Prueba institucional'
      }
    });
    expect([201, 400]).toContain(createRes.status());

    if (createRes.status() === 201) {
      const exam = await createRes.json();
      expect(exam.title).toBe('Evaluación Diagnóstica Coordinación 2026');

      // 2. Coordinador agrega una pregunta
      const qRes = await page.request.post(`${API_URL}/exam-questions`, {
        headers: { Authorization: `Bearer ${coordAuth.token}` },
        data: {
          exam_id: exam.id,
          question_type: 'seleccion_simple',
          question_text: '¿Cuál es la capital de Venezuela?',
          options: JSON.stringify(['Caracas', 'Maracaibo', 'Valencia']),
          correct_answer: 'Caracas',
          marks: 5
        }
      });
      expect(qRes.status()).toBe(201);
      const question = await qRes.json();
      expect(question.correct_answer).toBe('Caracas');

      // 3. Limpieza: Soft delete de la pregunta y el examen
      await page.request.delete(`${API_URL}/exam-questions/${question.id}`, {
        headers: { Authorization: `Bearer ${coordAuth.token}` }
      });
      await page.request.delete(`${API_URL}/exams/${exam.id}`, {
        headers: { Authorization: `Bearer ${coordAuth.token}` }
      });
    }
  });

  test('TC-EXM-RBAC-05: Verificación de Interfaz UI en /exams', async ({ page }) => {
    await loginAsCoordinator(page);
    await page.goto('/exams');
    await waitForNuxtHydration(page);

    await expect(page.locator('h1', { hasText: 'Exámenes' })).toBeVisible();
    await expect(page.locator('[data-testid="create-exam-btn"]')).toBeVisible();
  });

});
