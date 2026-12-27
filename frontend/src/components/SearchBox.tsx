import { Search } from 'lucide-react'

export function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (value: string) => void
  label: string
}) {
  return (
    <div className="search">
      <Search size={18} aria-hidden />
      <input
        className="input"
        type="search"
        autoComplete="off"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

export const noResult = (search: string, nothingYet: string) =>
  search.trim() ? `Aucun résultat pour «\u00a0${search.trim()}\u00a0»` : nothingYet
