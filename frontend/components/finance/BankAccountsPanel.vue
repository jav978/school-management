<template>
  <section class="surface-card rounded-xl overflow-hidden" data-testid="bank-accounts-panel">
    <!-- Header Bar -->
    <div class="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)]">
      <button
        type="button"
        @click="expanded = !expanded"
        class="flex items-center gap-2 text-left cursor-pointer"
      >
        <ui-icon name="finance" size="sm" class="text-[var(--primary)]" />
        <div>
          <p class="text-xs sm:text-sm font-bold text-[var(--text-heading)] leading-tight">
            Cuentas Bancarias y Datos de Pago (2026–2027)
          </p>
          <p class="text-[11px] text-[var(--text-muted)]">
            {{ info.holder_name || 'Asociación Civil U.E. Colegio Santa Luisa' }} · RIF: {{ info.rif || 'J-31562801-5' }}
          </p>
        </div>
      </button>

      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="canEdit"
          type="button"
          @click="openEditModal"
          class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ui-icon name="edit" size="xs" />
          <span>Editar cuentas</span>
        </button>
        <button
          v-if="canEdit"
          type="button"
          :disabled="notifying"
          @click="notifyParents"
          class="btn-primary px-2.5 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <ui-icon :name="notifying ? 'loader' : 'bell'" size="xs" :class="notifying ? 'animate-spin' : ''" />
          <span>{{ notifying ? 'Enviando...' : 'Enviar a representantes' }}</span>
        </button>
        <button
          type="button"
          @click="expanded = !expanded"
          class="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-heading)] px-2 py-1 cursor-pointer"
        >
          {{ expanded ? 'Ocultar' : 'Ver cuentas' }}
        </button>
      </div>
    </div>

    <!-- Body -->
    <div v-if="expanded" class="p-4 space-y-4">
      <div v-if="loading" class="text-xs text-[var(--text-muted)] py-4 text-center">Cargando cuentas bancarias...</div>

      <template v-else>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            v-for="acc in info.accounts"
            :key="acc.id || acc.bank_code"
            class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-2.5"
          >
            <div class="flex items-start justify-between gap-2">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-blue-900 dark:text-blue-300">
                  {{ acc.bank_name }} ({{ acc.bank_code }})
                </p>
                <p class="text-[11px] font-semibold text-slate-700 dark:text-slate-200">{{ acc.title }}</p>
              </div>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                {{ acc.account_type || 'Cuenta Corriente' }}
              </span>
            </div>

            <div class="space-y-1.5 text-xs">
              <div class="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-lg px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700/70">
                <span class="font-mono text-[11px] text-slate-800 dark:text-slate-100 select-all">{{ acc.account_number }}</span>
                <button type="button" @click="copyText(acc.account_number, 'Número de cuenta')" class="text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer">
                  Copiar
                </button>
              </div>
              <div class="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-lg px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700/70">
                <span class="text-[11px] text-slate-700 dark:text-slate-200">
                  Pago Móvil: <strong class="font-mono">{{ acc.pago_movil_phone }}</strong> · RIF <strong class="font-mono">{{ acc.pago_movil_rif || info.rif }}</strong>
                </span>
                <button
                  type="button"
                  @click="copyText(`${acc.bank_code} ${acc.pago_movil_phone} ${acc.pago_movil_rif || info.rif}`, 'Datos Pago Móvil')"
                  class="text-[11px] font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Copiar
                </button>
              </div>
            </div>

            <ul v-if="Array.isArray(acc.concepts) && acc.concepts.length > 0" class="space-y-0.5 pt-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc list-inside">
              <li v-for="(c, i) in acc.concepts" :key="i">{{ c }}</li>
            </ul>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)] text-[11px] text-[var(--text-muted)]">
          <span>
            <strong>Notificar pagos:</strong> {{ info.notification_email }} · {{ info.notification_phone }}
          </span>
          <span>
            <strong>Horario:</strong> {{ info.office_hours }} · {{ info.due_note }}
          </span>
        </div>
      </template>
    </div>

    <!-- Edit Modal (Admin / Staff) -->
    <ui-modal :show="showEdit" title="Editar Cuentas Bancarias y Datos de Pago" size="lg" @close="showEdit = false">
      <div class="space-y-4 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ui-form-input v-model="editForm.holder_name" label="Nombre del titular" />
          <ui-form-input v-model="editForm.rif" label="RIF" />
          <ui-form-input v-model="editForm.notification_email" label="Correo para comprobantes" />
          <ui-form-input v-model="editForm.notification_phone" label="Teléfono / WhatsApp" />
          <ui-form-input v-model="editForm.office_hours" label="Horario de atención" />
          <ui-form-input v-model="editForm.due_note" label="Nota de fecha de pago" />
        </div>

        <div
          v-for="(acc, idx) in editForm.accounts"
          :key="`edit-acc-${idx}`"
          class="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-3"
        >
          <p class="font-bold text-slate-900 dark:text-white">{{ acc.bank_name }} ({{ acc.bank_code }})</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ui-form-input v-model="acc.title" label="Concepto / Descripción" />
            <ui-form-input v-model="acc.bank_name" label="Banco" />
            <ui-form-input v-model="acc.bank_code" label="Código banco (ej. 0134)" />
            <ui-form-input v-model="acc.account_number" label="Número de cuenta corriente" />
            <ui-form-input v-model="acc.pago_movil_phone" label="Teléfono Pago Móvil" />
            <ui-form-input v-model="acc.pago_movil_rif" label="RIF Pago Móvil" />
          </div>
        </div>
      </div>

      <template #footer>
        <button type="button" class="btn-secondary" @click="showEdit = false">Cancelar</button>
        <button type="button" class="btn-primary" :disabled="saving" @click="saveInfo">
          {{ saving ? 'Guardando...' : 'Guardar cambios' }}
        </button>
      </template>
    </ui-modal>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useApi } from '~/composables/useApi'
import { useAuthStore } from '~/stores/auth'
import { useToast } from '~/composables/useToast'

const api = useApi()
const authStore = useAuthStore()
const toast = useToast()

const canEdit = computed(() => ['admin', 'staff'].includes(authStore.userRole || ''))
const expanded = ref(authStore.userRole === 'parent')
const loading = ref(true)
const saving = ref(false)
const notifying = ref(false)
const showEdit = ref(false)

const info = ref<any>({
  holder_name: 'Asociación Civil U.E. Colegio Santa Luisa',
  rif: 'J-31562801-5',
  notification_email: 'staluisainscripciones@gmail.com',
  notification_phone: '0412-0999773',
  office_hours: '07:30 am a 12:00 pm',
  due_note: 'La mensualidad se pagará los primeros cinco (05) días de cada mes.',
  accounts: []
})

const editForm = ref<any>({ accounts: [] })

const fetchInfo = async () => {
  loading.value = true
  try {
    const res: any = await api.service('payment-instructions').find({})
    if (res && typeof res === 'object' && Array.isArray(res.accounts)) {
      info.value = res
    }
  } catch (_) {}
  finally {
    loading.value = false
  }
}

const openEditModal = () => {
  editForm.value = JSON.parse(JSON.stringify(info.value))
  showEdit.value = true
}

const saveInfo = async () => {
  saving.value = true
  try {
    const saved: any = await api.service('payment-instructions').create(editForm.value)
    info.value = saved || editForm.value
    showEdit.value = false
    toast.success('Cuentas bancarias actualizadas correctamente')
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudieron guardar los cambios')
  } finally {
    saving.value = false
  }
}

const notifyParents = async () => {
  notifying.value = true
  try {
    const res: any = await api.service('payment-instructions').create({ action: 'notify_parents' })
    toast.success(`Aviso enviado a ${res?.notified ?? 0} representante(s) en su campana`)
  } catch (err: any) {
    toast.error(err?.data?.message || 'No se pudo enviar el aviso')
  } finally {
    notifying.value = false
  }
}

const copyText = async (text: string, label: string) => {
  try {
    await navigator.clipboard.writeText(String(text || ''))
    toast.success(`${label} copiado`)
  } catch {
    toast.warning('No se pudo copiar automáticamente')
  }
}

onMounted(fetchInfo)
</script>
