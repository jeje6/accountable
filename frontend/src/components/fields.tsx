import { Check, ChevronDown } from 'lucide-react'
import { Select } from 'radix-ui'
import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { amountInput, date } from '../lib/format'
import { parseAmount, parseDate } from '../lib/parse'

interface FieldProps {
  label: string
  error?: string
  hint?: string
}

function useField({ error, hint }: FieldProps) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return {
    id,
    control: { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy },
  }
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="error" id={`${id}-error`}>
          {error}
        </p>
      ) : (
        hint && (
          <p className="hint" id={`${id}-hint`}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}

type InputProps = FieldProps &
  InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement>; unit?: string }

export function TextField({ label, error, hint, unit, className = '', ...input }: InputProps) {
  const { id, control } = useField({ label, error, hint })
  const field = (
    <input autoComplete="off" {...input} {...control} className={`input ${className}`} />
  )
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      {unit ? (
        <div className="with-unit">
          {field}
          <span className="unit">{unit}</span>
        </div>
      ) : (
        field
      )}
    </Field>
  )
}

type AreaProps = FieldProps &
  InputHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }

export function TextArea({ label, error, hint, ...input }: AreaProps) {
  const { id, control } = useField({ label, error, hint })
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <textarea {...input} {...control} className="input" />
    </Field>
  )
}

interface ControlledProps extends FieldProps {
  value: string
  onChange: (value: string) => void
  ref?: Ref<HTMLInputElement>
}

/** Date tapée en JJ/MM/AAAA, remise en forme quand on quitte le champ. */
export function DateInput({ value, onChange, ...props }: ControlledProps) {
  return (
    <TextField
      {...props}
      className="num"
      placeholder="JJ/MM/AAAA"
      inputMode="numeric"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => {
        const iso = parseDate(value)
        if (iso) onChange(date(iso))
      }}
    />
  )
}

/** Montant tapé à la française, remis en forme quand on quitte le champ. */
export function MoneyInput({ value, onChange, ...props }: ControlledProps) {
  return (
    <TextField
      {...props}
      className="num"
      unit="$US"
      placeholder="0,00"
      inputMode="decimal"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => {
        const amount = parseAmount(value)
        if (amount !== null) onChange(amountInput(amount))
      }}
    />
  )
}

export interface Option<V extends string> {
  value: V
  label: string
}

interface SelectProps<V extends string> extends FieldProps {
  value: V | ''
  options: readonly Option<V>[]
  onChange: (value: V | '') => void
  placeholder?: string
  /** Ajoute une première ligne qui vide le champ. */
  none?: string
  disabled?: boolean
  ref?: Ref<HTMLButtonElement>
}

// Radix réserve la chaîne vide : la ligne « aucun » a sa propre valeur.
const NONE = '-'

export function SelectField<V extends string>(props: SelectProps<V>) {
  const { label, error, hint, value, options, onChange, placeholder, none, disabled, ref } = props
  const { id, control } = useField(props)
  const lines = none ? [{ value: NONE, label: none }, ...options] : options
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <Select.Root
        value={value || (none ? NONE : '')}
        disabled={disabled}
        // Radix signale '' quand la liste change sous une valeur : ce n'est pas un choix.
        onValueChange={(next) => next && onChange(next === NONE ? '' : (next as V))}
      >
        <Select.Trigger {...control} ref={ref} className="input select">
          <Select.Value placeholder={placeholder} />
          <Select.Icon>
            <ChevronDown size={16} aria-hidden />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content className="options" position="popper" sideOffset={4}>
            <Select.Viewport>
              {lines.map((option) => (
                <Select.Item key={option.value} value={option.value} className="option">
                  <Select.ItemText>{option.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <Check size={16} aria-hidden />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </Field>
  )
}

export const optionsFrom = <V extends string>(
  values: readonly V[],
  labels: Record<V, string>,
): Option<V>[] => values.map((value) => ({ value, label: labels[value] }))
