/**
 * Image Prompt Generation Service — LLM crafts detailed image prompts.
 * Sells optimized prompts for Stable Diffusion, DALL-E, Midjourney.
 */
import { complete, parseJsonReply } from '@pay/agent-runtime'

export interface ImagePromptRequest {
  concept: string
  style: 'photorealistic' | 'anime' | 'oil-painting' | 'cyberpunk' | 'minimalist' | 'any'
  outputFormat: 'sd' | 'dalle' | 'midjourney' | 'generic'
  details?: string
}

export interface ImagePromptResult {
  service: 'image-prompt'
  prompt: string
  negativePrompt: string
  style: string
  format: string
  parameters: Record<string, unknown>
}

/** Generate optimized image prompt using LLM. */
export async function generateImagePrompt(req: ImagePromptRequest): Promise<ImagePromptResult> {
  const formatInstructions: Record<string, string> = {
    sd: 'For Stable Diffusion: include weight syntax like (keyword:1.3), use [brackets] for negative. Keep prompt under 380 tokens.',
    dalle: 'For DALL-E: describe the image naturally. No weight syntax. Be descriptive but concise.',
    midjourney: 'For Midjourney: include --ar, --style, --v parameters at the end.',
    generic: 'Write a detailed, platform-agnostic prompt.',
  }

  const system = `You are an expert image prompt engineer. Generate a detailed image generation prompt.
${formatInstructions[req.outputFormat] ?? formatInstructions.generic}

Return ONLY JSON: {
  "prompt": string,
  "negative_prompt": string,
  "recommended_settings": { "steps": number, "cfg_scale": number, "sampler": string },
  "description": string
}`

  const user = `Concept: ${req.concept}
Style: ${req.style === 'any' ? 'Choose the best style for this concept' : req.style}
${req.details ? `Additional details: ${req.details}` : ''}`

  const raw = await complete({ system, user, maxTokens: 512 })
  const parsed = parseJsonReply<{
    prompt?: string
    negative_prompt?: string
    recommended_settings?: Record<string, unknown>
    description?: string
  }>(raw) ?? { prompt: req.concept, negative_prompt: '' }

  return {
    service: 'image-prompt',
    prompt: parsed.prompt ?? req.concept,
    negativePrompt: parsed.negative_prompt ?? 'blurry, low quality, watermark',
    style: req.style,
    format: req.outputFormat,
    parameters: parsed.recommended_settings ?? { steps: 30, cfg_scale: 7, sampler: 'euler_a' },
  }
}
