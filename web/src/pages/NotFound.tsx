import { Link } from 'react-router-dom'
import { EmptyState } from '../ui'

export default function NotFound() {
  return (
    <EmptyState title="Page not found">
      The page does not exist, or you are not a member of that project. <Link to="/">Back to projects</Link>
    </EmptyState>
  )
}
