import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertDialog } from 'radix-ui'
import { api, type RecordKind } from '../lib/api'
import { deleteMessage } from '../lib/format'
import { refreshAll } from '../queryClient'
import { toast } from './toast'

const DELETED: Record<RecordKind, string> = {
  organizations: 'Organisation supprimée',
  contacts: 'Contact supprimé',
  deals: 'Affaire supprimée',
  activities: 'Activité supprimée',
}

export interface Deletion {
  kind: RecordKind
  id: number
  name: string
}

interface Props {
  target: Deletion
  onClose: () => void
  onDeleted?: () => void
}

/** Demande confirmation, en disant ce que deviennent les enregistrements liés. */
export function DeleteDialog({ target, onClose, onDeleted }: Props) {
  const { kind, id, name } = target
  const isActivity = kind === 'activities'
  const impact = useQuery({
    queryKey: ['delete-impact', kind, id],
    queryFn: ({ signal }) => api.deleteImpact(kind, id, signal),
    enabled: !isActivity,
    gcTime: 0,
  })
  const remove = useMutation({
    mutationFn: () => api.remove(kind, id),
    onSuccess: () => {
      onClose()
      onDeleted?.()
      toast(DELETED[kind])
      // L'enregistrement supprimé n'est pas relu : il répondrait « introuvable ».
      refreshAll(
        ({ queryKey }) =>
          queryKey[0] === 'delete-impact' || (queryKey[0] === kind && queryKey[1] === id),
      )
    },
    onError: (error) => {
      onClose()
      toast(error.message, 'error')
      refreshAll()
    },
  })

  const nothing = { contacts: 0, deals: 0, activities: 0, unlinked_deals: 0 }
  const message = deleteMessage(kind, name, impact.data ?? nothing)
  const ready = isActivity || impact.isFetchedAfterMount
  const text = isActivity
    ? 'Elle disparaîtra de l’historique, avec sa relance si elle en a une.'
    : impact.error
      ? impact.error.message
      : ready
        ? message.text
        : 'Vérification des enregistrements liés…'

  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay strong" />
        <AlertDialog.Content className="dialog">
          <AlertDialog.Title>{message.title}</AlertDialog.Title>
          <AlertDialog.Description>{text}</AlertDialog.Description>
          <footer>
            <AlertDialog.Cancel className="btn quiet">Annuler</AlertDialog.Cancel>
            <button
              type="button"
              className="btn danger"
              disabled={!ready || impact.isError || remove.isPending}
              onClick={() => remove.mutate()}
            >
              Supprimer
            </button>
          </footer>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
