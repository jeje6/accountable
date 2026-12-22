import { api, type Pipeline } from '../../lib/api'
import { applyMove, replay, type Move } from '../../lib/board'
import { toast } from '../../components/toast'
import { lockPipeline, queryClient, refreshAll } from '../../queryClient'

const KEY = ['pipeline']

let confirmed: Pipeline | undefined
let waiting: Move[] = []

const show = (board: Pipeline) => queryClient.setQueryData<Pipeline>(KEY, board)

/**
 * Montre le déplacement tout de suite, puis l'envoie. Les envois partent un par
 * un, dans l'ordre. Un refus retire ce déplacement et garde les suivants.
 */
export function moveCard(move: Move) {
  const board = queryClient.getQueryData<Pipeline>(KEY)
  if (!board) return
  show(applyMove(board, move))
  waiting.push(move)
  if (waiting.length === 1) {
    confirmed = board
    void send()
  }
}

async function send() {
  const unlock = lockPipeline()
  while (waiting.length > 0) {
    const move = waiting[0]
    try {
      confirmed = await api.moveDeal(move.id, move.stage, move.index)
    } catch (error) {
      const reason = error instanceof Error ? ` ${error.message}` : ''
      toast(`Le déplacement a échoué, la carte est revenue à sa place.${reason}`, 'error')
    }
    waiting = waiting.slice(1)
    if (confirmed) show(replay(confirmed, waiting))
  }
  unlock()
  refreshAll()
}
