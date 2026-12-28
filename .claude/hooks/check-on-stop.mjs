/**
 * Hook Stop : lance `npm run check:quick` à la fin de chaque tour de l'agent.
 * Un premier échec bloque et renvoie les erreurs à l'agent. Au passage suivant
 * (stop_hook_active), le hook vérifie encore, mais ne bloque plus : jamais de boucle.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { json } from 'node:stream/consumers'

const ROOT = resolve(import.meta.dirname, '../..')
const MAX_LENGTH = 9000 // Claude Code coupe au-delà de 10 000 caractères.

const { stop_hook_active: alreadyBlocked = false } = await json(process.stdin)
const tellUser = (systemMessage) => console.log(JSON.stringify({ systemMessage }))

const { engines } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const needed = Number(engines.node.match(/\d+/)[0])
const major = (version) => Number(version.replace('v', '').split('.')[0])

/** Le PATH avec un Node assez récent, pris dans nvm si celui du terminal est trop vieux. */
function pathWithNode() {
  if (major(process.version) >= needed) return process.env.PATH
  const folder = join(process.env.NVM_DIR ?? join(homedir(), '.nvm'), 'versions/node')
  const versions = existsSync(folder) ? readdirSync(folder) : []
  const version = versions.find((name) => major(name) >= needed)
  return version && [join(folder, version, 'bin'), process.env.PATH].join(delimiter)
}

/** Les lignes des seules tâches en échec ; concurrently les préfixe par « [tâche] ». */
function failures(output) {
  const failed = [...output.matchAll(/^((?:\[[^\]]+\] )+).*exited with code [1-9]\d*$/gm)]
    .map((match) => match[1])
    .filter((prefix, _, all) => !all.some((other) => other !== prefix && other.startsWith(prefix)))
  if (failed.length === 0) return output.slice(-MAX_LENGTH)
  const share = Math.floor(MAX_LENGTH / failed.length)
  return failed
    .map((prefix) => {
      const lines = output.split('\n').filter((line) => line.startsWith(prefix))
      const text = lines.map((line) => line.slice(prefix.length)).join('\n')
      return `${prefix.trim()}\n${text.trim().slice(-share)}`
    })
    .join('\n\n')
}

const PATH = pathWithNode()
if (!PATH) {
  tellUser(`check:quick n’a pas été lancé : il faut Node ${needed} ou plus (ici ${process.version}).`)
  process.exit(0)
}

const { status, stdout, stderr } = spawnSync('npm run check:quick', {
  cwd: ROOT,
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, PATH, NO_COLOR: '1', DEBUG_PRINT_LIMIT: '0' },
})

if (status !== 0 && alreadyBlocked) {
  tellUser('npm run check:quick échoue encore après une tentative de correction.')
} else if (status !== 0) {
  console.error(`npm run check:quick a échoué. Corrige, sans affaiblir de règle :\n`)
  console.error(failures(`${stdout}\n${stderr}`))
  process.exitCode = 2
}
