import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import { useAttendanceRoster } from '../composables/useAttendanceRoster.js'

const mockApi = {
  get: async () => ({ data: [] }),
  post: async () => ({ success: true })
}

describe('useAttendanceRoster (pase de lista)', () => {
  it('calcula métricas de asistencia y porcentajes con precisión', () => {
    const currentRole = ref('admin')
    const roster = useAttendanceRoster(mockApi, { currentRole })

    roster.students.value = [
      { id: 1, first_name: 'Ana', last_name: 'Pérez', attendance_status: 'present' },
      { id: 2, first_name: 'Carlos', last_name: 'Gómez', attendance_status: 'absent' },
      { id: 3, first_name: 'Beatriz', last_name: 'Ruiz', attendance_status: 'late', minutes_late: 15 },
      { id: 4, first_name: 'David', last_name: 'Silva', attendance_status: 'excused' }
    ]

    expect(roster.presentCount.value).toBe(1)
    expect(roster.absentCount.value).toBe(1)
    expect(roster.lateCount.value).toBe(1)
    expect(roster.excusedCount.value).toBe(1)

    // Tasa de asistencia = (presentes + tardanzas) / 4 * 100 = 50%
    expect(roster.attendanceRate.value).toBe(50)
  })

  it('markAllPresent() actualiza todos los estudiantes a present y resetea tardanzas', () => {
    const currentRole = ref('teacher')
    const roster = useAttendanceRoster(mockApi, { currentRole })

    roster.students.value = [
      { id: 1, first_name: 'Ana', last_name: 'Pérez', attendance_status: 'absent', minutes_late: 0 },
      { id: 2, first_name: 'Carlos', last_name: 'Gómez', attendance_status: 'late', minutes_late: 20 }
    ]

    roster.markAllPresent()

    expect(roster.students.value[0].attendance_status).toBe('present')
    expect(roster.students.value[0].minutes_late).toBe(0)
    expect(roster.students.value[1].attendance_status).toBe('present')
    expect(roster.students.value[1].minutes_late).toBe(0)
    expect(roster.presentCount.value).toBe(2)
    expect(roster.attendanceRate.value).toBe(100)
  })

  it('filtra por texto y por píldora de estado', () => {
    const currentRole = ref('admin')
    const roster = useAttendanceRoster(mockApi, { currentRole })

    roster.students.value = [
      { id: 1, first_name: 'María', last_name: 'González', student_id: 'EST-001', attendance_status: 'present' },
      { id: 2, first_name: 'Carlos', last_name: 'Mendoza', student_id: 'EST-002', attendance_status: 'absent' },
      { id: 3, first_name: 'José', last_name: 'Mendoza', student_id: 'EST-003', attendance_status: 'late' }
    ]

    roster.search.value = 'mendoza'
    expect(roster.filteredStudents.value).toHaveLength(2)

    roster.activeStatusFilter.value = 'late'
    expect(roster.filteredStudents.value).toHaveLength(1)
    expect(roster.filteredStudents.value[0].first_name).toBe('José')

    roster.search.value = ''
    roster.activeStatusFilter.value = 'all'
    expect(roster.filteredStudents.value).toHaveLength(3)
  })

  it('processQrInput localiza al estudiante por su código y lo marca presente', () => {
    const currentRole = ref('teacher')
    const roster = useAttendanceRoster(mockApi, { currentRole })

    roster.students.value = [
      { id: 10, first_name: 'Elena', last_name: 'Rivas', student_id: 'QR-9901', attendance_status: 'absent' }
    ]

    const found = roster.processQrInput('qr-9901')
    expect(found).toBeTruthy()
    expect(found.id).toBe(10)
    expect(found.attendance_status).toBe('present')

    expect(roster.processQrInput('UNKNOWN-CODE')).toBeNull()
  })

  it('la tasa de asistencia es 0% sin estudiantes', () => {
    const roster = useAttendanceRoster(mockApi, { currentRole: ref('admin') })
    expect(roster.attendanceRate.value).toBe(0)
  })

  it('expone los permisos de gestión por rol', () => {
    expect(useAttendanceRoster(mockApi, { currentRole: ref('teacher') }).canManage.value).toBe(true)
    expect(useAttendanceRoster(mockApi, { currentRole: ref('student') }).canManage.value).toBe(false)
    expect(useAttendanceRoster(mockApi, { currentRole: ref('parent') }).canManage.value).toBe(false)
  })
})
