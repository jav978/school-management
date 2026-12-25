<template>
  <component
    :is="resolvedIcon"
    :size="pixelSize"
    :stroke-width="strokeWidth"
    class="inline-block flex-shrink-0"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  Briefcase,
  UserCheck,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarRange,
  ClipboardList,
  NotebookPen,
  FileCheck2,
  Award,
  CheckCircle2,
  ShieldAlert,
  FileSpreadsheet,
  Medal,
  IdCard,
  Backpack,
  Wallet,
  Megaphone,
  BarChart3,
  MessageSquareHeart,
  UserCog,
  History,
  DatabaseBackup,
  Settings,
  BookMarked,
  Search,
  Bell,
  Mail,
  Sun,
  Moon,
  Globe,
  Menu,
  X,
  Plus,
  Pencil,
  Trash2,
  Check,
  AlertTriangle,
  Download,
  Printer,
  Shield,
  Calendar,
  LogOut,
  User,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  RefreshCw,
  Filter,
  Eye,
  Lock,
  Unlock,
  CircleHelp,
  Sparkles,
  Brain,
  TrendingUp,
  AlertCircle,
  FileText,
  Layers,
  Loader2,
  CheckSquare,
  KeyRound,
  Send,
  Copy,
  QrCode,
  Smartphone,
  EyeOff,
  RotateCcw,
  ShieldCheck
} from 'lucide-vue-next'

const props = withDefaults(defineProps<{
  icon?: string
  name?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  strokeWidth?: number
}>(), {
  icon: '',
  name: '',
  size: 'md',
  strokeWidth: 1.75
})

const iconMap: Record<string, any> = {
  dashboard: LayoutDashboard,
  students: GraduationCap,
  teachers: Users,
  staff: Briefcase,
  parents: UserCheck,
  subjects: BookOpen,
  classrooms: Building2,
  schedules: CalendarClock,
  academicYears: CalendarRange,
  'academic-years': CalendarRange,
  planning: ClipboardList,
  assignments: NotebookPen,
  exams: FileCheck2,
  grades: Award,
  attendance: CheckCircle2,
  behavior: ShieldAlert,
  boletas: FileSpreadsheet,
  certificates: Medal,
  idcards: IdCard,
  supplies: Backpack,
  finance: Wallet,
  account: Wallet,
  communication: Megaphone,
  notice: Megaphone,
  reports: BarChart3,
  feedback: MessageSquareHeart,
  users: UserCog,
  audit: History,
  'audit-logs': History,
  backups: DatabaseBackup,
  settings: Settings,
  documentation: BookMarked,
  search: Search,
  bell: Bell,
  mail: Mail,
  sun: Sun,
  moon: Moon,
  globe: Globe,
  menu: Menu,
  x: X,
  close: X,
  plus: Plus,
  edit: Pencil,
  trash: Trash2,
  check: Check,
  alert: AlertTriangle,
  download: Download,
  print: Printer,
  shield: Shield,
  calendar: Calendar,
  logout: LogOut,
  user: User,
  chevronDown: ChevronDown,
  chevronRight: ChevronRight,
  arrowRight: ArrowRight,
  refresh: RefreshCw,
  filter: Filter,
  eye: Eye,
  lock: Lock,
  unlock: Unlock,
  sparkles: Sparkles,
  brain: Brain,
  trendingUp: TrendingUp,
  alertCircle: AlertCircle,
  fileText: FileText,
  layers: Layers,
  loader: Loader2,
  checkSquare: CheckSquare,
  key: KeyRound,
  send: Send,
  telegram: Send,
  copy: Copy,
  qrCode: QrCode,
  smartphone: Smartphone,
  eyeOff: EyeOff,
  rotateCcw: RotateCcw,
  shieldCheck: ShieldCheck
}

const pixelMap: Record<string, number> = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 20,
  xl: 24
}

const resolvedIcon = computed(() => {
  const key = (props.name || props.icon || '').trim()
  return iconMap[key] || CircleHelp
})

const pixelSize = computed(() => pixelMap[props.size] || 18)
</script>
