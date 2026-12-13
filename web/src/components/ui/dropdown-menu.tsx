import * as M from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils'

export const DropdownMenu = M.Root
export const DropdownMenuTrigger = M.Trigger

export function DropdownMenuContent({ className, align = 'end', ...p }: ComponentProps<typeof M.Content>) {
  return (
    <M.Portal>
      <M.Content align={align} sideOffset={6} className={cn('z-50 min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-pop data-[state=open]:animate-fade-in', className)} {...p} />
    </M.Portal>
  )
}
export function DropdownMenuItem({ className, destructive, ...p }: ComponentProps<typeof M.Item> & { destructive?: boolean }) {
  return <M.Item className={cn('flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:text-muted-foreground', destructive && 'text-danger data-[highlighted]:bg-danger-soft [&_svg]:text-danger', className)} {...p} />
}
export const DropdownMenuSeparator = ({ className, ...p }: ComponentProps<typeof M.Separator>) => <M.Separator className={cn('-mx-1 my-1 h-px bg-border', className)} {...p} />
export const DropdownMenuLabel = ({ className, ...p }: ComponentProps<typeof M.Label>) => <M.Label className={cn('px-2 py-1.5 text-xs text-muted-foreground', className)} {...p} />
