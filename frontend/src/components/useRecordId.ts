import { useParams } from 'react-router'

/** L'identifiant dans l'adresse ; 0, qui n'existe pas, si ce n'est pas un nombre. */
export function useRecordId() {
  const { id = '' } = useParams()
  return /^\d{1,15}$/.test(id) ? Number(id) : 0
}
