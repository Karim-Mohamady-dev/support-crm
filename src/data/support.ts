import seed from './seed.json'

export type Channel = 'email' | 'chat' | 'phone'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type Status = 'open' | 'inProgress' | 'resolved'
export type Sender = 'customer' | 'agent'

export interface Agent {
  id: string
  name: string
  role: string
  avatarColor: string
}

export interface Message {
  id: string
  sender: Sender
  author: string
  text: string
  at: string
}

export interface Ticket {
  id: string
  customer: string
  subject: string
  channel: Channel
  priority: Priority
  status: Status
  createdAt: string
  assigneeId: string | null
  firstResponseMin: number | null
  lastResponseAt: string | null
  rating: number | null
  messages: Message[]
}

/** Fixed demo "now" so SLA math is deterministic and verifiable. */
export const DEMO_NOW = new Date(seed.demoNow)
export const AGENTS: Agent[] = seed.agents as Agent[]
export const SEED_TICKETS: Ticket[] = (seed.tickets as Omit<Ticket, 'lastResponseAt'>[]).map(
  (t) => ({ ...t, lastResponseAt: lastAgentMessageAt(t.messages) }),
)

function lastAgentMessageAt(messages: Message[]): string | null {
  const agentMsgs = messages.filter((m) => m.sender === 'agent')
  return agentMsgs.length ? agentMsgs[agentMsgs.length - 1].at : null
}

export const SLA_HOURS: Record<Priority, number> = {
  urgent: 4,
  high: 8,
  medium: 24,
  low: 48,
}

export function slaDue(t: Ticket): Date {
  return new Date(new Date(t.createdAt).getTime() + SLA_HOURS[t.priority] * 3_600_000)
}

export type SlaState = 'breached' | 'atRisk' | 'ok'

export function slaState(t: Ticket, now: Date = DEMO_NOW): SlaState {
  if (t.status === 'resolved') return 'ok'
  const due = slaDue(t)
  if (now.getTime() > due.getTime()) return 'breached'
  if (due.getTime() - now.getTime() <= 3_600_000) return 'atRisk'
  return 'ok'
}

export interface Stats {
  total: number
  open: number
  inProgress: number
  resolved: number
  breached: number
  atRisk: number
  rated: number
  satisfied: number
  csatPct: number
  avgRating: number
  avgFirstResponseMin: number | null
  respondedCount: number
  ratingDist: Record<number, number>
}

export function computeStats(tickets: Ticket[]): Stats {
  const open = tickets.filter((t) => t.status === 'open').length
  const inProgress = tickets.filter((t) => t.status === 'inProgress').length
  const resolved = tickets.filter((t) => t.status === 'resolved').length
  const breached = tickets.filter((t) => slaState(t) === 'breached').length
  const atRisk = tickets.filter((t) => slaState(t) === 'atRisk').length
  const rated = tickets.filter((t) => t.rating !== null)
  const satisfied = rated.filter((t) => (t.rating ?? 0) >= 4).length
  const ratingDist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  rated.forEach((t) => {
    ratingDist[t.rating as number] += 1
  })
  const responded = tickets.filter((t) => t.firstResponseMin !== null)
  const avgFirstResponseMin = responded.length
    ? responded.reduce((s, t) => s + (t.firstResponseMin ?? 0), 0) / responded.length
    : null
  return {
    total: tickets.length,
    open,
    inProgress,
    resolved,
    breached,
    atRisk,
    rated: rated.length,
    satisfied,
    csatPct: rated.length ? Math.round((satisfied / rated.length) * 100) : 0,
    avgRating: rated.length
      ? rated.reduce((s, t) => s + (t.rating ?? 0), 0) / rated.length
      : 0,
    avgFirstResponseMin,
    respondedCount: responded.length,
    ratingDist,
  }
}

export interface AgentStats {
  agent: Agent
  assigned: number
  resolved: number
  avgFirstResponseMin: number | null
  rated: number
  satisfied: number
  csatPct: number | null
}

export function computeAgentStats(tickets: Ticket[]): AgentStats[] {
  return AGENTS.map((agent) => {
    const mine = tickets.filter((t) => t.assigneeId === agent.id)
    const resolved = mine.filter((t) => t.status === 'resolved')
    const responded = mine.filter((t) => t.firstResponseMin !== null)
    const rated = resolved.filter((t) => t.rating !== null)
    const satisfied = rated.filter((t) => (t.rating ?? 0) >= 4).length
    return {
      agent,
      assigned: mine.length,
      resolved: resolved.length,
      avgFirstResponseMin: responded.length
        ? responded.reduce((s, t) => s + (t.firstResponseMin ?? 0), 0) / responded.length
        : null,
      rated: rated.length,
      satisfied,
      csatPct: rated.length ? Math.round((satisfied / rated.length) * 100) : null,
    }
  })
}

export function nextTicketId(tickets: Ticket[]): string {
  const max = tickets.reduce((m, t) => {
    const n = parseInt(t.id.replace('T-', ''), 10)
    return Number.isNaN(n) ? m : Math.max(m, n)
  }, 1042)
  return `T-${max + 1}`
}
