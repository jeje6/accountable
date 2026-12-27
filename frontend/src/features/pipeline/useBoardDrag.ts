import {
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { useRef, useState } from 'react'
import { STAGES, type Deal, type Pipeline, type Stage } from '../../lib/api'
import { STAGE_LABELS } from '../../lib/format'
import { lockPipeline, queryClient } from '../../queryClient'
import { moveCard } from './moveQueue'

/** Les cartes de chaque colonne, par identifiant, pendant un glissement. */
type Items = Record<Stage, number[]>

const isStage = (id: UniqueIdentifier): id is Stage => STAGES.includes(id as Stage)
const stageOf = (items: Items, id: UniqueIdentifier) =>
  isStage(id) ? id : STAGES.find((stage) => items[stage].includes(id as number))

/** Au-delà de cet écart à une colonne, la carte est hors du tableau. */
const REACH = 24

export function useBoardDrag(board: Pipeline) {
  const [items, setState] = useState<Items | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  // Les événements de dnd-kit se suivent plus vite que les rendus : la référence fait foi.
  const current = useRef<Items | null>(null)
  const unlock = useRef<(() => void) | null>(null)

  const setItems = (next: Items | null) => {
    current.current = next
    setState(next)
  }

  const deals = new Map<UniqueIdentifier, Deal>(
    board.stages.flatMap((c) => c.deals).map((d) => [d.id, d]),
  )

  /** D'abord la colonne sous le pointeur, puis la carte la plus proche dans cette colonne. */
  const collisionDetection: CollisionDetection = (args) => {
    const now = current.current
    if (!now) return []
    const { collisionRect, droppableContainers, droppableRects, pointerCoordinates } = args
    const x = pointerCoordinates?.x ?? collisionRect.left + collisionRect.width / 2
    let nearest: { stage: Stage; gap: number } | undefined
    for (const stage of STAGES) {
      const rect = droppableRects.get(stage)
      if (!rect) continue
      const gap = Math.max(rect.left - x, x - rect.right, 0)
      if (!nearest || gap < nearest.gap) nearest = { stage, gap }
    }
    if (!nearest || nearest.gap > REACH) return []
    const { stage } = nearest
    const cards = droppableContainers.filter(({ id }) => now[stage].includes(id as number))
    if (cards.length === 0) return [{ id: stage }]
    return closestCenter({ ...args, droppableContainers: cards })
  }

  /** Haut et bas : la carte voisine. Gauche et droite : la même hauteur dans la colonne voisine. */
  const coordinateGetter: KeyboardCoordinateGetter = (event, { active, context }) => {
    const now = current.current
    const stage = now && stageOf(now, active)
    if (!now || !stage) return undefined
    const overId = context.over?.id ?? active
    const index = Math.max(now[stage].indexOf(overId as number), 0)
    let target: UniqueIdentifier | undefined
    if (event.code === KeyboardCode.Down) target = now[stage][index + 1]
    else if (event.code === KeyboardCode.Up) target = now[stage][index - 1]
    else if (event.code === KeyboardCode.Left || event.code === KeyboardCode.Right) {
      const next = STAGES[STAGES.indexOf(stage) + (event.code === KeyboardCode.Right ? 1 : -1)]
      if (next) target = now[next][Math.min(index, now[next].length - 1)] ?? next
    } else return undefined
    event.preventDefault()
    const rect = target === undefined ? undefined : context.droppableRects.get(target)
    return rect && { x: rect.left, y: rect.top }
  }

  const sensors = useSensors(
    // Sous 6 px, c'est un clic : il ouvre l'affaire.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Au doigt, un appui long soulève la carte ; un geste rapide fait défiler.
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  function onDragStart({ active }: DragStartEvent) {
    unlock.current = lockPipeline()
    void queryClient.cancelQueries({ queryKey: ['pipeline'] })
    setItems(
      Object.fromEntries(board.stages.map((c) => [c.stage, c.deals.map((d) => d.id)])) as Items,
    )
    setActiveId(active.id as number)
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const now = current.current
    if (!now || !over) return
    const id = active.id as number
    const from = stageOf(now, id)
    const to = stageOf(now, over.id)
    if (!from || !to || from === to) return
    const position = now[to].indexOf(over.id as number)
    const top = active.rect.current.translated?.top ?? 0
    const index = position < 0 ? now[to].length : position + (top > over.rect.top + 1 ? 1 : 0)
    setItems({
      ...now,
      [from]: now[from].filter((other) => other !== id),
      [to]: now[to].toSpliced(index, 0, id),
    })
  }

  function finish() {
    setItems(null)
    setActiveId(null)
    unlock.current?.()
    unlock.current = null
  }

  /** La place finale de la carte, ou rien si elle est lâchée hors du tableau. */
  function landing(active: UniqueIdentifier, over: UniqueIdentifier | undefined) {
    const now = current.current
    const stage = now && stageOf(now, active)
    if (!now || !stage || over === undefined) return undefined
    const from = now[stage].indexOf(active as number)
    const to = now[stage].indexOf(over as number)
    const ids = to < 0 ? now[stage] : arrayMove(now[stage], from, to)
    return { stage, index: ids.indexOf(active as number) }
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const place = landing(active.id, over?.id)
    const deal = deals.get(active.id)
    finish()
    if (!place || !deal || (place.stage === deal.stage && place.index === deal.position)) return
    moveCard({ id: deal.id, ...place })
  }

  const name = (id: UniqueIdentifier) => deals.get(id)?.name ?? 'La carte'
  const where = (active: UniqueIdentifier, over: UniqueIdentifier | undefined) => {
    const place = landing(active, over)
    return place && `à l’étape ${STAGE_LABELS[place.stage]}, position ${place.index + 1}`
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `${name(active.id)} est soulevée.`,
    onDragOver: ({ active, over }) => {
      const place = where(active.id, over?.id)
      return place ? `${name(active.id)} est ${place}.` : `${name(active.id)} est hors du tableau.`
    },
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} est déposée.` : `${name(active.id)} est revenue à sa place.`,
    onDragCancel: ({ active }) => `Déplacement annulé. ${name(active.id)} est revenue à sa place.`,
  }

  return {
    dealsIn: (stage: Stage): Deal[] =>
      items
        ? items[stage].flatMap((id) => deals.get(id) ?? [])
        : board.stages.find((c) => c.stage === stage)!.deals,
    active: activeId === null ? undefined : deals.get(activeId),
    context: {
      sensors,
      collisionDetection,
      onDragStart,
      onDragOver,
      onDragEnd,
      onDragCancel: finish,
      accessibility: {
        announcements,
        screenReaderInstructions: {
          draggable:
            'Appuyez sur Espace pour soulever la carte, déplacez-la avec les flèches, puis appuyez de nouveau sur Espace pour la déposer. Échap annule. Entrée ouvre l’affaire.',
        },
      },
    },
  }
}
