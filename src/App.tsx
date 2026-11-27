import { useEffect, useMemo, useState } from 'react'
import {
  ArrowsClockwise,
  ArrowRight,
  CalendarBlank,
  ChatCircleText,
  CheckCircle,
  Clock,
  Envelope,
  Headset,
  MagnifyingGlass,
  PaperPlaneTilt,
  Phone,
  Plus,
  ShieldCheck,
  Smiley,
  Star,
  Ticket as TicketIcon,
  User,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { detectLang, useDict, type Lang } from './i18n'
import {
  AGENTS,
  DEMO_NOW,
  SEED_TICKETS,
  computeAgentStats,
  computeStats,
  nextTicketId,
  slaDue,
  slaState,
  type Channel,
  type Priority,
  type Status,
  type Ticket,
} from './data/support'

const TICKETS_KEY = 'support-crm-tickets'

function loadTickets(): Ticket[] {
  try {
    const raw = localStorage.getItem(TICKETS_KEY)
    if (!raw) return SEED_TICKETS
    const parsed = JSON.parse(raw) as Ticket[]
    return Array.isArray(parsed) && parsed.length ? parsed : SEED_TICKETS
  } catch {
    return SEED_TICKETS
  }
}

function fmt(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

function minutesBetween(a: string, b: Date): number {
  return Math.max(1, Math.round((b.getTime() - new Date(a).getTime()) / 60_000))
}

const channelIcon: Record<Channel, typeof Envelope> = {
  email: Envelope,
  chat: ChatCircleText,
  phone: Phone,
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectLang())
  const { t } = useDict(lang)
  const [tickets, setTickets] = useState<Ticket[]>(loadTickets)
  const [selectedId, setSelectedId] = useState<string | null>('T-1042')
  const [statusFilter, setStatusFilter] = useState<'all' | Status>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all')
  const [channelFilter, setChannelFilter] = useState<'all' | Channel>('all')
  const [query, setQuery] = useState('')
  const [reply, setReply] = useState('')
  const [resolveOnReply, setResolveOnReply] = useState(false)
  const [replyNote, setReplyNote] = useState(false)
  const [form, setForm] = useState({
    customer: '',
    channel: 'email' as Channel,
    priority: 'medium' as Priority,
    subject: '',
    message: '',
  })
  const [formError, setFormError] = useState('')
  const [formNote, setFormNote] = useState(false)

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try {
      localStorage.setItem('support-crm-lang', lang)
    } catch {
      // storage unavailable
    }
  }, [lang])

  useEffect(() => {
    try {
      localStorage.setItem(TICKETS_KEY, JSON.stringify(tickets))
    } catch {
      // storage unavailable
    }
  }, [tickets])

  const stats = useMemo(() => computeStats(tickets), [tickets])
  const agentStats = useMemo(() => computeAgentStats(tickets), [tickets])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tickets
      .filter((tk) => (statusFilter === 'all' ? true : tk.status === statusFilter))
      .filter((tk) => (priorityFilter === 'all' ? true : tk.priority === priorityFilter))
      .filter((tk) => (channelFilter === 'all' ? true : tk.channel === channelFilter))
      .filter((tk) =>
        q
          ? tk.subject.toLowerCase().includes(q) || tk.customer.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [tickets, statusFilter, priorityFilter, channelFilter, query])

  const selected = tickets.find((tk) => tk.id === selectedId) ?? null

  const countBy = <K extends string>(key: (tk: Ticket) => K) => {
    const out = {} as Record<K, number>
    tickets.forEach((tk) => {
      const k = key(tk)
      out[k] = (out[k] ?? 0) + 1
    })
    return out
  }
  const statusCounts = countBy((tk) => tk.status)
  const priorityCounts = countBy((tk) => tk.priority)
  const channelCounts = countBy((tk) => tk.channel)

  function updateTicket(id: string, patch: Partial<Ticket>) {
    setTickets((prev) => prev.map((tk) => (tk.id === id ? { ...tk, ...patch } : tk)))
  }

  function advance(id: string) {
    const tk = tickets.find((x) => x.id === id)
    if (!tk) return
    const next: Status =
      tk.status === 'open' ? 'inProgress' : tk.status === 'inProgress' ? 'resolved' : 'open'
    updateTicket(id, { status: next })
  }

  function sendReply() {
    if (!selected || !reply.trim()) return
    const nowIso = DEMO_NOW.toISOString()
    const msg = {
      id: `m${selected.messages.length + 1}-${Date.now()}`,
      sender: 'agent' as const,
      author: t('detail.you'),
      text: reply.trim(),
      at: nowIso,
    }
    updateTicket(selected.id, {
      messages: [...selected.messages, msg],
      lastResponseAt: nowIso,
      firstResponseMin:
        selected.firstResponseMin ?? minutesBetween(selected.createdAt, DEMO_NOW),
      status: resolveOnReply
        ? 'resolved'
        : selected.status === 'open'
          ? 'inProgress'
          : selected.status,
    })
    setReply('')
    setResolveOnReply(false)
    setReplyNote(true)
    window.setTimeout(() => setReplyNote(false), 3000)
  }

  function createTicket() {
    if (!form.customer.trim() || !form.subject.trim() || !form.message.trim()) {
      setFormError(t('form.errorRequired'))
      return
    }
    if (form.message.trim().length < 10) {
      setFormError(t('form.errorMessage'))
      return
    }
    const id = nextTicketId(tickets)
    const nowIso = DEMO_NOW.toISOString()
    const ticket: Ticket = {
      id,
      customer: form.customer.trim(),
      subject: form.subject.trim(),
      channel: form.channel,
      priority: form.priority,
      status: 'open',
      createdAt: nowIso,
      assigneeId: null,
      firstResponseMin: null,
      lastResponseAt: null,
      rating: null,
      messages: [
        {
          id: 'm1',
          sender: 'customer',
          author: form.customer.trim(),
          text: form.message.trim(),
          at: nowIso,
        },
      ],
    }
    setTickets((prev) => [ticket, ...prev])
    setSelectedId(id)
    setForm({ customer: '', channel: 'email', priority: 'medium', subject: '', message: '' })
    setFormError('')
    setFormNote(true)
    window.setTimeout(() => setFormNote(false), 3000)
  }

  function resetDemo() {
    setTickets(SEED_TICKETS)
    setSelectedId('T-1042')
    setStatusFilter('all')
    setPriorityFilter('all')
    setChannelFilter('all')
    setQuery('')
    try {
      localStorage.removeItem(TICKETS_KEY)
    } catch {
      // storage unavailable
    }
  }

  const priorityStyle: Record<Priority, string> = {
    low: 'bg-slate-100 text-slate-700',
    medium: 'bg-sky-100 text-sky-700',
    high: 'bg-amber-100 text-amber-800',
    urgent: 'bg-red-100 text-red-700',
  }
  const statusStyle: Record<Status, string> = {
    open: 'bg-indigo-100 text-indigo-700',
    inProgress: 'bg-amber-100 text-amber-800',
    resolved: 'bg-emerald-100 text-emerald-700',
  }

  function slaBadge(tk: Ticket) {
    const s = slaState(tk)
    if (s === 'breached')
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">
          <WarningCircle size={13} weight="fill" /> {t('queue.breached')}
        </span>
      )
    if (s === 'atRisk')
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-semibold text-white">
          <Clock size={13} weight="fill" /> {t('queue.atRisk')}
        </span>
      )
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
        <ShieldCheck size={13} weight="fill" /> {t('queue.slaOk')}
      </span>
    )
  }

  const statCards = [
    {
      label: t('stats.open'),
      value: stats.open,
      sub: t('stats.openSub'),
      icon: TicketIcon,
      tone: 'bg-indigo-600',
    },
    {
      label: t('stats.inProgress'),
      value: stats.inProgress,
      sub: t('stats.inProgressSub'),
      icon: Clock,
      tone: 'bg-amber-500',
    },
    {
      label: t('stats.resolved'),
      value: stats.resolved,
      sub: t('stats.resolvedSub'),
      icon: CheckCircle,
      tone: 'bg-emerald-600',
    },
    {
      label: t('stats.avgResponse'),
      value: stats.avgFirstResponseMin !== null ? `${Math.round(stats.avgFirstResponseMin)} ${t('stats.min')}` : '—',
      sub: t('stats.avgResponseSub'),
      icon: ArrowRight,
      tone: 'bg-sky-600',
    },
    {
      label: t('stats.csat'),
      value: `${stats.csatPct}%`,
      sub: `${stats.satisfied} ${t('stats.of')} ${stats.rated} · ${t('stats.csatSub')}`,
      icon: Smiley,
      tone: 'bg-rose-500',
    },
    {
      label: t('stats.breached'),
      value: stats.breached,
      sub: t('stats.breachedSub'),
      icon: WarningCircle,
      tone: 'bg-red-600',
    },
  ]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Headset size={26} weight="fill" />
            </span>
            <div>
              <p className="text-xl font-extrabold leading-tight">{t('app.name')}</p>
              <p className="text-xs font-medium text-slate-500">{t('app.tagline')}</p>
            </div>
          </div>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 md:inline-flex">
              <CalendarBlank size={14} /> {t('header.dateLabel')}
            </span>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              className="rounded-full border border-slate-300 px-3 py-1.5 text-sm font-semibold transition hover:bg-slate-100 motion-reduce:transition-none"
            >
              {lang === 'en' ? 'العربية' : 'English'}
            </button>
            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-sm font-semibold transition hover:bg-slate-100 motion-reduce:transition-none"
            >
              <ArrowsClockwise size={15} /> {t('actions.reset')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{t('header.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('header.subtitle')}</p>
        </div>

        {/* Stats */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label={t('stats.total')}>
          {statCards.map((c) => (
            <div
              key={c.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:transform-none"
            >
              <span className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-white ${c.tone}`}>
                <c.icon size={19} weight="fill" />
              </span>
              <p className="mt-3 text-2xl font-extrabold leading-none">{c.value}</p>
              <p className="mt-1 text-xs font-semibold text-slate-600">{c.label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{c.sub}</p>
            </div>
          ))}
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          {/* Queue column */}
          <div className="space-y-6 lg:col-span-3">
            {/* Filters */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="text-base font-bold">{t('filters.title')}</h2>
              <div className="relative mt-3">
                <MagnifyingGlass size={17} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('filters.searchPlaceholder')}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pe-3 ps-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
              <div className="mt-4 space-y-3">
                <FilterRow
                  label={t('filters.status')}
                  options={[
                    { value: 'all', label: t('filters.all'), count: stats.total },
                    { value: 'open', label: t('status.open'), count: statusCounts.open ?? 0 },
                    { value: 'inProgress', label: t('status.inProgress'), count: statusCounts.inProgress ?? 0 },
                    { value: 'resolved', label: t('status.resolved'), count: statusCounts.resolved ?? 0 },
                  ]}
                  active={statusFilter}
                  onPick={(v) => setStatusFilter(v as 'all' | Status)}
                />
                <FilterRow
                  label={t('filters.priority')}
                  options={[
                    { value: 'all', label: t('filters.all'), count: stats.total },
                    { value: 'urgent', label: t('priority.urgent'), count: priorityCounts.urgent ?? 0 },
                    { value: 'high', label: t('priority.high'), count: priorityCounts.high ?? 0 },
                    { value: 'medium', label: t('priority.medium'), count: priorityCounts.medium ?? 0 },
                    { value: 'low', label: t('priority.low'), count: priorityCounts.low ?? 0 },
                  ]}
                  active={priorityFilter}
                  onPick={(v) => setPriorityFilter(v as 'all' | Priority)}
                />
                <FilterRow
                  label={t('filters.channel')}
                  options={[
                    { value: 'all', label: t('filters.all'), count: stats.total },
                    { value: 'email', label: t('channel.email'), count: channelCounts.email ?? 0 },
                    { value: 'chat', label: t('channel.chat'), count: channelCounts.chat ?? 0 },
                    { value: 'phone', label: t('channel.phone'), count: channelCounts.phone ?? 0 },
                  ]}
                  active={channelFilter}
                  onPick={(v) => setChannelFilter(v as 'all' | Channel)}
                />
              </div>
              {(statusFilter !== 'all' || priorityFilter !== 'all' || channelFilter !== 'all' || query) && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all')
                    setPriorityFilter('all')
                    setChannelFilter('all')
                    setQuery('')
                  }}
                  className="mt-4 text-sm font-semibold text-indigo-600 hover:underline"
                >
                  {t('filters.clear')}
                </button>
              )}
            </section>

            {/* Queue */}
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-4 py-4 sm:px-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold">{t('queue.title')}</h2>
                  <span className="text-xs font-semibold text-slate-500">
                    {filtered.length} {t('filters.results')}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{t('queue.subtitle')}</p>
              </div>
              {filtered.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-slate-500">{t('queue.empty')}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filtered.map((tk) => {
                    const ChannelIcon = channelIcon[tk.channel]
                    const active = tk.id === selectedId
                    return (
                      <li key={tk.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(tk.id)}
                          className={`block w-full px-4 py-4 text-start transition sm:px-5 motion-reduce:transition-none ${
                            active ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-500">{tk.id}</span>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${priorityStyle[tk.priority]}`}>
                              {t(`priority.${tk.priority}`)}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[tk.status]}`}>
                              {t(`status.${tk.status}`)}
                            </span>
                            {slaBadge(tk)}
                            <span className="ms-auto inline-flex items-center gap-1 text-xs text-slate-500">
                              <ChannelIcon size={14} /> {t(`channel.${tk.channel}`)}
                            </span>
                          </div>
                          <p className="mt-1.5 font-semibold leading-snug">{tk.subject}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {tk.customer} · {t('queue.created')} {fmt(tk.createdAt, lang)} ·{' '}
                            {t('queue.slaDue')} {fmt(slaDue(tk).toISOString(), lang)}
                          </p>
                          <p className="mt-1.5 text-xs text-slate-500">
                            {t('queue.assignedTo')}:{' '}
                            {tk.assigneeId
                              ? AGENTS.find((a) => a.id === tk.assigneeId)?.name
                              : t('queue.unassigned')}
                          </p>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            {/* New ticket form */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Plus size={18} className="text-indigo-600" /> {t('form.title')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">{t('form.subtitle')}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold">
                  {t('form.customerLabel')}
                  <input
                    value={form.customer}
                    onChange={(e) => setForm({ ...form, customer: e.target.value })}
                    placeholder={t('form.customerPlaceholder')}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="block text-sm font-semibold">
                  {t('form.subjectLabel')}
                  <input
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder={t('form.subjectPlaceholder')}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
                <label className="block text-sm font-semibold">
                  {t('form.channelLabel')}
                  <select
                    value={form.channel}
                    onChange={(e) => setForm({ ...form, channel: e.target.value as Channel })}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-indigo-500"
                  >
                    <option value="email">{t('channel.email')}</option>
                    <option value="chat">{t('channel.chat')}</option>
                    <option value="phone">{t('channel.phone')}</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold">
                  {t('form.priorityLabel')}
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-indigo-500"
                  >
                    <option value="low">{t('priority.low')}</option>
                    <option value="medium">{t('priority.medium')}</option>
                    <option value="high">{t('priority.high')}</option>
                    <option value="urgent">{t('priority.urgent')}</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold sm:col-span-2">
                  {t('form.messageLabel')}
                  <textarea
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder={t('form.messagePlaceholder')}
                    rows={3}
                    className="mt-1 w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </label>
              </div>
              {formError && <p className="mt-3 text-sm font-semibold text-red-600">{formError}</p>}
              {formNote && <p className="mt-3 text-sm font-semibold text-emerald-600">{t('form.success')}</p>}
              <button
                type="button"
                onClick={createTicket}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 motion-reduce:transition-none"
              >
                <Plus size={16} weight="bold" /> {t('form.submit')}
              </button>
            </section>
          </div>

          {/* Detail + CSAT + agents column */}
          <div className="space-y-6 lg:col-span-2">
            {/* Ticket detail */}
            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-4 py-4 sm:px-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-bold">{t('detail.title')}</h2>
                  {selected && (
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      className="rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 motion-reduce:transition-none"
                      aria-label={t('detail.close')}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>
              {!selected ? (
                <p className="px-5 py-8 text-center text-sm text-slate-500">{t('detail.noTicket')}</p>
              ) : (
                <div className="px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">{selected.id}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[selected.status]}`}>
                      {t(`status.${selected.status}`)}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${priorityStyle[selected.priority]}`}>
                      {t(`priority.${selected.priority}`)}
                    </span>
                    {slaBadge(selected)}
                  </div>
                  <p className="mt-2 text-lg font-bold leading-snug">{selected.subject}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selected.customer} · {t('queue.created')} {fmt(selected.createdAt, lang)}
                    {selected.lastResponseAt
                      ? ` · ${t('detail.lastResponse')} ${fmt(selected.lastResponseAt, lang)}`
                      : ''}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <label className="flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm">
                      <User size={15} className="text-slate-400" />
                      <select
                        value={selected.assigneeId ?? ''}
                        onChange={(e) =>
                          updateTicket(selected.id, {
                            assigneeId: e.target.value ? e.target.value : null,
                          })
                        }
                        className="bg-transparent text-sm font-semibold outline-none"
                        aria-label={t('queue.assign')}
                      >
                        <option value="">{t('queue.unassigned')}</option>
                        {AGENTS.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => advance(selected.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 motion-reduce:transition-none"
                    >
                      <CheckCircle size={15} />
                      {selected.status === 'resolved' ? t('queue.reopen') : t('queue.advance')}
                    </button>
                  </div>

                  <h3 className="mt-5 text-sm font-bold">{t('detail.conversation')}</h3>
                  <ul className="mt-3 space-y-3">
                    {selected.messages.map((m) => (
                      <li
                        key={m.id}
                        className={`rounded-2xl px-3.5 py-3 text-sm leading-relaxed ${
                          m.sender === 'agent'
                            ? 'ms-6 bg-indigo-50 text-slate-800'
                            : 'me-6 bg-slate-100 text-slate-800'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-600">
                          {m.author} · {fmt(m.at, lang)}
                        </p>
                        <p className="mt-1">{m.text}</p>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4">
                    <textarea
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder={t('detail.replyPlaceholder')}
                      rows={3}
                      className="w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                    <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
                      <input
                        type="checkbox"
                        checked={resolveOnReply}
                        onChange={(e) => setResolveOnReply(e.target.checked)}
                        className="h-4 w-4 accent-indigo-600"
                      />
                      {t('detail.resolveOnReply')}
                    </label>
                    {replyNote && <p className="mt-2 text-sm font-semibold text-emerald-600">{t('detail.sent')}</p>}
                    <button
                      type="button"
                      onClick={sendReply}
                      disabled={!reply.trim()}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
                    >
                      <PaperPlaneTilt size={16} weight="fill" /> {t('detail.sendReply')}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* CSAT */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="flex items-center gap-2 text-base font-bold">
                <Smiley size={19} className="text-rose-500" /> {t('csat.title')}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">{t('csat.subtitle')}</p>
              <div className="mt-4 flex items-end gap-4">
                <p className="text-5xl font-extrabold leading-none text-rose-500">{stats.csatPct}%</p>
                <div className="pb-0.5 text-xs text-slate-500">
                  <p className="font-semibold text-slate-700">
                    {stats.satisfied} {t('csat.satisfied')} · {stats.rated} {t('stats.of')} {stats.resolved} {t('stats.resolved').toLowerCase()}
                  </p>
                  <p>
                    {t('csat.avgRating')}: {stats.avgRating.toFixed(1)} / 5
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2" role="img" aria-label={t('csat.breakdown')}>
                {[5, 4, 3, 2, 1].map((stars) => {
                  const count = stats.ratingDist[stars] ?? 0
                  const pct = stats.rated ? Math.round((count / stats.rated) * 100) : 0
                  return (
                    <div key={stars} className="flex items-center gap-2 text-xs">
                      <span className="flex w-8 items-center gap-0.5 font-semibold text-slate-600">
                        {stars} <Star size={11} weight="fill" className="text-amber-500" />
                      </span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-rose-400 transition-all motion-reduce:transition-none"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-end font-semibold text-slate-600">
                        {count} ({pct}%)
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Agents */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <h2 className="text-base font-bold">{t('agents.title')}</h2>
              <p className="mt-0.5 text-xs text-slate-500">{t('agents.subtitle')}</p>
              <ul className="mt-4 space-y-4">
                {agentStats.map((s) => (
                  <li key={s.agent.id} className="flex items-start gap-3">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                      style={{ backgroundColor: s.agent.avatarColor }}
                    >
                      {s.agent.name.split(' ').map((w) => w[0]).join('')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{s.agent.name}</p>
                      <p className="text-xs text-slate-500">{s.agent.role}</p>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-600">
                        <span>
                          {t('agents.assigned')}: <strong>{s.assigned}</strong>
                        </span>
                        <span>
                          {t('agents.resolved')}: <strong>{s.resolved}</strong>
                        </span>
                        <span>
                          {t('agents.avgResponse')}:{' '}
                          <strong>
                            {s.avgFirstResponseMin !== null
                              ? `${Math.round(s.avgFirstResponseMin)} ${t('stats.min')}`
                              : '—'}
                          </strong>
                        </span>
                        <span>
                          {t('agents.csat')}:{' '}
                          <strong>
                            {s.csatPct !== null ? `${s.csatPct}%` : t('agents.noRatings')}
                          </strong>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all motion-reduce:transition-none"
                          style={{
                            width: `${s.assigned ? Math.round((s.resolved / s.assigned) * 100) : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-5 text-center text-xs text-slate-500 sm:px-6">
          <p>{t('footer.demo')}</p>
          <p className="mt-1">{t('footer.madeWith')}</p>
        </div>
      </footer>
    </div>
  )
}

function FilterRow({
  label,
  options,
  active,
  onPick,
}: {
  label: string
  options: { value: string; label: string; count: number }[]
  active: string
  onPick: (value: string) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 shrink-0 text-xs font-bold text-slate-500">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onPick(o.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition motion-reduce:transition-none ${
              active === o.value
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {o.label} ({o.count})
          </button>
        ))}
      </div>
    </div>
  )
}
