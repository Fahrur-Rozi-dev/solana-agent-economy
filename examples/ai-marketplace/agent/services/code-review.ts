/**
 * Code Review Service — LLM-powered code analysis.
 * Reviews code for bugs, style, security, and best practices.
 */
import { complete, parseJsonReply } from '@pay/agent-runtime'

export interface CodeReviewRequest {
  code: string
  language: string
  focus: 'bugs' | 'security' | 'style' | 'performance' | 'all'
}

export interface CodeReviewResult {
  service: 'code-review'
  language: string
  focus: string
  issues: Array<{
    severity: 'critical' | 'warning' | 'info'
    line?: number
    message: string
    suggestion: string
    category: string
  }>
  score: number
  summary: string
  loc: number
}

/** Review code using LLM. Returns structured issues. */
export async function reviewCode(req: CodeReviewRequest): Promise<CodeReviewResult> {
  const focusDescriptions: Record<string, string> = {
    bugs: 'Find logic errors, edge cases, null-pointer risks, race conditions, and incorrect assumptions.',
    security: 'Find injection risks, auth flaws, data leaks, unsafe deserialization, and OWASP Top 10 vulnerabilities.',
    style: 'Check naming conventions, formatting, code organization, and adherence to language idioms.',
    performance: 'Find bottlenecks, unnecessary allocations, O(n²) loops, and caching opportunities.',
    all: 'Find bugs, security issues, style problems, and performance bottlenecks.',
  }

  const system = `You are a senior code reviewer. Review the ${req.language} code focusing on ${req.focus}.
${focusDescriptions[req.focus] ?? focusDescriptions.all}
Return ONLY JSON: {
  "issues": [{ "severity": "critical|warning|info", "line": number|null, "message": string, "suggestion": string, "category": string }],
  "score": number (0-100),
  "summary": string
}`

  const user = `Language: ${req.language}\n\nCode:\n\`\`\`${req.language}\n${req.code.slice(0, 6000)}\n\`\`\``

  const raw = await complete({ system, user, maxTokens: 2048 })
  const parsed = parseJsonReply<{ issues?: Array<Record<string, unknown>>; score?: number; summary?: string }>(raw) ?? { issues: [], score: 50, summary: raw }

  const issues = (parsed.issues ?? []).map((i) => ({
    severity: (i.severity as 'critical' | 'warning' | 'info') ?? 'info',
    line: (i.line as number) ?? undefined,
    message: (i.message as string) ?? 'Unknown issue',
    suggestion: (i.suggestion as string) ?? '',
    category: (i.category as string) ?? 'general',
  }))

  return {
    service: 'code-review',
    language: req.language,
    focus: req.focus,
    issues,
    score: parsed.score ?? 50,
    summary: parsed.summary ?? 'Review complete',
    loc: req.code.split('\n').length,
  }
}
