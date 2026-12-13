import { Link } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import { Button } from '../components/ui/button'
import { EmptyState } from '../ui'

export default function NotFound() {
  return (
    <EmptyState icon={SearchX} title="Page not found" className="mt-10"
      action={<Button asChild variant="outline"><Link to="/">Back to projects</Link></Button>}>
      The page does not exist, or you are not a member of that project.
    </EmptyState>
  )
}
