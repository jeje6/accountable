import { useQuery } from '@tanstack/react-query'
import type { Ref } from 'react'
import { api, type Link } from '../lib/api'
import { compare } from './DataTable'
import { SelectField } from './fields'

interface Props {
  label: string
  /** L'identifiant en texte, vide si rien n'est choisi. */
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
  none?: string
  ref?: Ref<HTMLButtonElement>
}

export const toOptions = (records: Link[]) =>
  [...records]
    .sort((a, b) => compare(a.name, b.name))
    .map(({ id, name }) => ({ value: String(id), label: name }))

export function OrganizationPicker({ current, ...props }: Props & { current?: Link | null }) {
  const { data } = useQuery({
    queryKey: ['organizations'],
    queryFn: ({ signal }) => api.organizations(signal),
  })
  // Avant l'arrivée de la liste, l'organisation déjà choisie s'affiche quand même.
  const records = data ?? (current ? [current] : [])
  return (
    <SelectField {...props} options={toOptions(records)} placeholder="Choisir une organisation" />
  )
}
