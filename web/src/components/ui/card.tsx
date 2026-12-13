import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) =>
  <div className={cn('rounded-lg border bg-card text-card-foreground shadow-card', className)} {...p} />
export const CardHeader = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) =>
  <div className={cn('flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3', className)} {...p} />
export const CardTitle = ({ className, ...p }: HTMLAttributes<HTMLHeadingElement>) =>
  <h2 className={cn('text-sm font-semibold', className)} {...p} />
export const CardDescription = ({ className, ...p }: HTMLAttributes<HTMLParagraphElement>) =>
  <p className={cn('text-xs text-muted-foreground', className)} {...p} />
export const CardContent = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) =>
  <div className={cn('p-4', className)} {...p} />
