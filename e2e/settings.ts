import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export const API_PORT = 8001
export const WEB_PORT = 5174
export const API_URL = `http://127.0.0.1:${API_PORT}`
export const WEB_URL = `http://localhost:${WEB_PORT}`

/** La base des tests, hors du projet : jamais data/accountable.db. */
export const DATABASE = join(tmpdir(), 'accountable-e2e', 'e2e.db')

if (resolve(DATABASE) === resolve('data', 'accountable.db')) {
  throw new Error('Les tests refusent d’utiliser data/accountable.db')
}
