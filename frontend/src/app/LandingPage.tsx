'use client'

import { useState } from 'react'
import {
  Menu,
  X,
  Brain,
  GitBranch,
  Bot,
  Shield,
  Wrench,
  Eye,
  CheckCircle,
  ShieldCheck,
  Scale,
  Zap,
  Phone,
  Database,
  Check,
  ArrowDown,
} from 'lucide-react'

const BG_VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260511_230229_7c9bc431-46cf-489a-948d-e8144d8eb5d4.mp4'

const layers = [
  {
    num: '01',
    name: 'Intent Layer',
    chinese: '人类意图层',
    description:
      'Users encode pre-authorized intentions as structured tasks — each with triggers, risk levels, allowed channels, and forbidden actions. Agents cannot invent new tasks; they only execute what was pre-defined.',
    tags: ['Task triggers', 'Risk classification', 'Allowed channels', 'Forbidden actions', 'Approval flags'],
    Icon: Brain,
  },
  {
    num: '02',
    name: 'State Layer',
    chinese: '长期状态机',
    description:
      'A durable state machine persists across days, months, and years. Every transition is logged. The system never self-declares death — it only confirms the user is "confirmed unavailable."',
    tags: ['ACTIVE', 'AT_RISK', 'UNRESPONSIVE', 'VERIFYING', 'CONFIRMED_UNAVAILABLE', 'EXECUTING', 'ARCHIVED'],
    Icon: GitBranch,
  },
  {
    num: '03',
    name: 'Agent Layer',
    chinese: 'Agent 激活层',
    description:
      'Seven specialized agents wake only when a state change demands it. Each has explicit permissions and exits after its task. No always-on agents. No free-form reasoning without bounds.',
    tags: ['Liveness', 'Verification', 'Guardian', 'Policy', 'Executor', 'Escalation', 'Audit'],
    Icon: Bot,
  },
  {
    num: '04',
    name: 'Guardian Layer',
    chinese: '自我维持层',
    description:
      "StillHere doesn't only monitor users — it monitors itself. The Guardian checks API health, provider failover, budget, and workflow integrity before any risky action is attempted.",
    tags: ['Heartbeat checks', 'Provider failover', 'Budget monitoring', 'Workflow recovery', 'Human escalation'],
    Icon: Shield,
  },
  {
    num: '05',
    name: 'Execution Layer',
    chinese: '安全执行层',
    description:
      'Every external action passes a mandatory gate: state check → policy check → risk check → approval check → audit log → execution. No shortcuts. No exceptions.',
    tags: ['Gmail / SMS / Phone', 'Google Drive', 'MongoDB MCP', 'Cloud Workflows', 'Human approval portal'],
    Icon: Wrench,
  },
]

const agents = [
  {
    name: 'Liveness Agent',
    Icon: Eye,
    description: 'Detects inactivity patterns and updates the user risk score over time.',
    can: ['Read check-in history', 'Send user reminders', 'Update risk score'],
    cannot: ['Release legacy data', 'Contact trusted persons'],
  },
  {
    name: 'Verification Agent',
    Icon: CheckCircle,
    description: 'Evaluates whether conditions to enter legacy mode are truly and fully met.',
    can: ['Request human confirmations', 'Contact trusted contacts'],
    cannot: ['Declare unavailability alone', 'Execute any legacy task'],
  },
  {
    name: 'Guardian Agent',
    Icon: ShieldCheck,
    description: 'Monitors system health and self-heals before any action is attempted.',
    can: ['Pause workflows', 'Switch fallback channels', 'Escalate to maintainer'],
    cannot: ['Release private data', 'Modify user-defined rules'],
  },
  {
    name: 'Policy Agent',
    Icon: Scale,
    description: 'Acts as the security gatekeeper for every proposed action in the system.',
    can: ['Approve or block actions', 'Request additional approvals'],
    cannot: ['Send external messages', 'Execute tasks directly'],
  },
  {
    name: 'Executor Agent',
    Icon: Zap,
    description: 'Executes only fully approved, policy-cleared, human-confirmed tasks.',
    can: ['Send pre-written messages', 'Release approved files'],
    cannot: ['Modify task content', 'Bypass Policy Agent'],
  },
  {
    name: 'Escalation Agent',
    Icon: Phone,
    description: 'Routes uncertainty and decision points to the right humans at the right time.',
    can: ['Contact trusted contacts', 'Set response deadlines', 'Trigger fallback chains'],
    cannot: ['Make final decisions autonomously', 'Execute legacy tasks'],
  },
  {
    name: 'Audit Agent',
    Icon: Database,
    description: 'Records every decision, tool call, and state change immutably in MongoDB.',
    can: ['Write audit logs', 'Record all agent decisions'],
    cannot: ['Make operational decisions', 'Trigger any action'],
  },
]

function Logo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const imgHeight = size === 'sm' ? 'h-7' : 'h-8'
  return (
    <div className="flex items-center gap-2">
      <img src="/assets/landing-logo.png" alt="StillHere" className={`${imgHeight} w-auto object-contain`} style={{ mixBlendMode: 'screen' }} />
    </div>
  )
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    setMenuOpen(false)
  }

  const navigateTo = (href: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setLeaving(true)
    setTimeout(() => { window.location.href = href }, 420)
  }

  return (
    <div className="bg-[#080810]" style={{ minHeight: '100dvh' }}>
      {/* Page-leave overlay */}
      <div
        aria-hidden
        className="fixed inset-0 z-[200] bg-black pointer-events-none transition-opacity duration-[420ms] ease-in"
        style={{ opacity: leaving ? 1 : 0 }}
      />
      {/* ─── HERO ─── */}
      <section id="hero" className="relative w-full overflow-hidden" style={{ height: '100dvh' }}>
        <video
          className="absolute inset-0 w-full h-full object-cover"
          autoPlay
          muted
          playsInline
          src={BG_VIDEO}
        />
        <div className="absolute inset-0 bg-black/20" />

        {/* Navbar */}
        <nav className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 sm:px-8 py-5">
          <button onClick={() => scrollTo('hero')} className="cursor-pointer">
            <Logo />
          </button>

          {/* Desktop nav pill */}
          <div className="hidden md:flex liquid-glass items-center gap-1 rounded-xl px-2 py-2">
            <button
              onClick={() => scrollTo('hero')}
              className="flex items-center px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer bg-white/15 text-white"
            >
              Home
            </button>
            <button
              onClick={() => scrollTo('about')}
              className="flex items-center px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer text-white/70 hover:text-white"
            >
              About
            </button>
            <button
              onClick={() => scrollTo('footer')}
              className="flex items-center px-3 py-1.5 rounded-md text-sm transition-colors cursor-pointer text-white/70 hover:text-white"
            >
              Contact
            </button>
          </div>

          {/* Desktop CTAs */}
          <div className="hidden md:flex items-center gap-3">
            <a
              href="/login" onClick={navigateTo('/login')}
              className="liquid-glass text-white text-sm font-medium px-4 py-2.5 rounded-full hover:bg-white/5 transition-colors"
            >
              Log in
            </a>
            <a
              href="/login" onClick={navigateTo('/login')}
              className="bg-white text-black text-sm font-medium px-4 py-2.5 rounded-full hover:bg-white/90 transition-colors"
            >
              Begin Now
            </a>
          </div>

          {/* Mobile toggle — only shown when menu is closed */}
          {!menuOpen && (
            <button
              type="button"
              className="md:hidden liquid-glass text-white p-2 rounded-lg cursor-pointer"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
          )}
        </nav>

        {/* Mobile menu — full card with close button inside */}
        {menuOpen && (
          <div className="absolute top-4 left-4 right-4 z-30 md:hidden liquid-glass rounded-2xl p-4 flex flex-col gap-1">
            <div className="flex items-center justify-between mb-2">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="text-white/70 hover:text-white p-1 cursor-pointer"
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
            {[
              { label: 'Home', id: 'hero' },
              { label: 'About', id: 'about' },
              { label: 'Contact', id: 'footer' },
            ].map((link) => (
              <button
                key={link.label}
                type="button"
                onClick={() => scrollTo(link.id)}
                className="w-full px-4 py-3 rounded-lg text-sm text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer text-center"
              >
                {link.label}
              </button>
            ))}
            <div className="flex gap-2 mt-2 pt-3 border-t border-white/10">
              <a
                href="/login" onClick={navigateTo('/login')}
                className="flex-1 liquid-glass text-white text-sm font-medium px-4 py-2.5 rounded-full text-center hover:bg-white/5 transition-colors"
              >
                Log in
              </a>
              <a
                href="/login" onClick={navigateTo('/login')}
                className="flex-1 bg-white text-black text-sm font-medium px-4 py-2.5 rounded-full text-center hover:bg-white/90 transition-colors"
              >
                Begin Now
              </a>
            </div>
          </div>
        )}

        {/* Hero content */}
        <div className="absolute bottom-0 left-0 z-20 px-6 sm:px-12 max-w-2xl" style={{ paddingBottom: 'max(2.5rem, calc(1.5rem + env(safe-area-inset-bottom)))' }}>
          <h1
            className="text-white text-4xl sm:text-5xl lg:text-6xl font-medium leading-tight tracking-tight mb-4"
            style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
          >
            🪻 Your intentions, honored.
            <br />Your legacy, delivered.
          </h1>
          <p className="text-white/60 text-sm leading-relaxed mb-7 max-w-md">
            StillHere encodes what matters most to you as pre-authorized tasks — then
            guards them with AI agents, state-driven verification, and human approval
            gates until the moment they're truly needed.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/login" onClick={navigateTo('/login')}
              className="bg-white text-black text-sm sm:text-base font-medium px-6 sm:px-7 py-3 rounded-full hover:bg-white/90 transition-colors"
            >
              Start Today
            </a>
            <button
              onClick={() => scrollTo('about')}
              className="liquid-glass text-white text-sm sm:text-base font-medium px-6 sm:px-7 py-3 rounded-full hover:bg-white/5 transition-colors cursor-pointer"
            >
              Discover How
            </button>
          </div>
        </div>
      </section>

      {/* ─── INTRO ─── */}
      <section id="about" className="relative py-28 px-6 overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-4xl mx-auto text-center">
          <p className="text-white/30 text-xs uppercase tracking-[0.2em] mb-5">
            What StillHere Actually Is
          </p>
          <h2
            className="text-white text-3xl sm:text-4xl lg:text-5xl font-medium leading-tight tracking-tight mb-6"
            style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
          >
            A self-preserving agent runtime
            <br className="hidden sm:block" /> for long-term human intent.
          </h2>
          <p className="text-white/50 text-base leading-relaxed max-w-2xl mx-auto mb-14">
            Not a chatbot. Not a digital will. StillHere is a state-driven system that
            holds your intentions, monitors its own health, and executes pre-authorized
            tasks only when every condition, verification, and human approval is met.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                label: 'State-Driven Activation',
                body: 'Agents wake only when state changes demand it. No always-on polling. No idle reasoning.',
              },
              {
                label: 'Human-Gated Execution',
                body: 'No high-risk task executes without verified approval from trusted contacts.',
              },
              {
                label: 'Self-Monitoring System',
                body: 'The Guardian Layer checks whether the system itself is healthy enough to act.',
              },
            ].map((p) => (
              <div key={p.label} className="liquid-glass rounded-2xl p-6 text-left">
                <p className="text-white text-sm font-medium mb-2">{p.label}</p>
                <p className="text-white/50 text-sm leading-relaxed">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── FIVE-LAYER ARCHITECTURE ─── */}
      <section className="relative py-24 px-6 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-white/30 text-xs uppercase tracking-[0.2em] mb-5">System Architecture</p>
            <h2
              className="text-white text-3xl sm:text-4xl font-medium leading-tight tracking-tight"
              style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
            >
              Five layers. One runtime.
            </h2>
          </div>

          {layers.map((layer, index) => {
            const Icon = layer.Icon
            return (
              <div key={layer.num}>
                <div className="liquid-glass rounded-2xl p-6 sm:p-8">
                  <div className="flex items-start gap-4 sm:gap-5">
                    <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-white/5 border border-white/10">
                      <Icon size={18} className="text-white/70" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2 sm:gap-3 mb-2">
                        <span className="text-white/20 text-xs font-mono">{layer.num}</span>
                        <h3 className="text-white font-medium text-base">{layer.name}</h3>
                        <span className="text-white/25 text-xs">{layer.chinese}</span>
                      </div>
                      <p className="text-white/50 text-sm leading-relaxed mb-4">{layer.description}</p>
                      <div className="flex flex-wrap gap-2">
                        {layer.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded-md text-xs text-white/60 bg-white/5 border border-white/10"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                {index < layers.length - 1 && (
                  <div className="flex justify-center py-3">
                    <div className="flex flex-col items-center gap-1">
                      <div className="w-px h-4 bg-white/10" />
                      <ArrowDown size={14} className="text-white/20" />
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* ─── AGENTS ─── */}
      <section className="relative py-24 px-6 overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-white/30 text-xs uppercase tracking-[0.2em] mb-5">Agent Layer · Expanded</p>
            <h2
              className="text-white text-3xl sm:text-4xl font-medium leading-tight tracking-tight"
              style={{ fontFamily: 'var(--font-display), Georgia, serif' }}
            >
              Seven agents. Explicit permissions.
            </h2>
            <p className="text-white/40 text-sm leading-relaxed mt-4 max-w-xl mx-auto">
              Each agent activates only when called, executes only what it&apos;s authorized
              to do, and exits. No always-on agents. No free-form action.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents.map((agent, i) => {
              const Icon = agent.Icon
              const isLast = i === agents.length - 1
              return (
                <div
                  key={agent.name}
                  className={`liquid-glass rounded-2xl p-5 flex flex-col gap-4 ${
                    isLast ? 'sm:col-span-2 lg:col-span-1 lg:col-start-2' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
                      <Icon size={16} className="text-white/70" />
                    </div>
                    <h3 className="text-white text-sm font-medium">{agent.name}</h3>
                  </div>
                  <p className="text-white/40 text-xs leading-relaxed">{agent.description}</p>
                  <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                    {agent.can.map((item) => (
                      <div key={item} className="flex items-start gap-2">
                        <Check size={12} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                        <span className="text-white/60 text-xs">{item}</span>
                      </div>
                    ))}
                    {agent.cannot.map((item) => (
                      <div key={item} className="flex items-start gap-2">
                        <X size={12} className="text-red-400/70 mt-0.5 flex-shrink-0" />
                        <span className="text-white/30 text-xs">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer id="footer" className="relative border-t border-white/5 py-12 px-6">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <Logo size="sm" />
          <p className="text-white/20 text-xs text-center">
            A self-preserving legacy agent runtime · Built for Google Cloud Hackathon 2026
          </p>
          <p className="text-white/20 text-xs">© 2026 StillHere</p>
        </div>
      </footer>
    </div>
  )
}
