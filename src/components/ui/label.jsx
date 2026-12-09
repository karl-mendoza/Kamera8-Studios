import { Label as LabelPrimitive } from 'radix-ui'
import { cn } from '@/utils/cn'

export function Label({ className, ...props }) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn('label-caps flex items-center gap-2 text-muted-foreground select-none peer-disabled:opacity-50', className)}
      {...props}
    />
  )
}
