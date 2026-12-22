import { Pencil, Trash2 } from 'lucide-react'

export function RecordActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" className="btn quiet" onClick={onDelete}>
        <Trash2 size={16} aria-hidden />
        Supprimer
      </button>
      <button type="button" className="btn" onClick={onEdit}>
        <Pencil size={16} aria-hidden />
        Modifier
      </button>
    </>
  )
}
