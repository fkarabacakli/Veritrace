export type Priority = 'Low' | 'Medium' | 'High' | 'Critical'
export type ReqStatus = 'WaitingForTests' | 'Verified' | 'Failed'
export type TestStatus = 'NotRun' | 'Passed' | 'Failed'
export type Outcome = 'NotRun' | 'Passed' | 'Failed'
export type SprintState = 'Planned' | 'Active' | 'Completed'

export type Role = 'Manager' | 'Analyst' | 'QA'
export interface User { id: string; name: string; email: string }
export interface Member { userId: string; name: string; email: string; role: Role }
export interface Project { id: string; name: string; description: string; isArchived: boolean; epicCount: number; requirementCount: number; role: Role }
/** Extra numbers the project list returns for its cards. */
export interface ProjectCard extends Project { testCount: number; memberCount: number; activeSprint: { id: string; name: string } | null; lastRunAt: string | null; summary: Summary; createdAt: string }
export interface Epic { id: string; projectId: string; name: string; description: string; priority: Priority; requirementCount: number }
export interface Requirement {
  id: string; number: number; epicId: string; epicName: string; sprintId: string | null; title: string; description: string
  acceptanceCriteria: string; priority: Priority; status: ReqStatus; testCount: number; passedTests: number
}
export interface Summary { total: number; verified: number; failed: number; waiting: number }
export interface Sprint { id: string; name: string; goal: string; startDate: string | null; endDate: string | null; state: SprintState; summary: Summary }
export interface ReqRef { id: string; number: number; title: string }
export interface TestRow { id: string; number: number; title: string; status: TestStatus; stepCount: number; requirements?: ReqRef[] }
export interface Step { id?: string; order?: number; action: string; expected: string }

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function api<T = void>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    // A 401 outside the sign-in forms means the session ended: let the app show the sign-in page.
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register'))
      window.dispatchEvent(new Event('veritrace:unauthorized'))
    let msg = res.statusText
    try {
      const j = await res.json()
      msg = j.errors ? Object.values(j.errors).flat().join(' ') : j.title ?? msg
    } catch { /* no body */ }
    throw new ApiError(res.status, msg)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

export const PRIORITIES: Priority[] = ['Low', 'Medium', 'High', 'Critical']
export const STATUS_LABEL: Record<string, string> = {
  WaitingForTests: 'Waiting for tests', Verified: 'Verified', Failed: 'Failed',
  NotRun: 'Not run', Passed: 'Passed',
}

export const reqKey = (n: number) => `REQ-${n}`
export const testKey = (n: number) => `TEST-${n}`
