import { DndContext, DragOverlay, MeasuringStrategy, useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { AddButton, PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { LateBadge } from '../../components/badges'
import { api, type Deal, type Pipeline, type PipelineColumn, type Stage } from '../../lib/api'
import { STAGE_LABELS, count, date, moneyWhole, percent } from '../../lib/format'
import { DealForm } from '../deals/DealForm'
import { useBoardDrag } from './useBoardDrag'

const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } }

export function PipelinePage() {
  const query = useQuery({
    queryKey: ['pipeline'],
    queryFn: ({ signal }) => api.pipeline(signal),
    refetchOnWindowFocus: false,
  })
  const [adding, setAdding] = useState<{ stage?: Stage }>()
  const open = query.data?.open
  return (
    <div className="pipeline">
      <PageHeader title="Pipeline">
        {open && (
          <>
            <div className="board-total">
              <span>Valeur ouverte</span>
              <b className="num">{moneyWhole(open.value)}</b>
            </div>
            <div className="board-total">
              <span>Revenu attendu</span>
              <b className="num">{moneyWhole(open.expected_revenue)}</b>
            </div>
          </>
        )}
        <AddButton onClick={() => setAdding({})}>Nouvelle affaire</AddButton>
      </PageHeader>
      <QueryState query={query}>
        {(board) => <Board board={board} onAdd={(stage) => setAdding({ stage })} />}
      </QueryState>
      {adding && <DealForm defaults={adding} onClose={() => setAdding(undefined)} />}
    </div>
  )
}

function Board({ board, onAdd }: { board: Pipeline; onAdd: (stage: Stage) => void }) {
  const drag = useBoardDrag(board)
  return (
    <DndContext {...drag.context} measuring={MEASURING}>
      <div className="board">
        {board.stages.map((column) => (
          <Column
            key={column.stage}
            column={column}
            deals={drag.dealsIn(column.stage)}
            onAdd={onAdd}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {drag.active && (
          <div className={cardClass(drag.active, 'lifted')} data-stage={drag.active.stage}>
            <CardContent deal={drag.active} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

interface ColumnProps {
  column: PipelineColumn
  deals: Deal[]
  onAdd: (stage: Stage) => void
}

function Column({ column, deals, onAdd }: ColumnProps) {
  const { stage } = column
  const { setNodeRef } = useDroppable({ id: stage })
  const label = STAGE_LABELS[stage]
  return (
    <section className="column" ref={setNodeRef} data-stage={stage} aria-label={label}>
      <header>
        <div className="top">
          <h2>{label}</h2>
          <button
            type="button"
            className="icon-btn"
            title="Nouvelle affaire"
            aria-label={`Nouvelle affaire à l’étape ${label}`}
            onClick={() => onAdd(stage)}
          >
            <Plus size={16} aria-hidden />
          </button>
        </div>
        <p className="total num">{moneyWhole(column.value)}</p>
        <p>
          Attendu <span className="num">{moneyWhole(column.expected_revenue)}</span>
        </p>
        <p>{count(column.count, 'affaire')}</p>
      </header>
      <SortableContext items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div className="cards">
          {deals.map((deal) => (
            <Card key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>
    </section>
  )
}

const cardClass = (deal: Deal, extra?: string | false) =>
  ['card', deal.is_late && 'is-late', extra].filter(Boolean).join(' ')

function Card({ deal }: { deal: Deal }) {
  const navigate = useNavigate()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    attributes: { roleDescription: 'carte déplaçable' },
  })
  const open = () => void navigate(`/affaires/${deal.id}`)
  return (
    <div
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      ref={setNodeRef}
      className={cardClass(deal, isDragging && 'dragging')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal={deal.id}
      onClick={open}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Enter' && !isDragging) open()
        else listeners?.onKeyDown?.(event)
      }}
    >
      <CardContent deal={deal} />
    </div>
  )
}

function CardContent({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="name" title={deal.name}>
        {deal.name}
      </div>
      <div className="organization cut muted" title={deal.organization.name}>
        {deal.organization.name}
      </div>
      <div className="figures num">
        <span>{moneyWhole(deal.value)}</span>
        <span>{percent(deal.probability)}</span>
      </div>
      <div className="meter">
        <i style={{ width: `${deal.probability}%` }} />
      </div>
      <div className="foot">
        <span className={deal.is_late ? 'num late' : 'num muted'}>{date(deal.close_date)}</span>
        {deal.is_late && <LateBadge />}
      </div>
    </>
  )
}
