import { defineStore } from 'pinia'
import { clearApiCache } from '~/composables/useApi'

function isHttpsContext() {
  if (import.meta.client) {
    return window.location.protocol === 'https:'
  }
  return process.env.NODE_ENV === 'production' && !process.env.LOCAL_TEST
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null,
    token: null,
    sessionId: null,
    isAuthenticated: false,
    twoFactorPending: false,
    passwordChangePending: false,
    twoFactorEnrollmentPending: false,
    tempToken: null,
    tempUser: null,
    twoFactorMeta: null
  }),

  getters: {
    getUser: (state) => state.user,
    getToken: (state) => state.token,
    getSessionId: (state) => state.sessionId,
    isLoggedIn: (state) => state.isAuthenticated,
    is2FAPending: (state) => state.twoFactorPending,
    isPasswordChangePending: (state) => state.passwordChangePending,
    is2FAEnrollmentPending: (state) => state.twoFactorEnrollmentPending,
    userRole: (state) => state.user?.role || null
  },

  actions: {
    _commitSession(response) {
      clearApiCache()
      this.token = response.accessToken
      this.sessionId = response.session_id || null
      this.user = response.user
      this.isAuthenticated = true
      this.twoFactorPending = false
      this.passwordChangePending = false
      this.twoFactorEnrollmentPending = false
      this.tempToken = null
      this.tempUser = null
      this.twoFactorMeta = null

      const isSecure = isHttpsContext()
      const sessionCookie = useCookie('session_token', { sameSite: 'lax', secure: isSecure })
      sessionCookie.value = response.accessToken

      const sessionIdCookie = useCookie('session_id', { sameSite: 'lax', secure: isSecure })
      sessionIdCookie.value = response.session_id || ''

      if (import.meta.client) {
        sessionStorage.setItem('token', response.accessToken)
        sessionStorage.setItem('session_id', response.session_id || '')
        sessionStorage.setItem('user', JSON.stringify(response.user))
        sessionStorage.removeItem('temp_2fa_token')
        sessionStorage.removeItem('temp_2fa_user')
        sessionStorage.removeItem('temp_2fa_meta')
        sessionStorage.removeItem('temp_pwd_token')
        sessionStorage.removeItem('temp_enroll_token')
        sessionStorage.removeItem('simulated_role')

        localStorage.removeItem('token')
        localStorage.removeItem('user')
        localStorage.removeItem('simulated_role')
        localStorage.removeItem('feathers-jwt')
        localStorage.removeItem('school_jwt')
      }
    },

    _clearStaleSessionTokens() {
      try {
        const sessionCookie = useCookie('session_token')
        if (sessionCookie) sessionCookie.value = null
        const sessionIdCookie = useCookie('session_id')
        if (sessionIdCookie) sessionIdCookie.value = null
      } catch (_) {}
      this.token = null
      this.sessionId = null
      this.user = null
      this.isAuthenticated = false
      if (import.meta.client) {
        sessionStorage.removeItem('token')
        sessionStorage.removeItem('session_id')
        sessionStorage.removeItem('user')
      }
    },

    _applyAuthTransition(response) {
      if (response.password_change_required) {
        this._clearStaleSessionTokens()
        this.passwordChangePending = true
        this.twoFactorPending = false
        this.twoFactorEnrollmentPending = false
        this.tempToken = response.temp_token
        this.tempUser = response.user
        if (import.meta.client) {
          sessionStorage.setItem('temp_pwd_token', response.temp_token)
          sessionStorage.setItem('temp_2fa_user', JSON.stringify(response.user))
        }
        return response
      }

      if (response.two_factor_enrollment_required) {
        this._clearStaleSessionTokens()
        this.twoFactorEnrollmentPending = true
        this.passwordChangePending = false
        this.twoFactorPending = false
        this.tempToken = response.temp_token
        this.tempUser = response.user
        this.twoFactorMeta = {
          bot_configured: response.bot_configured,
          bot_username: response.bot_username
        }
        if (import.meta.client) {
          sessionStorage.setItem('temp_enroll_token', response.temp_token)
          sessionStorage.setItem('temp_2fa_user', JSON.stringify(response.user))
          sessionStorage.setItem('temp_2fa_meta', JSON.stringify(this.twoFactorMeta))
        }
        return response
      }

      if (response.two_factor_required) {
        this._clearStaleSessionTokens()
        this.twoFactorPending = true
        this.passwordChangePending = false
        this.twoFactorEnrollmentPending = false
        this.tempToken = response.temp_token
        this.tempUser = response.user
        this.twoFactorMeta = {
          two_factor_method: response.two_factor_method || 'totp',
          telegram_username: response.telegram_username || null,
          otp_ttl_seconds: response.otp_ttl_seconds || 300,
          otp_sent: response.otp_sent !== false,
          otp_delivery_note: response.otp_delivery_note || null
        }
        if (import.meta.client) {
          sessionStorage.setItem('temp_2fa_token', response.temp_token)
          sessionStorage.setItem('temp_2fa_user', JSON.stringify(response.user))
          sessionStorage.setItem('temp_2fa_meta', JSON.stringify(this.twoFactorMeta))
        }
        return response
      }

      if (response.accessToken) {
        this._commitSession(response)
      }
      return response
    },

    async login(email, password) {
      const config = useRuntimeConfig()
      const response = await $fetch(`${config.public.apiBase}/authentication`, {
        method: 'POST',
        timeout: 12000,
        headers: { 'X-Client-Time': String(Date.now()) },
        body: {
          strategy: 'local',
          email: String(email || '').trim().toLowerCase(),
          password
        }
      })
      return this._applyAuthTransition(response)
    },

    async changeTemporaryPassword(newPassword) {
      const config = useRuntimeConfig()
      const tempToken = this.tempToken || (import.meta.client ? sessionStorage.getItem('temp_pwd_token') : null)
      if (!tempToken) {
        throw new Error('La sesión temporal para cambiar tu contraseña ha expirado. Inicia sesión nuevamente.')
      }

      const response = await $fetch(`${config.public.apiBase}/password-change`, {
        method: 'POST',
        body: {
          temp_token: tempToken,
          new_password: newPassword
        }
      })
      return this._applyAuthTransition(response)
    },

    async verifyTwoFactor(code) {
      const config = useRuntimeConfig()
      const tempToken = this.tempToken || (import.meta.client ? sessionStorage.getItem('temp_2fa_token') : null)
      if (!tempToken) {
        throw new Error('Sesión de verificación 2FA no encontrada o expirada.')
      }

      const response = await $fetch(`${config.public.apiBase}/two-factor`, {
        method: 'POST',
        body: {
          action: 'challenge',
          temp_token: tempToken,
          code
        }
      })

      this._commitSession(response)
      return response
    },

    async resendTelegramOtp() {
      const config = useRuntimeConfig()
      const tempToken = this.tempToken || (import.meta.client ? sessionStorage.getItem('temp_2fa_token') : null)
      if (!tempToken) {
        throw new Error('Sesión de verificación 2FA expirada.')
      }
      return await $fetch(`${config.public.apiBase}/two-factor`, {
        method: 'POST',
        body: {
          action: 'telegram_resend_otp',
          temp_token: tempToken
        }
      })
    },

    async initTelegramLink(useEnrollmentToken = false) {
      const config = useRuntimeConfig()
      if (useEnrollmentToken) {
        const tempToken = this.tempToken || (import.meta.client ? sessionStorage.getItem('temp_enroll_token') : null)
        return await $fetch(`${config.public.apiBase}/two-factor`, {
          method: 'POST',
          body: { action: 'telegram_link_init', temp_token: tempToken }
        })
      }
      return await $fetch(`${config.public.apiBase}/two-factor`, {
        method: 'POST',
        headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
        body: { action: 'telegram_link_init' }
      })
    },

    async checkTelegramLinkStatus(useEnrollmentToken = false) {
      const config = useRuntimeConfig()
      if (useEnrollmentToken) {
        const tempToken = this.tempToken || (import.meta.client ? sessionStorage.getItem('temp_enroll_token') : null)
        return await $fetch(`${config.public.apiBase}/two-factor`, {
          method: 'POST',
          body: { action: 'telegram_link_status', temp_token: tempToken }
        })
      }
      return await $fetch(`${config.public.apiBase}/two-factor`, {
        method: 'POST',
        headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
        body: { action: 'telegram_link_status' }
      })
    },

    async completeTelegramEnrollment() {
      const config = useRuntimeConfig()
      const tempToken = this.tempToken || (import.meta.client ? sessionStorage.getItem('temp_enroll_token') : null)
      const response = await $fetch(`${config.public.apiBase}/two-factor`, {
        method: 'POST',
        body: { action: 'complete_enrollment', temp_token: tempToken }
      })
      this._commitSession(response)
      return response
    },

    cancelPendingAuth() {
      this.twoFactorPending = false
      this.passwordChangePending = false
      this.twoFactorEnrollmentPending = false
      this.tempToken = null
      this.tempUser = null
      this.twoFactorMeta = null
      if (import.meta.client) {
        sessionStorage.removeItem('temp_2fa_token')
        sessionStorage.removeItem('temp_2fa_user')
        sessionStorage.removeItem('temp_2fa_meta')
        sessionStorage.removeItem('temp_pwd_token')
        sessionStorage.removeItem('temp_enroll_token')
      }
    },

    cancelTwoFactor() {
      this.cancelPendingAuth()
    },

    async logout() {
      clearApiCache()
      try {
        const sessionCookie = useCookie('session_token')
        if (sessionCookie) sessionCookie.value = null
        const sessionIdCookie = useCookie('session_id')
        if (sessionIdCookie) sessionIdCookie.value = null
      } catch (_) {}

      const currentToken = this.token || (import.meta.client ? sessionStorage.getItem('token') : null)

      this.token = null
      this.sessionId = null
      this.user = null
      this.isAuthenticated = false
      this.cancelPendingAuth()

      if (import.meta.client) {
        sessionStorage.removeItem('token')
        sessionStorage.removeItem('session_id')
        sessionStorage.removeItem('user')
        sessionStorage.removeItem('simulated_role')
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        localStorage.removeItem('simulated_role')
        localStorage.removeItem('feathers-jwt')
        localStorage.removeItem('school_jwt')
      }

      if (currentToken) {
        try {
          const config = useRuntimeConfig()
          await $fetch(`${config.public.apiBase}/authentication`, {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${currentToken}`
            }
          })
        } catch (_) {}
      }
    },

    async checkAuth() {
      // Restore pending interactive auth flows from sessionStorage on refresh
      if (import.meta.client) {
        const savedPwdToken = sessionStorage.getItem('temp_pwd_token')
        const savedEnrollToken = sessionStorage.getItem('temp_enroll_token')
        const saved2FAToken = sessionStorage.getItem('temp_2fa_token')
        const savedTempUser = sessionStorage.getItem('temp_2fa_user')
        const savedMeta = sessionStorage.getItem('temp_2fa_meta')

        if (savedPwdToken && !this.passwordChangePending) {
          this.passwordChangePending = true
          this.tempToken = savedPwdToken
          if (savedTempUser) try { this.tempUser = JSON.parse(savedTempUser) } catch (_) {}
        } else if (savedEnrollToken && !this.twoFactorEnrollmentPending) {
          this.twoFactorEnrollmentPending = true
          this.tempToken = savedEnrollToken
          if (savedTempUser) try { this.tempUser = JSON.parse(savedTempUser) } catch (_) {}
          if (savedMeta) try { this.twoFactorMeta = JSON.parse(savedMeta) } catch (_) {}
        } else if (saved2FAToken && !this.twoFactorPending) {
          this.twoFactorPending = true
          this.tempToken = saved2FAToken
          if (savedTempUser) try { this.tempUser = JSON.parse(savedTempUser) } catch (_) {}
          if (savedMeta) try { this.twoFactorMeta = JSON.parse(savedMeta) } catch (_) {}
        }
      }

      if (this.passwordChangePending || this.twoFactorEnrollmentPending || this.twoFactorPending) {
        return false
      }

      let token = null
      try {
        const sessionCookie = useCookie('session_token')
        token = sessionCookie.value || null
      } catch (_) {}

      if (!token && import.meta.client) {
        token = sessionStorage.getItem('token')
      }

      if (!token) {
        this.token = null
        this.sessionId = null
        this.user = null
        this.isAuthenticated = false
        if (import.meta.client) {
          sessionStorage.removeItem('token')
          sessionStorage.removeItem('session_id')
          sessionStorage.removeItem('user')
          sessionStorage.removeItem('simulated_role')
        }
        return false
      }

      try {
        const config = useRuntimeConfig()
        const reqHeaders = {
          Authorization: `Bearer ${token}`
        }
        // Preserve the real browser User-Agent during Nuxt SSR reload so device-bound JWT verification succeeds
        if (import.meta.server) {
          try {
            const incoming = useRequestHeaders(['user-agent', 'x-forwarded-for'])
            if (incoming?.['user-agent']) reqHeaders['user-agent'] = incoming['user-agent']
            if (incoming?.['x-forwarded-for']) reqHeaders['x-forwarded-for'] = incoming['x-forwarded-for']
          } catch (_) {}
        }
        const response = await $fetch(`${config.public.apiBase}/authentication`, {
          method: 'GET',
          timeout: 10000,
          headers: reqHeaders
        })

        if (response && response.authenticated && response.user) {
          this.token = token
          this.sessionId = response.session_id || null
          this.user = response.user
          this.isAuthenticated = true

          if (import.meta.client) {
            sessionStorage.setItem('token', token)
            sessionStorage.setItem('user', JSON.stringify(response.user))
            if (response.session_id) {
              sessionStorage.setItem('session_id', response.session_id)
            }
          }
          return true
        } else {
          await this.logout()
          return false
        }
      } catch (_) {
        await this.logout()
        return false
      }
    },

    async requestPasswordReset(email) {
      const config = useRuntimeConfig()
      return await $fetch(`${config.public.apiBase}/password-reset`, {
        method: 'POST',
        body: { email }
      })
    },

    async verifyResetToken(token) {
      const config = useRuntimeConfig()
      return await $fetch(`${config.public.apiBase}/password-reset/${token}`, {
        method: 'GET'
      })
    },

    async resetPassword(token, password) {
      const config = useRuntimeConfig()
      return await $fetch(`${config.public.apiBase}/password-reset/${token}`, {
        method: 'PATCH',
        body: { token, password }
      })
    },

    async completeOAuthOnboarding(payload) {
      const config = useRuntimeConfig()
      const currentToken = this.token || (import.meta.client ? sessionStorage.getItem('token') : null)
      return await $fetch(`${config.public.apiBase}/oauth-onboarding`, {
        method: 'POST',
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
        body: payload
      })
    }
  }
})
