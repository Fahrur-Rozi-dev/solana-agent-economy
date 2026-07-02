#!/usr/bin/env node
/**
 * Demo launcher — starts the AI agent marketplace proxy server.
 *
 * Usage:
 *   node scripts/launch.js
 *   npm run dev
 */

import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

// Load .env
const envPath = join(ROOT, '.env')
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !(m[1] in process.env)) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
  console.log('✓ Loaded .env')
}

// Check for API key
const hasKey = process.env.VENICE_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY
if (!hasKey) {
  console.log('\n⚠  No LLM API key found in .env')
  console.log('   Set one of: VENICE_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY')
  console.log('   Services will fail without an API key.\n')
}

console.log(`
╔══════════════════════════════════════════════╗
║        🤖 Solana Agent Economy               ║
║        AI Agent Marketplace Demo             ║
╚══════════════════════════════════════════════╝

Starting proxy server...

Services:
  • text-analysis  — sentiment, summarize, extract, translate  (0.0003 SOL)
  • code-review    — bugs, security, style, performance        (0.0005 SOL)
  • image-prompt   — SD, DALL-E, Midjourney prompts            (0.0002 SOL)

Quick test:
  curl -X POST http://localhost:8801/api/deliver \\
    -H 'Content-Type: application/json' \\
    -d '{"request": "text-analysis sentiment I love building on Solana!"}'

API:
  GET  /api/services   — list available services
  POST /api/deliver    — execute a service
  POST /api/settle     — settle an escrow
  GET  /api/status     — health check
`)

// Import and start the server
const serverPath = join(ROOT, 'examples', 'ai-marketplace', 'server', 'proxy.ts')

try {
  // Use tsx or ts-node if available, otherwise try direct import
  const { execSync } = await import('node:child_process')
  execSync(`npx tsx ${serverPath}`, { stdio: 'inherit', cwd: ROOT })
} catch {
  // Fallback: try running via node with loader
  try {
    await import(serverPath)
  } catch (err) {
    console.error('\n✗ Failed to start server.')
    console.error('  Install tsx: npm install -g tsx')
    console.error('  Then run: tsx examples/ai-marketplace/server/proxy.ts')
    console.error(`\n  Error: ${err.message}`)
    process.exit(1)
  }
}
