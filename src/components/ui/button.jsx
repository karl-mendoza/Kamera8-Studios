import { cva } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/utils/cn'

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-full text-[0.7rem] font-medium uppercase tracking-[0.18em] transition-[color,background-color,border-color,opacity,scale] duration-300 ease-out-expo outline-none select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/82',
        light: 'bg-white text-ink hover:bg-white/82',
        outline: 'border border-foreground/25 text-foreground hover:border-foreground hover:bg-foreground hover:text-background',
        'outline-light': 'border border-white/45 text-white hover:border-white hover:bg-white hover:text-ink',
        ghost: 'text-foreground hover:bg-foreground/6',
        'ghost-light': 'text-white hover:bg-white/12',
        link: 'rounded-none px-0 link-underline',
      },
      size: {
        sm: 'h-9 px-4',
        default: 'h-11 px-6',
        lg: 'h-13 px-8',
        icon: 'size-11 tracking-normal',
        'icon-sm': 'size-9 tracking-normal',
      },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

/**
 * Button with shadcn/ui-style variants.
 * Pass `asChild` to render the styles onto a child element (e.g. a router <Link> or <a>).
 */
export function Button({ className, variant, size, asChild = false, type, ...props }) {
  const Component = asChild ? Slot.Root : 'button'
  return (
    <Component
      data-slot="button"
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
