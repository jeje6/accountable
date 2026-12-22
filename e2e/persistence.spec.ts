import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { seed } from './helpers'

const PORT = 8002
const URL = `http://127.0.0.1:${PORT}/api`

async function start(database: string) {
  const server = spawn(
    'uv',
    ['run', '--directory', 'backend', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(PORT), '--log-level', 'warning'],
    { env: { ...process.env, ACCOUNTABLE_DB: database }, stdio: 'inherit' },
  )
  await expect.poll(() => fetch(`${URL}/health`).then((r) => r.ok, () => false), { timeout: 20_000 }).toBe(true)
  return async () => {
    server.kill()
    await once(server, 'exit')
    await expect.poll(() => fetch(`${URL}/health`).then(() => true, () => false)).toBe(false)
  }
}

const list = async (kind: string) => (await (await fetch(`${URL}/${kind}`)).json()) as { id: number; name: string }[]

test('les changements survivent à un redémarrage, et la remise à zéro les efface', async () => {
  test.setTimeout(60_000)
  const folder = mkdtempSync(join(tmpdir(), 'accountable-'))
  const database = join(folder, 'essai.db')
  let stop = await start(database)
  try {
    // Le premier démarrage a créé la base et l'a remplie.
    expect(await list('organizations')).toHaveLength(12)
    const headers = { 'Content-Type': 'application/json' }
    const added = await fetch(`${URL}/organizations`, { method: 'POST', headers, body: JSON.stringify({ name: 'Gardée' }) })
    expect(added.status).toBe(201)
    const [deal] = await list('deals')
    expect((await fetch(`${URL}/deals/${deal.id}`, { method: 'DELETE' })).status).toBe(204)

    await stop()
    stop = await start(database)
    expect((await list('organizations')).map((o) => o.name)).toContain('Gardée')
    expect(await list('deals')).toHaveLength(49)

    // Comme `npm run seed`, pendant que l'application tourne.
    seed(database)
    const names = (await list('organizations')).map((o) => o.name)
    expect(names).toHaveLength(12)
    expect(names).not.toContain('Gardée')
    expect(await list('deals')).toHaveLength(50)
  } finally {
    await stop()
    rmSync(folder, { recursive: true, force: true })
  }
})
