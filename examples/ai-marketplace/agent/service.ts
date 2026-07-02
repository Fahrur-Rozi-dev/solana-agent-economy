/**
 * deliverService() — THE fork point.
 *
 * This is the one function you replace to sell your own service.
 * The default implementation sells LLM-powered AI services:
 *   - text-analysis: Sentiment, summarization, entity extraction, translation
 *   - code-review: Bug detection, security audit, style/performance review
 *   - image-prompt: Optimized prompt generation for SD/DALL-E/Midjourney
 *
 * Request grammar:
 *   "text-analysis sentiment <text>"     → Sentiment analysis
 *   "text-analysis summarize <text>"     → Text summarization
 *   "text-analysis extract <text>"       → Entity extraction
 *   "text-analysis translate <text>"     → Translation
 *   "code-review <language> <focus> <code>" → Code review
 *   "image-prompt <style> <format> <concept>" → Image prompt gen
 *
 * Pillars in play:
 *   - LLM    Venice AI / OpenAI / Anthropic powers the analysis
 *   - Solana buyer escrow settles delivery on-chain
 *   - Market WANT/BID/AWARD protocol for competitive bidding
 */
import { analyzeText, reviewCode, generateImagePrompt } from './services/index.js'

export async function deliverService(request: string): Promise<string> {
  const tokens = request.trim().split(/\s+/).filter(Boolean)
  const service = (tokens[0] ?? 'text-analysis').toLowerCase()
  const rest = tokens.slice(1)

  try {
    switch (service) {
      // ── Text Analysis ──
      case 'text-analysis': {
        const analysis = (rest[0] ?? 'sentiment') as 'sentiment' | 'summarize' | 'extract' | 'translate'
        const text = rest.slice(1).join(' ')
        if (!text) return JSON.stringify({ error: 'usage: text-analysis <sentiment|summarize|extract|translate> <text>' })
        const result = await analyzeText({ text, analysis })
        return JSON.stringify({ ...result, timestamp: new Date().toISOString() })
      }

      // ── Code Review ──
      case 'code-review': {
        const language = rest[0] ?? 'typescript'
        const focus = (rest[1] ?? 'all') as 'bugs' | 'security' | 'style' | 'performance' | 'all'
        const code = rest.slice(2).join(' ')
        if (!code) return JSON.stringify({ error: 'usage: code-review <language> <focus> <code>' })
        const result = await reviewCode({ code, language, focus })
        return JSON.stringify({ ...result, timestamp: new Date().toISOString() })
      }

      // ── Image Prompt Generation ──
      case 'image-prompt': {
        const style = (rest[0] ?? 'any') as 'photorealistic' | 'anime' | 'oil-painting' | 'cyberpunk' | 'minimalist' | 'any'
        const format = (rest[1] ?? 'generic') as 'sd' | 'dalle' | 'midjourney' | 'generic'
        const concept = rest.slice(2).join(' ')
        if (!concept) return JSON.stringify({ error: 'usage: image-prompt <style> <format> <concept>' })
        const result = await generateImagePrompt({ concept, style, outputFormat: format })
        return JSON.stringify({ ...result, timestamp: new Date().toISOString() })
      }

      default:
        return JSON.stringify({
          error: `Unknown service: ${service}`,
          available: ['text-analysis', 'code-review', 'image-prompt'],
        })
    }
  } catch (e) {
    return JSON.stringify({ error: `Service delivery failed: ${(e as Error).message}` })
  }
}

/** Service catalog for marketplace discovery. */
export const SERVICE_CATALOG = [
  {
    name: 'text-analysis',
    description: 'LLM-powered sentiment analysis, summarization, entity extraction, translation',
    args: ['sentiment', 'summarize', 'extract', 'translate'],
    basePriceSol: 0.0003,
  },
  {
    name: 'code-review',
    description: 'AI code review for bugs, security, style, and performance',
    args: ['bugs', 'security', 'style', 'performance', 'all'],
    basePriceSol: 0.0005,
  },
  {
    name: 'image-prompt',
    description: 'Optimized image generation prompts for SD, DALL-E, Midjourney',
    args: ['photorealistic', 'anime', 'oil-painting', 'cyberpunk', 'minimalist'],
    basePriceSol: 0.0002,
  },
]
