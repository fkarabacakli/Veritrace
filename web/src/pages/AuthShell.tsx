import type { ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { Logo } from '../ui'

const chain = [
  { text: 'A test step fails', bad: true },
  { text: 'The test fails', bad: true },
  { text: 'The requirement fails', bad: true },
  { text: 'The sprint board shows it at once', bad: false },
]

/** Two-column layout shared by sign in and register. The left panel is decorative. */
export function AuthShell({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,1.1fr)]">
      <aside aria-hidden className="relative hidden overflow-hidden border-r bg-sidebar lg:flex lg:flex-col lg:justify-between lg:p-10">
        <div className="flex items-center gap-2"><Logo size={24} /><span className="text-[15px] font-semibold tracking-tight">Veritrace</span></div>
        <div>
          <h2 className="max-w-sm text-3xl font-semibold leading-tight tracking-tight">Every requirement, traced to a result.</h2>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">Status is never typed in. It is derived from the latest test results, all the way up to the sprint.</p>
          <ol className="mt-8 max-w-sm space-y-0">
            {chain.map((c, i) => (
              <li key={c.text} className="relative flex items-center gap-3 py-2.5">
                {i > 0 && <span className="absolute -top-2.5 left-[11px] h-5 border-l" />}
                <span className={`grid size-6 shrink-0 place-items-center rounded-full border bg-background ${c.bad ? 'border-danger/40 text-danger' : 'border-success/40 text-success'}`}>
                  {c.bad ? <X className="size-3" strokeWidth={2.5} /> : <Check className="size-3" strokeWidth={2.5} />}
                </span>
                <span className="text-sm">{c.text}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs text-muted-foreground">CENG413 term project</p>
      </aside>
      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 lg:hidden"><Logo size={24} /><span className="text-[15px] font-semibold">Veritrace</span></div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{lead}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
