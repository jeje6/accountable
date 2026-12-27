/**
 * Déplacement d'une carte avant la réponse du serveur.
 *
 * Seule copie des règles du backend dans le navigateur : mêmes cas de test que
 * backend/tests/test_move.py, et la réponse du serveur a toujours le dernier mot.
 */

import {
  OPEN_STAGES,
  type Deal,
  type Pipeline,
  type PipelineColumn,
  type Stage,
  type Totals,
} from './api'

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
}

export interface Move {
  id: number
  stage: Stage
  /** Compté une fois la carte retirée de son ancienne place. */
  index: number
}

export const isOpen = (stage: Stage) => (OPEN_STAGES as readonly Stage[]).includes(stage)

const toCents = (value: number) => Math.round(value * 100)

/** En centimes × pour cent, arrondi une seule fois, à la fin. */
export function totals(deals: Deal[]): Totals {
  const value = deals.reduce((sum, deal) => sum + toCents(deal.value), 0)
  const expected = deals.reduce((sum, deal) => sum + toCents(deal.value) * deal.probability, 0)
  return {
    count: deals.length,
    value: value / 100,
    expected_revenue: Math.floor((expected + 50) / 100) / 100,
  }
}

function column(stage: Stage, deals: Deal[]): PipelineColumn {
  const numbered = deals.map((deal, position) =>
    deal.position === position ? deal : { ...deal, position },
  )
  return { stage, ...totals(numbered), deals: numbered }
}

export function applyMove(board: Pipeline, move: Move): Pipeline {
  const deal = board.stages.flatMap((c) => c.deals).find((d) => d.id === move.id)
  if (!deal) return board
  const moved: Deal = { ...deal, stage: move.stage }
  if (deal.stage !== move.stage) {
    moved.probability = USUAL_PROBABILITY[move.stage]
    moved.expected_revenue = totals([moved]).expected_revenue
    // Une affaire fermée n'est jamais en retard ; pour le reste, le serveur dira.
    moved.is_late = deal.is_late && isOpen(move.stage)
  }
  const stages = board.stages.map((c) => {
    if (c.stage !== move.stage && c.stage !== deal.stage) return c
    const deals = c.deals.filter((d) => d.id !== move.id)
    if (c.stage === move.stage) deals.splice(move.index, 0, moved)
    return column(c.stage, deals)
  })
  return { stages, open: totals(stages.filter((c) => isOpen(c.stage)).flatMap((c) => c.deals)) }
}

/** Le tableau du serveur, plus les déplacements pas encore confirmés. */
export const replay = (confirmed: Pipeline, waiting: Move[]) => waiting.reduce(applyMove, confirmed)
