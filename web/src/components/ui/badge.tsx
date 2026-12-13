import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export const badgeVariants = cva('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset', {
  variants: {
    tone: {
      neutral: 'bg-muted text-muted-foreground ring-border',
      success: 'bg-success-soft text-success ring-success/20',
      danger: 'bg-danger-soft text-danger ring-danger/20',
      warning: 'bg-warning-soft text-warning ring-warning/20',
      brand: 'bg-brand/10 text-brand ring-brand/20',
      outline: 'bg-transparent text-foreground ring-border',
    },
  },
  defaultVariants: { tone: 'neutral' },
})

export function Badge({ className, tone, ...props }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />
}
