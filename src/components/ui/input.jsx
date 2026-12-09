import { cn } from '@/utils/cn'

/** Editorial underline fields: no boxes, just a hairline that darkens on focus. */
export const fieldClasses =
  'w-full min-w-0 rounded-none border-0 border-b border-input bg-transparent px-0 text-base text-foreground transition-[border-color,box-shadow] duration-300 outline-none placeholder:text-muted-foreground/65 focus-visible:border-foreground focus-visible:shadow-[0_1px_0_0_var(--color-foreground)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:shadow-[0_1px_0_0_var(--color-destructive)]'

export function Input({ className, type = 'text', ...props }) {
  return <input data-slot="input" type={type} className={cn(fieldClasses, 'h-12', className)} {...props} />
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldClasses, 'min-h-40 resize-y py-3 leading-relaxed', className)}
      {...props}
    />
  )
}
