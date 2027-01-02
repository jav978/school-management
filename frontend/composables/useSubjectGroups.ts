export interface GroupedClassSubjects {
  id: string
  label: string
  items: any[]
}

const getGradeSortOrder = (cs: any): number => {
  const label = `${cs.class_name || ''} ${cs.grade_name || ''}`.toLowerCase()
  if (label.includes('preescolar') || label.includes('inicial')) return 0
  const gradoMatch = label.match(/(\d)(?:er|do|to|º|°)?\s*grado/)
  if (gradoMatch) return Number(gradoMatch[1])
  if (label.includes('primer grado')) return 1
  if (label.includes('segundo grado')) return 2
  if (label.includes('tercer grado')) return 3
  if (label.includes('cuarto grado')) return 4
  if (label.includes('quinto grado')) return 5
  if (label.includes('sexto grado')) return 6
  const anoMatch = label.match(/(\d)(?:er|do|to|º|°)?\s*a[ñn]o/)
  if (anoMatch) return 10 + Number(anoMatch[1])
  if (label.includes('primer a')) return 11
  if (label.includes('segundo a')) return 12
  if (label.includes('tercer a')) return 13
  if (label.includes('cuarto a')) return 14
  if (label.includes('quinto a')) return 15
  return 99
}

export const getClassSubjectLevelGroup = (cs: any): 'inicial' | 'primaria' | 'bachillerato' => {
  const level = String(cs.education_level || '').toLowerCase()
  const label = `${cs.class_name || ''} ${cs.grade_name || ''}`.toLowerCase()
  if (level === 'inicial' || label.includes('inicial') || label.includes('preescolar')) return 'inicial'
  if (level === 'primaria' || label.includes('grado')) return 'primaria'
  return 'bachillerato'
}

export const groupClassSubjectsByLevel = (list: any[]): GroupedClassSubjects[] => {
  const buckets: Record<'inicial' | 'primaria' | 'bachillerato', any[]> = {
    inicial: [],
    primaria: [],
    bachillerato: []
  }

  for (const cs of list || []) {
    buckets[getClassSubjectLevelGroup(cs)].push(cs)
  }

  const sortFn = (a: any, b: any) => {
    const orderDiff = getGradeSortOrder(a) - getGradeSortOrder(b)
    if (orderDiff !== 0) return orderDiff
    return String(a.subject_name || '').localeCompare(String(b.subject_name || ''), 'es')
  }

  const groups: GroupedClassSubjects[] = [
    { id: 'inicial', label: 'Educación Inicial', items: buckets.inicial.sort(sortFn) },
    { id: 'primaria', label: 'Educación Primaria', items: buckets.primaria.sort(sortFn) },
    { id: 'bachillerato', label: 'Bachillerato (Media General)', items: buckets.bachillerato.sort(sortFn) }
  ]

  return groups.filter(g => g.items.length > 0)
}
