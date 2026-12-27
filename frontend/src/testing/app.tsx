/** L'application entière, face à un faux serveur : seul `fetch` est remplacé. */
import { cleanup, configure, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, expect, vi } from 'vitest'
import { App } from '../App'
import { queryClient } from '../queryClient'

interface Call {
  method: string
  path: string
  body: unknown
}

class Refusal {
  constructor(
    readonly status: number,
    readonly message: string,
    readonly fields: Record<string, string>,
  ) {}
}

export const refuse = (status: number, message: string, fields: Record<string, string> = {}) =>
  new Refusal(status, message, fields)

/**
 * Répond à « GET /contacts » et autres. `null` donne une réponse 204, une fonction est
 * appelée à chaque demande, et une route absente reçoit une erreur 500. Rend les écritures reçues.
 */
export function serve(routes: Record<string, unknown>) {
  const writes: Call[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const method = init.method ?? 'GET'
    const path = url.replace('/api', '')
    if (method !== 'GET')
      writes.push({ method, path, body: init.body && JSON.parse(String(init.body)) })
    const route = routes[`${method} ${path}`]
    const answer: unknown = typeof route === 'function' ? await route() : route
    if (answer === null) return new Response(null, { status: 204 })
    if (answer === undefined)
      return Response.json({ message: `Route absente : ${method} ${path}` }, { status: 500 })
    if (answer instanceof Refusal)
      return Response.json(
        { message: answer.message, fields: answer.fields },
        { status: answer.status },
      )
    return Response.json(answer)
  })
  return writes
}

export function setUpApp({ width = 0 } = {}) {
  configure({ asyncUtilTimeout: 5000 })
  beforeAll(() => {
    // Radix et les graphiques s'appuient sur des fonctions que jsdom n'a pas.
    Object.assign(Element.prototype, { hasPointerCapture: () => false, scrollIntoView: () => {} })
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: (entries: unknown[]) => void) {}
        observe() {
          this.callback([{ contentRect: { width } }])
        }
        unobserve() {}
        disconnect() {}
      },
    )
  })
  afterEach(() => {
    cleanup()
    queryClient.clear()
  })
}

export function openApp(path: string) {
  window.history.pushState(null, '', path)
  return render(<App />)
}

export const address = () => window.location.pathname + window.location.search

export const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }))

export async function fill(label: string, text: string) {
  const field = await screen.findByLabelText(label)
  await userEvent.clear(field)
  if (text) await userEvent.type(field, text)
}

export async function choose(field: string, option: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: field }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

export const toasted = (text: string) =>
  waitFor(() =>
    expect([...document.querySelectorAll('.toast')].map((t) => t.textContent)).toContain(text),
  )
