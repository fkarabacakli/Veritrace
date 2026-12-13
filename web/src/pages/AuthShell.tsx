import type { ReactNode } from 'react'
import { Logo } from '../ui'

const Cross = () => <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
const Tick = () => <svg width="11" height="11" viewBox="0 0 11 11" fill="none"><path d="M2 5.7l2.3 2.3L9 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>

/** Two-column layout shared by sign in and register. The left panel is decorative. */
export function AuthShell({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-side" aria-hidden>
        <div className="brand"><Logo size={26} /> Veritrace</div>
        <h2>Every requirement, traced to a result.</h2>
        <ol className="chain">
          <li className="bad"><span className="dot"><Cross /></span>A test step fails</li>
          <li className="bad"><span className="dot"><Cross /></span>The test fails</li>
          <li className="bad"><span className="dot"><Cross /></span>The requirement fails</li>
          <li className="good"><span className="dot"><Tick /></span>The sprint board shows it at once</li>
        </ol>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <div className="brand"><Logo /> Veritrace</div>
          <h1>{title}</h1>
          <p className="lead">{lead}</p>
          {children}
        </div>
      </main>
    </div>
  )
}
