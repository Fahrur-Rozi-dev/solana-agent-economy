/**
 * Text Analysis Service — sentiment, summarization, entity extraction.
 * Uses LLM to process text and return structured analysis.
 */
import { complete, parseJsonReply } from '@pay/agent-runtime'

export interface TextAnalysisRequest {
  text: string
  analysis: 'sentiment' | 'summarize' | 'extract' | 'translate'
  language?: string
}

export interface TextAnalysisResult {
  service: 'text-analysis'
  analysis: string
  result: Record<string, unknown>
  confidence: number
  tokens: number
}

/** Analyze text using LLM. Returns structured JSON. */
export async function analyzeText(req: TextAnalysisRequest): Promise<TextAnalysisResult> {
  const systemPrompt = {
    sentiment: `You are a sentiment analyst. Analyze the given text and return JSON: {
      "sentiment": "positive|negative|neutral",
      "score": number (0-1),
      "key_phrases": string[],
      "summary": string
    }`,
    summarize: `You are a text summarizer. Summarize the given text and return JSON: {
      "summary": string,
      "key_points": string[],
      "tone": string,
      "reading_time_seconds": number
    }`,
    extract: `You are an information extractor. Extract structured data from the text and return JSON: {
      "entities": [{ "name": string, "type": "person|org|place|date|other", "relevance": number }],
      "keywords": string[],
      "topics": string[]
    }`,
    translate: `You are a translator. Translate the text to ${req.language ?? 'English'} and return JSON: {
      "translated_text": string,
      "source_language": string,
      "confidence": number
    }`,
  }

  const system = systemPrompt[req.analysis] ?? systemPrompt.summarize
  const user = `Text: ${req.text.slice(0, 4000)}`

  const raw = await complete({ system, user, maxTokens: 1024 })
  const parsed = parseJsonReply(raw) ?? { raw }

  return {
    service: 'text-analysis',
    analysis: req.analysis,
    result: parsed,
    confidence: parsed.confidence ?? 0.85,
    tokens: Math.ceil(req.text.length / 4),
  }
}
