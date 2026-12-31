const { BadRequest, Forbidden, NotFound } = require('@feathersjs/errors')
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

function generateRoomCode() {
  return String(Math.floor(100000 + Math.random() * 900000))
}

function shuffle(arr) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function sanitizeQuestionForStudent(q) {
  const opts = parseJson(q.options, [])
  const payload = parseJson(q.payload, {})
  const safePayload = { ...payload }

  // Strip answer keys before student answers
  delete safePayload.blanks
  delete safePayload.solution
  delete safePayload.correct_order
  delete safePayload.answer_map

  if (q.question_type === 'relacionar_imagen' && Array.isArray(payload?.pairs)) {
    safePayload.left_items = payload.pairs.map((p, idx) => ({
      id: p.id || `L${idx}`,
      label: p.left,
      image: p.left_image || null
    }))
    safePayload.right_items = shuffle(payload.pairs.map((p, idx) => ({
      id: p.right,
      label: p.right,
      image: p.right_image || null
    })))
    delete safePayload.pairs
  }

  if (q.question_type === 'memoria_conceptos' && Array.isArray(payload?.pairs)) {
    const cards = []
    payload.pairs.forEach((p, idx) => {
      const pairId = p.id || `M${idx + 1}`
      cards.push({ card_id: `${pairId}-a`, pair_id: pairId, label: p.left, side: 'a' })
      cards.push({ card_id: `${pairId}-b`, pair_id: pairId, label: p.right, side: 'b' })
    })
    safePayload.cards = shuffle(cards)
    safePayload.pairs_count = payload.pairs.length
    delete safePayload.pairs
  }

  if (q.question_type === 'ahorcado_pedagogico') {
    const rawWord = String(payload?.word || q.correct_answer || '').trim().toUpperCase()
    const cleanLetters = rawWord.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-ZÑ]/g, '').split('')
    const extraAlphabet = 'AEIOULNRSTCMPDGBV'.split('')
    const pool = [...cleanLetters]
    while (pool.length < Math.min(14, cleanLetters.length + 4)) {
      const pick = extraAlphabet[Math.floor(Math.random() * extraAlphabet.length)]
      pool.push(pick)
    }
    safePayload.word_length = rawWord.length
    safePayload.hint = payload?.hint || ''
    safePayload.letter_bank = shuffle(pool)
    delete safePayload.word
  }

  if (q.question_type === 'ordenar_elementos' && Array.isArray(payload?.items)) {
    safePayload.items = shuffle(payload.items.map((it, idx) => (
      typeof it === 'string' ? { id: it, label: it } : { id: it.id || it.label || String(idx), label: it.label || String(it), image: it.image || null }
    )))
  }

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
}

/**
 * Evaluates a single question answer for ALL 7 question types:
 * 1. seleccion_simple
 * 2. seleccion_multiple
 * 3. verdadero_falso
 * 4. completa_frase
 * 5. sopa_letras
 * 6. relacionar_imagen
 * 7. ordenar_elementos
 */
function gradeQuestion(question, answerPayload, settings = {}) {
  const qType = question.question_type
  const maxMarks = Number(question.marks || 1)
  const partialCredit = settings.partial_credit_multiple !== false
  const payload = parseJson(question.payload, {})

  if (answerPayload?.timed_out === true) {
    return { isCorrect: false, status: 'timeout', ratio: 0, earned: 0 }
  }

  // 1 & 3: Single choice / True-False
  if (qType === 'seleccion_simple' || qType === 'verdadero_falso') {
    const selected = norm(answerPayload?.selected ?? answerPayload?.value ?? '')
    const expected = norm(question.correct_answer)
    const ok = Boolean(selected && expected && selected === expected)
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio: ok ? 1 : 0, earned: ok ? maxMarks : 0 }
  }

  // 2: Multiple choice
  if (qType === 'seleccion_multiple') {
    const rawSelected = Array.isArray(answerPayload?.selected) ? answerPayload.selected : []
    const selectedSet = new Set(rawSelected.map(norm).filter(Boolean))
    const expectedList = String(question.correct_answer || '').split(',').map(norm).filter(Boolean)
    const expectedSet = new Set(expectedList)
    if (expectedSet.size === 0) return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }

    let correctHits = 0
    let wrongHits = 0
    for (const s of selectedSet) {
      if (expectedSet.has(s)) correctHits++
      else wrongHits++
    }
    const exact = correctHits === expectedSet.size && wrongHits === 0
    if (exact) return { isCorrect: true, status: 'correct', ratio: 1, earned: maxMarks }
    if (partialCredit && correctHits > 0) {
      const ratio = Math.max(0, (correctHits - wrongHits * 0.5) / expectedSet.size)
      return { isCorrect: false, status: 'wrong', ratio, earned: Math.round(maxMarks * ratio * 100) / 100 }
    }
    return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }
  }

  // 4: Fill in the blanks
  if (qType === 'completa_frase') {
    const expectedBlanks = Array.isArray(payload?.blanks) && payload.blanks.length > 0
      ? payload.blanks.map(norm)
      : String(question.correct_answer || '').split('|').map(norm).filter(Boolean)
    const userBlanks = Array.isArray(answerPayload?.blanks)
      ? answerPayload.blanks.map(norm)
      : [norm(answerPayload?.value ?? '')]
    if (expectedBlanks.length === 0) return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }

    let hits = 0
    for (let i = 0; i < expectedBlanks.length; i++) {
      if (userBlanks[i] && userBlanks[i] === expectedBlanks[i]) hits++
    }
    const ratio = hits / expectedBlanks.length
    const ok = hits === expectedBlanks.length
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio, earned: Math.round(maxMarks * ratio * 100) / 100 }
  }

  // 5: Word search (sopa_letras)
  if (qType === 'sopa_letras') {
    const expectedWords = (Array.isArray(payload?.words) && payload.words.length > 0
      ? payload.words
      : String(question.correct_answer || '').split(',')
    ).map(norm).filter(Boolean)
    const foundSet = new Set((Array.isArray(answerPayload?.found_words) ? answerPayload.found_words : []).map(norm).filter(Boolean))
    if (expectedWords.length === 0) return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }

    let hits = 0
    for (const w of expectedWords) {
      if (foundSet.has(w)) hits++
    }
    const ratio = hits / expectedWords.length
    const ok = hits === expectedWords.length
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio, earned: Math.round(maxMarks * ratio * 100) / 100 }
  }

  // 6: Matching pairs (relacionar_imagen)
  if (qType === 'relacionar_imagen') {
    const pairs = Array.isArray(payload?.pairs) ? payload.pairs : []
    const userMatches = answerPayload?.matches || {}
    if (pairs.length === 0) return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }

    let hits = 0
    for (const p of pairs) {
      const leftKey = norm(p.left)
      const userVal = norm(userMatches[p.id] ?? userMatches[p.left] ?? '')
      if (userVal && userVal === norm(p.right)) hits++
    }
    const ratio = hits / pairs.length
    const ok = hits === pairs.length
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio, earned: Math.round(maxMarks * ratio * 100) / 100 }
  }

  // 7: Ordering elements (ordenar_elementos)
  if (qType === 'ordenar_elementos') {
    const expectedOrder = (Array.isArray(payload?.correct_order) && payload.correct_order.length > 0
      ? payload.correct_order
      : Array.isArray(payload?.items)
        ? payload.items.map(it => (typeof it === 'string' ? it : it.label))
        : String(question.correct_answer || '').split('|')
    ).map(norm).filter(Boolean)
    const userOrder = (Array.isArray(answerPayload?.order) ? answerPayload.order : []).map(norm)
    if (expectedOrder.length === 0) return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }

    let hits = 0
    for (let i = 0; i < expectedOrder.length; i++) {
      if (userOrder[i] && userOrder[i] === expectedOrder[i]) hits++
    }
    const ratio = hits / expectedOrder.length
    const ok = hits === expectedOrder.length
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio, earned: Math.round(maxMarks * ratio * 100) / 100 }
  }

  // 8: Memory cards (memoria_conceptos)
  if (qType === 'memoria_conceptos') {
    const totalPairs = Array.isArray(payload?.pairs) ? payload.pairs.length : Number(payload?.pairs_count || 0)
    const matchedIds = Array.isArray(answerPayload?.matched_pair_ids) ? [...new Set(answerPayload.matched_pair_ids)] : []
    if (totalPairs === 0) return { isCorrect: false, status: 'wrong', ratio: 0, earned: 0 }
    const hits = Math.min(totalPairs, matchedIds.length)
    const ratio = hits / totalPairs
    const ok = hits === totalPairs
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio, earned: Math.round(maxMarks * ratio * 100) / 100 }
  }

  // 9: Pedagogical Hangman (ahorcado_pedagogico)
  if (qType === 'ahorcado_pedagogico') {
    const expected = norm(payload?.word || question.correct_answer || '').replace(/\s+/g, '')
    const guessed = norm(answerPayload?.guessed_word || answerPayload?.value || '').replace(/\s+/g, '')
    const ok = Boolean(expected && guessed && expected === guessed)
    return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio: ok ? 1 : 0, earned: ok ? maxMarks : 0 }
  }

  const selected = norm(answerPayload?.value ?? '')
  const expected = norm(question.correct_answer)
  const ok = Boolean(selected && expected && selected === expected)
  return { isCorrect: ok, status: ok ? 'correct' : 'wrong', ratio: ok ? 1 : 0, earned: ok ? maxMarks : 0 }
}

class ExamSessionsService {
  constructor(db) {
    this.db = db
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

  async buildLiveState(sessionId, user) {
    const session = await this.db('school.exam_sessions').where({ id: Number(sessionId) }).first()
    if (!session) throw new NotFound('Sala no encontrada.')

    const exam = await this.db('school.exams').where({ id: session.exam_id }).first()
    const questions = await this.db('school.exam_questions')
      .where({ exam_id: session.exam_id, is_deleted: false })
      .orderBy('order_num', 'asc')
      .orderBy('id', 'asc')

    const participants = await this.db('school.exam_session_participants as p')
      .leftJoin('school.students as st', 'st.id', 'p.student_id')
      .where('p.session_id', session.id)
      .select(
        'p.*',
        'st.first_name',
        'st.last_name',
        'st.student_id as student_code'
      )

    const answers = await this.db('school.exam_answers')
      .where({ session_id: session.id })

    // Compute live leaderboard (score + speed bonus)
    const leaderboardMap = {}
    for (const p of participants) {
      leaderboardMap[p.id] = {
        participant_id: p.id,
        student_id: p.student_id,
        name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || `Estudiante #${p.student_id}`,
        student_code: p.student_code || '',
        raw_points: 0,
        speed_bonus: 0,
        total_rank_score: 0,
        correct_count: 0,
        wrong_count: 0,
        timeout_count: 0
      }
    }
    for (const a of answers) {
      const row = leaderboardMap[a.participant_id]
      if (!row) continue
      row.raw_points += Number(a.points_earned || 0)
      row.speed_bonus += Number(a.speed_bonus || 0)
      if (a.status === 'correct') row.correct_count++
      else if (a.status === 'timeout') row.timeout_count++
      else row.wrong_count++
    }
    const leaderboard = Object.values(leaderboardMap)
      .map(r => ({
        ...r,
        raw_points: Math.round(r.raw_points * 100) / 100,
        speed_bonus: Math.round(r.speed_bonus * 100) / 100,
        total_rank_score: Math.round((r.raw_points + r.speed_bonus * 0.3) * 100) / 100
      }))
      .sort((a, b) => b.total_rank_score - a.total_rank_score || b.correct_count - a.correct_count)

    // Current question & traffic-light stats (green = correct, red = wrong, gray = timeout/unanswered)
    const qIdx = Math.max(0, Math.min(questions.length - 1, Number(session.current_question_index || 0)))
    const currentRawQ = questions[qIdx] || null
    const isHost = ['admin', 'coordinator', 'control_estudio', 'teacher'].includes(user?.role)

    let currentStats = { correct: 0, wrong: 0, pending: participants.length }
    if (currentRawQ) {
      const qAns = answers.filter(a => a.question_id === currentRawQ.id)
      const correct = qAns.filter(a => a.status === 'correct').length
      const wrong = qAns.filter(a => a.status === 'wrong').length
      const timeout = qAns.filter(a => a.status === 'timeout').length
      currentStats = {
        correct,
        wrong,
        timeout,
        pending: Math.max(0, participants.length - qAns.length)
      }
    }

    // Per-question breakdown for teacher post-exam report
    const perQuestionReport = isHost
      ? questions.map((q, idx) => {
          const qAns = answers.filter(a => a.question_id === q.id)
          const correct = qAns.filter(a => a.status === 'correct').length
          const wrong = qAns.filter(a => a.status === 'wrong').length
          const timeout = qAns.filter(a => a.status === 'timeout').length
          return {
            index: idx + 1,
            question_id: q.id,
            question_text: q.question_text,
            question_type: q.question_type,
            correct,
            wrong,
            timeout,
            total_responses: qAns.length
          }
        })
      : []

    return {
      session,
      exam: {
        id: exam?.id,
        title: exam?.title,
        total_marks: Number(exam?.total_marks || 20),
        passing_marks: Number(exam?.passing_marks || 10)
      },
      total_questions: questions.length,
      current_question_index: qIdx,
      current_question: currentRawQ
        ? (isHost ? currentRawQ : sanitizeQuestionForStudent(currentRawQ))
        : null,
      participants_count: participants.length,
      current_stats: currentStats,
      leaderboard,
      per_question_report: perQuestionReport
    }
  }

  async syncParticipantResult(exam, participantId, maxRawFallback = 1) {
    const participant = await this.db('school.exam_session_participants').where({ id: participantId }).first()
    if (!participant) return null

    const totalMarksScale = Number(exam?.total_marks || 20)
    const passingMarks = Number(exam?.passing_marks || Math.round(totalMarksScale * 0.5))
    const answers = await this.db('school.exam_answers').where({ participant_id: participantId })
    const rawEarned = answers.reduce((s, a) => s + Number(a.points_earned || 0), 0)
    const speedBonusTotal = answers.reduce((s, a) => s + Number(a.speed_bonus || 0), 0)
    const maxRaw = Math.max(1, Number(participant.max_score || maxRawFallback || 1))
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

  async find(params) {
    const query = params?.query || {}
    if (query.action === 'live_state' && query.session_id) {
      return this.buildLiveState(query.session_id, params?.user)
    }

    let q = this.db('school.exam_sessions as s')
      .leftJoin('school.exams as e', 'e.id', 's.exam_id')
      .select('s.*', 'e.title as exam_title', 'e.total_marks', 'e.passing_marks')
      .orderBy('s.created_at', 'desc')

    if (query.exam_id) q = q.where('s.exam_id', Number(query.exam_id))
    if (query.room_code) q = q.where('s.room_code', String(query.room_code).trim())
    if (query.status) q = q.where('s.status', query.status)

    const data = await q.limit(50)
    return { total: data.length, data }
  }

  async create(data, params) {
    const user = params?.user
    const action = data?.action || 'start'

    // LIVE ROOM: Create waiting lobby with 6-digit code & 3 Clase Guiada switches
    if (action === 'create_room') {
      if (!['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user?.role)) {
        throw new Forbidden('Solo docentes o personal académico pueden abrir salas en vivo.')
      }
      const examId = Number(data.exam_id)
      if (!examId) throw new BadRequest('exam_id es obligatorio.')
      const exam = await this.db('school.exams').where({ id: examId, is_deleted: false }).first()
      if (!exam) throw new NotFound('Examen no encontrado.')

      const qCount = await this.db('school.exam_questions').where({ exam_id: examId, is_deleted: false }).count('id as cnt').first()
      if (Number(qCount?.cnt || 0) === 0) {
        throw new BadRequest('Agrega al menos una pregunta antes de abrir la sala en vivo.')
      }

      const roomCode = generateRoomCode()
      const baseSettings = parseJson(exam.gamified_settings, {})
      const mergedSettings = {
        ...baseSettings,
        ...(data.settings || {})
      }

      const [session] = await this.db('school.exam_sessions')
        .insert({
          exam_id: examId,
          room_code: roomCode,
          mode: 'live',
          status: 'waiting',
          current_question_index: 0,
          host_user_id: user?.id || null,
          settings: JSON.stringify(mergedSettings)
        })
        .returning('*')

      await this.db('school.exams')
        .where({ id: examId })
        .update({ live_room_code: roomCode, gamified_settings: JSON.stringify(mergedSettings), updated_at: this.db.fn.now() })
        .catch(() => {})

      return { session, room_code: roomCode, state: await this.buildLiveState(session.id, user) }
    }

    // LIVE ROOM: Join with 6-digit code
    if (action === 'join_room') {
      const code = String(data.room_code || '').trim()
      if (!code) throw new BadRequest('Ingresa el código de sala de 6 dígitos.')
      const session = await this.db('school.exam_sessions')
        .where({ room_code: code, mode: 'live' })
        .whereIn('status', ['waiting', 'active', 'paused'])
        .orderBy('created_at', 'desc')
        .first()
      if (!session) throw new NotFound('Sala no encontrada o ya finalizó.')

      const exam = await this.db('school.exams').where({ id: session.exam_id }).first()
      const questions = await this.db('school.exam_questions')
        .where({ exam_id: session.exam_id, is_deleted: false })
        .orderBy('order_num', 'asc')
        .orderBy('id', 'asc')
      const maxScore = questions.reduce((sum, q) => sum + Number(q.marks || 1), 0)

      const studentId = await this.resolveStudentId(user, data.student_id)
      let participant = null
      if (studentId) {
        const existing = await this.db('school.exam_session_participants')
          .where({ session_id: session.id, student_id: studentId })
          .first()
        if (existing) {
          participant = existing
        } else {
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
      }

      return {
        session,
        participant,
        exam: {
          id: exam?.id,
          title: exam?.title,
          total_marks: Number(exam?.total_marks || 20),
          gamified_settings: parseJson(session.settings, {})
        },
        state: await this.buildLiveState(session.id, user)
      }
    }

    // LIVE ROOM: Host controls (start | next | pause | resume | finish)
    if (action === 'control_room') {
      if (!['admin', 'control_estudio', 'coordinator', 'teacher'].includes(user?.role)) {
        throw new Forbidden('No autorizado para controlar la sala.')
      }
      const sessionId = Number(data.session_id)
      const cmd = String(data.command || '')
      const session = await this.db('school.exam_sessions').where({ id: sessionId }).first()
      if (!session) throw new NotFound('Sala no encontrada.')

      const qCountRow = await this.db('school.exam_questions')
        .where({ exam_id: session.exam_id, is_deleted: false })
        .count('id as cnt')
        .first()
      const totalQ = Number(qCountRow?.cnt || 0)

      if (cmd === 'start') {
        await this.db('school.exam_sessions').where({ id: sessionId }).update({
          status: 'active', current_question_index: 0, started_at: this.db.fn.now(), updated_at: this.db.fn.now()
        })
      } else if (cmd === 'next') {
        const nextIdx = Number(session.current_question_index || 0) + 1
        if (nextIdx >= totalQ) {
          await this.db('school.exam_sessions').where({ id: sessionId }).update({
            status: 'finished', ended_at: this.db.fn.now(), updated_at: this.db.fn.now()
          })
          const exam = await this.db('school.exams').where({ id: session.exam_id }).first()
          const participants = await this.db('school.exam_session_participants').where({ session_id: sessionId })
          for (const p of participants) {
            await this.syncParticipantResult(exam, p.id)
          }
        } else {
          await this.db('school.exam_sessions').where({ id: sessionId }).update({
            current_question_index: nextIdx, updated_at: this.db.fn.now()
          })
        }
      } else if (cmd === 'pause') {
        await this.db('school.exam_sessions').where({ id: sessionId }).update({ status: 'paused', updated_at: this.db.fn.now() })
      } else if (cmd === 'resume') {
        await this.db('school.exam_sessions').where({ id: sessionId }).update({ status: 'active', updated_at: this.db.fn.now() })
      } else if (cmd === 'finish') {
        await this.db('school.exam_sessions').where({ id: sessionId }).update({
          status: 'finished', ended_at: this.db.fn.now(), updated_at: this.db.fn.now()
        })
        const exam = await this.db('school.exams').where({ id: session.exam_id }).first()
        const participants = await this.db('school.exam_session_participants').where({ session_id: sessionId })
        for (const p of participants) {
          await this.syncParticipantResult(exam, p.id)
        }
      }

      return await this.buildLiveState(sessionId, user)
    }

    // LIVE STATE via POST (convenient for clients)
    if (action === 'live_state') {
      return await this.buildLiveState(data.session_id, user)
    }

    // ACTION 1: Start an async attempt (or teacher preview)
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
        questions: questions.map(sanitizeQuestionForStudent)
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

    // ACTION 3: Finish async session, compute 0-20 grade & sync to school.exam_results
    if (action === 'finish') {
      const sessionId = Number(data.session_id)
      const participantId = data.participant_id ? Number(data.participant_id) : null
      if (!sessionId) throw new BadRequest('session_id es obligatorio.')

      const session = await this.db('school.exam_sessions').where({ id: sessionId }).first()
      if (!session) throw new NotFound('Sesión no encontrada.')

      const exam = await this.db('school.exams').where({ id: session.exam_id }).first()

      if (session.mode === 'async') {
        await this.db('school.exam_sessions').where({ id: sessionId }).update({
          status: 'finished',
          ended_at: this.db.fn.now(),
          updated_at: this.db.fn.now()
        })
      }

      if (!participantId) {
        return { ok: true, preview: true, message: 'Vista previa completada.' }
      }

      const synced = await this.syncParticipantResult(exam, participantId)
      return { ok: true, ...synced }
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
