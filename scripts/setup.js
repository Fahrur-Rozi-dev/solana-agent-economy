#!/usr/bin/env node
/**
 * Environment setup helper — generates .env template and checks dependencies.
 *
 * Usage:
 *   node scripts/setup.js
 *   npm run setup
 */

import { writeFileSync, existsSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

console.log(`
╔══════════════════════════════════════════════╗
║     🤖 Solana Agent Economy — Setup          ║
╚══════════════════════════════════════════════╝
`)

// ── 1. Check Node.js version ──
const nodeVersion = process.version
const major = parseInt(nodeVersion.slice(1), 10)
if (major < 20) {
  console.log(`✗ Node.js ${nodeVersion} detected. Requires ≥ 20.`)
  console.log('  Install: https://nodejs.org/')
  process.exit(1)
}
console.log(`✓ Node.js ${nodeVersion}`)

// ── 2. Generate .env if missing ──
const envPath = join(ROOT, '.env')
const envExamplePath = join(ROOT, '.env.example')

if (!existsSync(envPath)) {
  const template = `# Solana Agent Economy — Environment Config
#
# LLM Provider (venice | openai | anthropic)
LLM_PROVIDER=venice

# API Keys (set the one matching your LLM_PROVIDER)
VENICE_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=

# LLM Model override (optional — uses provider defaults)
# LLM_MODEL=llama-3.3-70b

# LLM Base URL override (optional — uses provider defaults)
# LLM_BASE_URL=https://api.venice.ai/api/v1

# Solana RPC URL
SOLANA_RPC_URL=https://api.devnet.solana.com

# Server config
PORT=8801
HOST=localhost
`
  writeFileSync(envPath, template)
  console.log(`✓ Created .env — add your API key to get started`)

  // Also write .env.example
  if (!existsSync(envExamplePath)) {
    writeFileSync(envExamplePath, template)
  }
} else {
  console.log('✓ .env already exists')
}

// ── 3. Install dependencies ──
console.log('\nInstalling dependencies...')

function tryInstall(label, cwd) {
  const pkgPath = join(cwd, 'package.json')
  if (!existsSync(pkgPath)) return
  try {
    execSync('npm install --silent', { cwd, stdio: 'pipe' })
    console.log(`✓ ${label} dependencies installed`)
  } catch {
    console.log(`⚠ ${label} npm install failed — run manually: cd ${cwd} && npm install`)
  }
}

tryInstall('Root', ROOT)
tryInstall('Agent Runtime', join(ROOT, 'packages', 'agent-runtime'))
tryInstall('Marketplace', join(ROOT, 'examples', 'ai-marketplace'))

// ── 4. Check optional tools ──
console.log('\nOptional tools:')

function checkTool(cmd, label, installHint) {
  try {
    execSync(`${cmd} --version`, { stdio: 'pipe' })
    console.log(`  ✓ ${label}`)
  } catch {
    console.log(`  ○ ${label} not found — ${installHint}`)
  }
}

checkTool('solana', 'Solana CLI', 'sh -c "$(curl -sSfL https://solana-install.stable.solana.com/release/install)"')
checkTool('anchor', 'Anchor CLI', 'cargo install --git https://github.com/coral-xyz/anchor avm')
checkTool('tsx', 'tsx (TypeScript runner)', 'npm install -g tsx')

// ── 5. Summary ──
console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Setup complete! Next steps:

  1. Edit .env — add your LLM API key
  2. npm run build:runtime — compile the runtime
  3. npm run dev — start the demo server

For on-chain escrow (optional):
  solana config set --url devnet
  solana airdrop 2   # free devnet SOL

`)
