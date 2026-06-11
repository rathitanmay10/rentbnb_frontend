import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './generated'
import { useAuthStore } from '@/store/auth'
import { apiBase } from '@/lib/utils'

let isRefreshing = false

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    const { access, tenantId } = useAuthStore.getState()
    if (access) {
      request.headers.set('Authorization', `Bearer ${access}`)
    }
    // Always send tenant-id when known (public endpoints like GET /properties/ scope by it,
    // not by JWT). Empty for SUPER_ADMIN, so the header is correctly omitted for them.
    if (tenantId) {
      request.headers.set('tenant-id', tenantId)
    }
    return request
  },
  async onResponse({ response, request }) {
    if (response.status === 401 && !isRefreshing) {
      const { refresh, setTokens, clearAuth } = useAuthStore.getState()
      if (!refresh) {
        clearAuth()
        window.location.href = '/login'
        return response
      }
      isRefreshing = true
      try {
        const res = await fetch(`${apiBase()}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        })
        if (!res.ok) throw new Error('refresh_failed')
        const tokens = (await res.json()) as { access: string; refresh: string }
        setTokens(tokens.access, tokens.refresh)
        return fetch(
          new Request(request, {
            headers: new Headers({
              ...Object.fromEntries(request.headers.entries()),
              Authorization: `Bearer ${tokens.access}`,
            }),
          })
        )
      } catch {
        clearAuth()
        window.location.href = '/login'
      } finally {
        isRefreshing = false
      }
    }
    return response
  },
}

export const apiClient = createClient<paths>({ baseUrl: apiBase() })
apiClient.use(authMiddleware)
