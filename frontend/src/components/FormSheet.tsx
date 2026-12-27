import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '../lib/api'
import { refreshAll } from '../queryClient'
import { toast } from './toast'

interface Props<V extends FieldValues> {
  title: string
  form: UseFormReturn<V>
  /** Enregistre ; une erreur de l'API est montrée dans le formulaire. */
  save: (values: V) => Promise<unknown>
  saved: string
  onClose: () => void
  children: ReactNode
}

/** Formulaire dans un panneau à droite ; la page reste visible. */
export function FormSheet<V extends FieldValues>({
  title,
  form,
  save,
  saved,
  onClose,
  children,
}: Props<V>) {
  const { errors, isSubmitting } = form.formState

  async function submit(values: V) {
    try {
      await save(values)
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      const fields = Object.entries(error.fields)
      const known = fields.filter(([name]) => name in form.getValues())
      known.forEach(([name, message]) => form.setError(name as Path<V>, { message }))
      if (known.length === 0) form.setError('root.server', { message: error.message })
      return
    }
    onClose()
    toast(saved)
    refreshAll()
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        {/* Un clic à côté ne ferme pas : la saisie serait perdue. */}
        <Dialog.Content
          className="sheet"
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Fermer" title="Fermer">
              <X size={18} aria-hidden />
            </Dialog.Close>
          </header>
          <form noValidate onSubmit={form.handleSubmit(submit)}>
            <div className="fields">
              {errors.root?.server && (
                <p className="form-error" role="alert">
                  {errors.root.server.message}
                </p>
              )}
              {children}
            </div>
            <footer>
              <Dialog.Close className="btn quiet">Annuler</Dialog.Close>
              <button type="submit" className="btn" disabled={isSubmitting}>
                Enregistrer
              </button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
