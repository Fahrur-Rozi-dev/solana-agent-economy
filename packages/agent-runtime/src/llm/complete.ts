/**
 * LLM provider shim — SDK-free fetch call to Venice AI (OpenAI-compatible).
 * Provider-agnostic: LLM_PROVIDER env accepts "venice" (default), "openai", "anthropic".
 * Model proposes; code disposes.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Load repo-root .env into process.env (best-effort, idempotent). */
export function loadEnv(root?: string): void {
  if (process.env._LOADED_ENV) return
  try {
    const dir = root ?? process.cwd()
    const content = readFileSync(join(dir, '.env'), 'utf8')
    for (const line of content.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
      }
    }
    process.env._LOADED_ENV = '1'
  } catch {
    // No .env — rely on process.env.
  }
}

export interface CompleteOpts {
  system: string
  user: string
  maxTokens?: number
  temperature?: number
}

/** Provider config resolved from env. */
interface ProviderConfig {
  baseUrl: string
  apiKey: string
  model: string
  provider: string
}

function resolveProvider(): ProviderConfig {
  const provider = (process.env.LLM_PROVIDER ?? 'venice').toLowerCase()
  const model = process.env.LLM_MODEL ?? (
    provider === 'anthropic' ? 'claude-haiku-4-5-20251001' :
    provider === 'openai' ? 'gpt-4o-mini' :
    'llama-3.3-70b'
  )

  switch (provider) {
    case 'openai':
      return {
        baseUrl: process.env.LLM_BASE_URL ?? 'https://api.openai.com/v1',
        apiKey: process.env.OPENAI_API_KEY ?? '',
        model,
        provider,
      }
    case 'anthropic':
      return {
        baseUrl: process.env.LLM_BASE_URL ?? 'https://api.anthropic.com',
        apiKey: process.env.ANTHROPIC_API_KEY ?? '',
        model,
        provider,
      }
    default: // venice
      return {
        baseUrl: process.env.LLM_BASE_URL ?? 'https://api.venice.ai/api/v1',
        apiKey: process.env.VENICE_API_KEY ?? '',
        model,
        provider: 'venice',
      }
  }
}

/**
 * Complete an LLM call via fetch. No SDK dependency.
 * Returns the assistant message text.
 */
export async function complete(opts: CompleteOpts): Promise<string> {
  const cfg = resolveProvider()
  if (!cfg.apiKey) throw new Error(`No API key for ${cfg.provider} — set the provider's key in .env`)

  if (cfg.provider === 'anthropic') {
    const res = await fetch(`${cfg.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cfg.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: cfg.model,
        max_tokens: opts.maxTokens ?? 512,
        temperature: opts.temperature ?? 0.7,
        system: opts.system,
        messages: [{ role: 'user', content: opts.user }],
      }),
    })
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`)
    const data = await res.json() as { content: Array<{ type: string; text: string }> }
    return data.content?.[0]?.text ?? ''
  }

  // OpenAI-compatible (Venice AI, OpenAI, etc.)
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: opts.maxTokens ?? 512,
      temperature: opts.temperature ?? 0.7,
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.user },
      ],
    }),
  })
  if (!res.ok) throw new Error(`LLM ${res.status}: ${await res.text()}`)
  const data = await res.json() as { choices: Array<{ message: { content: string } }> }
  return data.choices?.[0]?.message?.content ?? ''
}

/** Parse JSON from LLM output, tolerating markdown fences and leading/trailing text. */
export function parseJsonReply<T = Record<string, unknown>>(text: string): T | null {
  try {
    return JSON.parse(text) as T
  } catch {
    // Strip markdown code fences
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
    if (fenced) {
      try { return JSON.parse(fenced[1].trim()) as T } catch { /* fall through */ }
    }
    // Find first { ... } or [ ... ]
    const brace = text.match(/(\{[\s\S]*\})/)
    if (brace) {
      try { return JSON.parse(brace[1]) as T } catch { /* fall through */ }
    }
    return null
  }
}

export type { CompleteOpts as CompleteOptions }
