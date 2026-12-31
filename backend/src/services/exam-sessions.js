const { BadRequest, NotFound } = require('@feathersjs/errors')
const { authenticateHook, restrictToRoles } = require('../hooks/auth')

function norm(val) {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function parseJson(val, fallback) {
  if (val === null || val === undefined) return fallback
  if (typeof val === 'object') return val
  try { return JSON.parse(val) } catch (_) { return fallback }
}

/**
 * Evaluates a single question answer for Phase 1 types:
 * - seleccion_simple
 * - seleccion_multiple (all-or-nothing or partial credit)
 * - verdadero_falso
 * - completa_frase
 */
function gradeQuestion(question, answerPayload, settings = {}) {
  const qType = question.question_type
  const maxMarks = Number(question.marks || 1)
  const partialCredit = settings.partial_credit_multiple !== false

  if (answerPayload?.timed_out === true) {
    return { isCorrect: false, status: 'timeout', ratio: 0, earned: 0 }
  }

  if (qType === 'seleccion_simple' || qType === 'verdadero_falso') {
    const selected = norm(answerPayload?.selected ?? answerPayload?.value ?? '')
    const expected = norm(question.correct_answer)
    const ok = Boolean(selected && expected && selected === expected)
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio: ok ? 1 : 0, earned: ok ? maxMarks : 0 }
  }

  if (qType === 'seleccion_multiple') {
    const rawSelected = Array.isArray(answerPayload?.selected) ? answerPayload.selected : []
    const selectedSet = new Set(rawSelected.map(norm).filter(Boolean))
    const expectedList = String(question.correct_answer || '')
      .split(',')
      .map(norm)
      .filter(Boolean)
    const expectedSet = new Set(expectedList)
    if (expectedSet.size === 0) {
      return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }
    }

    let correctHits = 0
    let wrongHits = 0
    for (const s of selectedSet) {
      if (expectedSet.has(s)) correctHits++
      else wrongHits++
    }

    const exact = correctHits === expectedSet.size && wrongHits === 0
    if (exact) {
      return { isCorrect: true, status: 'correct', ratio: 1, earned: maxMarks }
    }
    if (partialCredit && correctHits > 0) {
      const ratio = Math.max(0, (correctHits - wrongHits * 0.5) / expectedSet.size)
      const earned = Math.round(maxMarks * ratio * 100) / 100
      return { isCorrect: ratio >= 0.99, status: ratio > 0 ? 'wrong' : 'wrong', ratio, earned }
    }
    return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }
  }

  if (qType === 'completa_frase') {
    const payload = parseJson(question.payload, {})
    const expectedBlanks = Array.isArray(payload?.blanks) && payload.blanks.length > 0
      ? payload.blanks.map(norm)
      : String(question.correct_answer || '').split('|').map(norm).filter(Boolean)
    const userBlanks = Array.isArray(answerPayload?.blanks)
      ? answerPayload.blanks.map(norm)
      : [norm(answerPayload?.value ?? '')]

    if (expectedBlanks.length === 0) {
      return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }
    }

    let hits = 0
    for (let i = 0; i < expectedBlanks.length; i++) {
      if (userBlanks[i] && userBlanks[i] === expectedBlanks[i]) hits++
    }
    const ratio = hits / expectedBlanks.length
    const ok = hits === expectedBlanks.length
    const earned = Math.round(maxMarks * ratio * 100) / 100
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio, earned }
  }

  // Fallback for open / legacy types
  const selected = norm(answerPayload?.value ?? '')
  const expected = norm(question.correct_answer)
  const ok = Boolean(selected && expected && selected === expected)
  return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio: ok ? 1 : 0, earned: ok ? maxMarks : 0 }
}

class ExamSessionsService {
  constructor(db) {
    this.db = db
  }

  async find(params) {
    const query = params?.query || {}
    let q = this.db('school.exam_sessions as s')
      .leftJoin('school.exams as e', 'e.id', 's.exam_id')
      .select('s.*', 'e.title as exam_title', 'e.total_marks', 'e.passing_marks')
      .orderBy('s.created_at', 'desc')

    if (query.exam_id) q = q.where('s.exam_id', Number(query.exam_id))
    if (query.room_code) q = q.where('s.room_code', String(query.room_code).toUpperCase())
    if (query.status) q = q.where('s.status', query.status)

    const data = await q.limit(50)
    return { total: data.length, data }
  }

  async resolveStudentId(user, fallbackId) {
    if (user?.role === 'student') {
      const st = await this.db('school.students')
        .where(function () {
          this.where({ user_id: user.id }).orWhereRaw('LOWER(email_personal) = ?', [String(user.email || '').toLowerCase()])
        })
        .first()
      return st?.id || null
    }
    return fallbackId ? Number(fallbackId) : null
  }

  async create(data, params) {
    const user = params?.user
    const action = data?.action || 'start'

    // ACTION 1: Start a student attempt (or preview for teacher)
    if (action === 'start') {
      const examId = Number(data.exam_id)
      if (!examId) throw new BadRequest('exam_id es obligatorio.')

      const exam = await this.db('school.exams').where({ id: examId, is_deleted: false }).first()
      if (!exam) throw new NotFound('Examen no encontrado.')

      const settings = parseJson(exam.gamified_settings, {})
      const studentId = await this.resolveStudentId(user, data.student_id)

      const questions = await this.db('school.exam_questions')
        .where({ exam_id: examId, is_deleted: false })
        .orderBy('order_num', 'asc')
        .orderBy('id', 'asc')

      if (questions.length === 0) {
        throw new BadRequest('Este examen aún no tiene preguntas configuradas.')
      }

      const [session] = await this.db('school.exam_sessions')
        .insert({
          exam_id: examId,
          mode: data.mode || 'async',
          status: 'active',
          host_user_id: user?.id || null,
          settings: JSON.stringify(settings)
        })
        .returning('*')

      let participant = null
      if (studentId) {
        const maxScore = questions.reduce((sum, q) => sum + Number(q.marks || 1), 0)
        const [p] = await this.db('school.exam_session_participants')
          .insert({
            session_id: session.id,
            student_id: studentId,
            max_score: maxScore,
            status: 'in_progress'
          })
          .returning('*')
        participant = p
      }

      // Sanitize questions (never leak correct_answer)
      const safeQuestions = questions.map(q => {
        const opts = parseJson(q.options, [])
        const payload = parseJson(q.payload, {})
        const safePayload = { ...payload }
        delete safePayload.blanks
        delete safePayload.solution
        return {
          id: q.id,
          question_text: q.question_text,
          question_type: q.question_type,
          options: opts,
          payload: safePayload,
          marks: Number(q.marks || 1),
          time_limit_seconds: Number(q.time_limit_seconds || 60),
          media_url: q.media_url || null,
          order_num: q.order_num
        }
      })

      return {
        session,
        participant,
        exam: {
          id: exam.id,
          title: exam.title,
          total_marks: Number(exam.total_marks || 20),
          passing_marks: Number(exam.passing_marks || 10),
          gamified_settings: settings
        },
        questions: safeQuestions
      }
    }

    // ACTION 2: Submit a single answer & get instant pedagogical feedback
    if (action === 'submit_answer') {
      const sessionId = Number(data.session_id)
      const questionId = Number(data.question_id)
      const participantId = data.participant_id ? Number(data.participant_id) : null
      if (!sessionId || !questionId) throw new BadRequest('session_id y question_id son obligatorios.')

      const session = await this.db('school.exam_sessions').where({ id: sessionId }).first()
      if (!session) throw new NotFound('Sesión no encontrada.')
      const settings = parseJson(session.settings, {})

      const question = await this.db('school.exam_questions').where({ id: questionId, is_deleted: false }).first()
      if (!question) throw new NotFound('Pregunta no encontrada.')

      const graded = gradeQuestion(question, data.answer_payload || {}, settings)
      const responseMs = Math.max(0, Number(data.response_time_ms || 0))
      const timeLimitMs = Math.max(10, Number(question.time_limit_seconds || 60)) * 1000
      const speedBonus = (settings.competition_mode && graded.isCorrect && responseMs > 0)
        ? Math.round((Math.max(0, timeLimitMs - responseMs) / timeLimitMs) * 100) / 100
        : 0

      if (participantId) {
        await this.db('school.exam_answers')
          .insert({
            session_id: sessionId,
            participant_id: participantId,
            question_id: questionId,
            answer_payload: JSON.stringify(data.answer_payload || {}),
            is_correct: graded.isCorrect,
            status: graded.status,
            response_time_ms: responseMs || null,
            points_earned: graded.earned,
            speed_bonus: speedBonus
          })
          .onConflict(['participant_id', 'question_id'])
          .merge({
            answer_payload: JSON.stringify(data.answer_payload || {}),
            is_correct: graded.isCorrect,
            status: graded.status,
            response_time_ms: responseMs || null,
            points_earned: graded.earned,
            speed_bonus: speedBonus,
            answered_at: this.db.fn.now()
          })
      }

      return {
        question_id: questionId,
        is_correct: graded.isCorrect,
        status: graded.status,
        points_earned: graded.earned,
        speed_bonus: speedBonus,
        explanation: question.explanation || null,
        correct_answer: question.correct_answer || null
      }
    }

    // ACTION 3: Finish session, compute 0-20 grade & sync to school.exam_results
    if (action === 'finish') {
      const sessionId = Number(data.session_id)
      const participantId = data.participant_id ? Number(data.participant_id) : null
      if (!sessionId) throw new BadRequest('session_id es obligatorio.')

      const session = await this.db('school.exam_sessions').where({ id: sessionId }).first()
      if (!session) throw new NotFound('Sesión no encontrada.')

      const exam = await this.db('school.exams').where({ id: session.exam_id }).first()
      const totalMarksScale = Number(exam?.total_marks || 20)
      const passingMarks = Number(exam?.passing_marks || Math.round(totalMarksScale * 0.5))

      await this.db('school.exam_sessions').where({ id: sessionId }).update({
        status: 'finished',
        ended_at: this.db.fn.now(),
        updated_at: this.db.fn.now()
      })

      if (!participantId) {
        return { ok: true, preview: true, message: 'Vista previa completada.' }
      }

      const participant = await this.db('school.exam_session_participants').where({ id: participantId }).first()
      if (!participant) throw new NotFound('Participante no encontrado.')

      const answers = await this.db('school.exam_answers').where({ participant_id: participantId })
      const rawEarned = answers.reduce((s, a) => s + Number(a.points_earned || 0), 0)
      const speedBonusTotal = answers.reduce((s, a) => s + Number(a.speed_bonus || 0), 0)
      const maxRaw = Math.max(1, Number(participant.max_score || 1))
      const accuracyPercent = Math.round((rawEarned / maxRaw) * 10000) / 100
      const scaledScore = Math.round((rawEarned / maxRaw) * totalMarksScale * 100) / 100

      const correctCount = answers.filter(a => a.status === 'correct').length
      const timeoutCount = answers.filter(a => a.status === 'timeout').length
      const wrongCount = answers.filter(a => a.status === 'wrong').length
      const validTimes = answers.map(a => Number(a.response_time_ms)).filter(t => t > 0)
      const avgResponseMs = validTimes.length ? Math.round(validTimes.reduce((a, b) => a + b, 0) / validTimes.length) : null

      await this.db('school.exam_session_participants')
        .where({ id: participantId })
        .update({
          status: 'completed',
          total_score: scaledScore,
          accuracy_percent: accuracyPercent,
          speed_bonus_total: speedBonusTotal,
          avg_response_ms: avgResponseMs,
          correct_count: correctCount,
          wrong_count: wrongCount,
          timeout_count: timeoutCount,
          finished_at: this.db.fn.now()
        })

      // Sync official 100% accuracy grade into school.exam_results
      const [examResult] = await this.db('school.exam_results')
        .insert({
          exam_id: exam.id,
          student_id: participant.student_id,
          marks_obtained: scaledScore,
          total_marks: totalMarksScale,
          is_passed: scaledScore >= passingMarks,
          attempt_number: 1,
          graded_at: this.db.fn.now(),
          weight_percent: Number(exam.weight_percent || 0),
          pedagogical_observation: `Evaluación interactiva completada: ${correctCount} correctas, ${wrongCount} erradas, ${timeoutCount} sin responder (${accuracyPercent}% exactitud).`
        })
        .onConflict(['exam_id', 'student_id', 'attempt_number'])
        .merge({
          marks_obtained: scaledScore,
          total_marks: totalMarksScale,
          is_passed: scaledScore >= passingMarks,
          graded_at: this.db.fn.now(),
          pedagogical_observation: `Evaluación interactiva completada: ${correctCount} correctas, ${wrongCount} erradas, ${timeoutCount} sin responder (${accuracyPercent}% exactitud).`,
          updated_at: this.db.fn.now()
        })
        .returning('*')

      return {
        ok: true,
        summary: {
          scaled_score: scaledScore,
          total_marks: totalMarksScale,
          accuracy_percent: accuracyPercent,
          correct_count: correctCount,
          wrong_count: wrongCount,
          timeout_count: timeoutCount,
          speed_bonus_total: speedBonusTotal,
          avg_response_ms: avgResponseMs,
          is_passed: scaledScore >= passingMarks
        },
        exam_result: examResult
      }
    }

    throw new BadRequest('Acción no válida.')
  }
}

module.exports = function (app) {
  const db = app.get('knexClient')
  app.use('exam-sessions', new ExamSessionsService(db))

  app.service('exam-sessions').hooks({
    before: {
      all: [authenticateHook],
      find: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student')],
      create: [restrictToRoles('admin', 'control_estudio', 'coordinator', 'teacher', 'student')]
    }
  })
}
