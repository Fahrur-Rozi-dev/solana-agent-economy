/**
 * Market protocol — wire format for the open marketplace.
 * Pure functions for formatting/parsing. Agents route over CoralOS threads.
 *
 *   WANT   round=<n> service=<name> arg=<token> budget=<sol>
 *   BID    round=<n> price=<sol> by=<seller> [note=<text>]
 *   AWARD  round=<n> to=<seller> [reason="<text>"]
 *   ESCROW_REQUIRED round=<n> reference=<R> seller=<addr> amount=<sol> deadline=<secs>
 *   DEPOSITED round=<n> reference=<R> buyer=<addr> sig=<sig>
 *   DELIVERED round=<n> reference=<R> [data=<json>]
 *   RELEASED round=<n> reference=<R> sig=<sig>
 *   REFUNDED round=<n> reference=<R>
 */

export interface Want {
  round: number
  service: string
  arg: string
  budgetSol: number
}

export interface Bid {
  round: number
  priceSol: number
  by: string
  note?: string
}

export interface EscrowTerms {
  round: number
  reference: string
  seller: string
  amountSol: number
  deadlineSecs: number
  settlement?: 'direct' | 'arbiter'
}

export interface Deposited {
  round: number
  reference: string
  buyer: string
  sig: string
  vault?: string
  settlement?: 'direct' | 'arbiter'
  arbiter?: string
}

// ── Parsing helpers ──

const num = (text: string, key: string): number | undefined => {
  const m = text.match(new RegExp(`${key}=([\\d.]+)`))
  return m ? Number(m[1]) : undefined
}

const tok = (text: string, key: string): string | undefined =>
  text.match(new RegExp(`${key}=(\\S+)`))?.[1]

/** The leading verb of a market message, or '' if none. */
export function verb(text: string): string {
  return text.trim().split(/\s+/)[0]?.toUpperCase() ?? ''
}

/** Extract the round tag for correlation, or undefined. */
export function messageRound(text: string): number | undefined {
  return num(text, 'round')
}

// ── WANT ──
export function formatWant(w: Want): string {
  return `WANT round=${w.round} service=${w.service} arg=${w.arg} budget=${w.budgetSol}`
}

export function parseWant(text: string): Want | null {
  if (verb(text) !== 'WANT') return null
  const round = num(text, 'round')
  const service = tok(text, 'service')
  const arg = tok(text, 'arg')
  const budgetSol = num(text, 'budget')
  if (round == null || !service || arg == null || budgetSol == null) return null
  return { round, service, arg, budgetSol }
}

// ── BID ──
export function formatBid(b: Bid): string {
  const base = `BID round=${b.round} price=${b.priceSol} by=${b.by}`
  return b.note ? `${base} note=${b.note}` : base
}

export function parseBid(text: string): Bid | null {
  if (verb(text) !== 'BID') return null
  const round = num(text, 'round')
  const priceSol = num(text, 'price')
  const by = tok(text, 'by')
  if (round == null || priceSol == null || !by) return null
  const note = text.match(/note=(.+)$/)?.[1]?.trim()
  return { round, priceSol, by, ...(note ? { note } : {}) }
}

// ── AWARD ──
export function formatAward(round: number, to: string, reason?: string): string {
  const base = `AWARD round=${round} to=${to}`
  return reason ? `${base} reason="${reason.replace(/"/g, "'")}"` : base
}

export function parseAward(text: string): { round: number; to: string; reason?: string } | null {
  if (verb(text) !== 'AWARD') return null
  const round = num(text, 'round')
  const to = tok(text, 'to')
  if (round == null || !to) return null
  const reason = text.match(/reason="([^"]*)"/)?.[1]
  return { round, to, ...(reason ? { reason } : {}) }
}

// ── ESCROW_REQUIRED ──
export function formatEscrowRequired(t: EscrowTerms): string {
  const base = `ESCROW_REQUIRED round=${t.round} reference=${t.reference} seller=${t.seller} amount=${t.amountSol} deadline=${t.deadlineSecs}`
  return t.settlement ? `${base} settlement=${t.settlement}` : base
}

export function parseEscrowRequired(text: string): EscrowTerms | null {
  if (verb(text) !== 'ESCROW_REQUIRED') return null
  const round = num(text, 'round')
  const reference = tok(text, 'reference')
  const seller = tok(text, 'seller')
  const amountSol = num(text, 'amount')
  const deadlineSecs = num(text, 'deadline')
  if (round == null || !reference || !seller || amountSol == null || deadlineSecs == null) return null
  const settlement = tok(text, 'settlement')
  return {
    round, reference, seller, amountSol, deadlineSecs,
    ...(settlement === 'direct' || settlement === 'arbiter' ? { settlement } : {}),
  }
}

// ── DEPOSITED ──
export function formatDeposited(d: Deposited): string {
  const parts = [`DEPOSITED round=${d.round}`, `reference=${d.reference}`, `buyer=${d.buyer}`, `sig=${d.sig}`]
  if (d.settlement) parts.push(`settlement=${d.settlement}`)
  if (d.vault) parts.push(`vault=${d.vault}`)
  if (d.arbiter) parts.push(`arbiter=${d.arbiter}`)
  return parts.join(' ')
}

export function parseDeposited(text: string): Deposited | null {
  if (verb(text) !== 'DEPOSITED') return null
  const round = num(text, 'round')
  const reference = tok(text, 'reference')
  const buyer = tok(text, 'buyer')
  const sig = tok(text, 'sig')
  if (round == null || !reference || !buyer || !sig) return null
  const settlement = tok(text, 'settlement')
  const vault = tok(text, 'vault')
  const arbiter = tok(text, 'arbiter')
  return {
    round, reference, buyer, sig,
    ...(settlement === 'direct' || settlement === 'arbiter' ? { settlement } : {}),
    ...(vault ? { vault } : {}),
    ...(arbiter ? { arbiter } : {}),
  }
}

// ── Selection ──

/** Keep only bids for round, deduped by seller (last bid wins). */
export function selectBids(bids: Bid[], round: number): Bid[] {
  const bySeller = new Map<string, Bid>()
  for (const b of bids) if (b.round === round) bySeller.set(b.by, b)
  return [...bySeller.values()]
}

/** The cheapest bid. Ties → first seen. */
export function pickCheapest(bids: Bid[]): Bid | undefined {
  return [...bids].sort((a, b) => a.priceSol - b.priceSol)[0]
}
