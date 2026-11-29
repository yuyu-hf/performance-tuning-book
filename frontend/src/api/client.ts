import type { components } from './schema'

export type GachaListItem = components['schemas']['GachaListItem']
export type ListGachasResponse = components['schemas']['ListGachasResponse']
export type GachaDetail = components['schemas']['GachaDetail']
export type GachaGoods = components['schemas']['GachaGoods']
export type GachaDrawGoods = components['schemas']['GachaDrawGoods']
export type GachaDrawBatchResult = components['schemas']['GachaDrawBatchResult']
export type GachaResultsPage = components['schemas']['GachaResultsPage']
export type GachaResultItem = components['schemas']['GachaResultItem']
export type Profile = components['schemas']['Profile']
export type CoinHistoriesPage = components['schemas']['CoinHistoriesPage']
export type CoinHistoryEvent = components['schemas']['CoinHistoryEvent']
export type AuthSignInResponse = components['schemas']['AuthSignInResponse']

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080'

let accessToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token?.trim() || null
}

export function getAccessToken() {
  return accessToken
}

export function setOnUnauthorized(handler: (() => void) | null) {
  onUnauthorized = handler
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  const res = await fetch(`${baseURL}${path}`, { ...init, headers })
  if (!res.ok) {
    if (res.status === 401 && accessToken) {
      onUnauthorized?.()
    }
    let message = res.statusText
    try {
      const body = (await res.json()) as { message?: string }
      if (body.message) message = body.message
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return (await res.json()) as T
}

export const api = {
  health: () => request<void>('/health'),

  signUp: (email: string) =>
    request<void>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  signIn: (email: string) =>
    request<AuthSignInResponse>('/auth/signin', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  signOut: () =>
    request<void>('/auth/signout', {
      method: 'POST',
    }),

  listGachas: (category?: string | null) => {
    const q = category?.trim()
    const path = q ? `/gachas?category=${encodeURIComponent(q)}` : '/gachas'
    return request<ListGachasResponse>(path)
  },

  getGacha: (id: number) => request<GachaDetail>(`/gachas/${id}`),

  startGacha: (id: number, count = 1) =>
    request<GachaDrawBatchResult>(`/gachas/${id}/start`, {
      method: 'POST',
      body: JSON.stringify({ count }),
    }),

  getResults: (limit: number, offset: number) =>
    request<GachaResultsPage>(
      `/gachas/results?limit=${limit}&offset=${offset}`,
    ),

  refundResults: (gachaResultIds: number[]) =>
    request<void>('/gachas/results/refund', {
      method: 'POST',
      body: JSON.stringify({ gacha_result_ids: gachaResultIds }),
    }),

  charge: (amount: number) =>
    request<void>('/charge', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),

  getProfile: () => request<Profile>('/profiles'),

  getHistories: (limit: number, offset: number) =>
    request<CoinHistoriesPage>(`/coin_histories?limit=${limit}&offset=${offset}`),
}
