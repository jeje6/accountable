import type { ReactNode } from 'react'

/** Les champs d'une fiche ; un champ vide se lit « Non renseigné ». */
export function Details({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="details">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || <span className="muted">Non renseigné</span>}</dd>
        </div>
      ))}
    </dl>
  )
}
