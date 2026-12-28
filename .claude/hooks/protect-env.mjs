/**
 * Hook PreToolUse : refuse à l'agent toute modification d'un fichier .env.
 * Les outils d'édition sont bloqués à coup sûr. Pour le shell, on reconnaît les écritures
 * courantes (>, tee, sed -i, cp, rm…) ; un script qui cacherait le nom du fichier passerait.
 */
import { realpathSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { json } from 'node:stream/consumers'

const { tool_input: input = {}, cwd = process.cwd() } = await json(process.stdin)

/** Sans tenir compte de la casse : sur Mac et Windows, .ENV est le même fichier. */
const isEnv = (path) => basename(path).toLowerCase() === '.env'

function leadsToEnv(path) {
  if (isEnv(path)) return true
  try {
    return isEnv(realpathSync(resolve(cwd, path))) // un lien symbolique vers .env
  } catch {
    return false
  }
}

const ENV = String.raw`["']?(?:[^\s"'|;&<>()]*/)?\.env["']?(?=$|[\s|;&<>()])`
const REDIRECTION = new RegExp(String.raw`>\|?\s*${ENV}`, 'i')
const MENTION = new RegExp(String.raw`(?:^|[\s=])${ENV}`, 'i')
const WRITER =
  /(?:^|[\s(/])(?:tee|cp|mv|rm|unlink|shred|touch|truncate|dd|install|ln|rsync|chmod|chown|ed|ex|vim?|nano|sponge|set-content|add-content|out-file|(?:sed|perl|ruby)\s(?:.*\s)?-\w*i\S*|git\s+(?:checkout|restore|rm|mv|clean))(?=\s|$)/i

const writesEnv = (command) =>
  REDIRECTION.test(command) ||
  command.split(/[|;&\n]+/).some((part) => WRITER.test(part) && MENTION.test(part))

const path = input.file_path ?? input.notebook_path
if ((path && leadsToEnv(path)) || (input.command && writesEnv(input.command))) {
  console.error(
    'Modification de .env refusée : ce fichier contient les secrets de l’utilisateur. ' +
      'Ne contourne pas ce blocage : dis à l’utilisateur quelle ligne changer, il le fera lui-même.',
  )
  process.exit(2)
}
