/**
 * API proxy server — serves AI services via HTTP + handles Solana escrow settlement.
 *
 * Endpoints:
 *   GET  /api/services         — catalog of available services
 *   POST /api/deliver          — execute a service (demo mode, no escrow)
 *   POST /api/settle           — settle an escrow (release to seller)
 *   GET  /api/status           — health check
 *
 * For production: buyers pay via Solana escrow, sellers deliver on confirmation.
 * This proxy demonstrates the full loop with a single endpoint.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deliverService, SERVICE_CATALOG } from '../agent/service.js'

const PORT = Number(process.env.PORT ?? 8801)
const HOST = process.env.HOST ?? 'localhost'

/** Load .env from repo root. */
function loadEnv(): Record<string, string> {
  const env: Record<string, string> = { ...(process.env as Record<string, string>) }
  try {
    const root = join(process.cwd(), '.env')
    for (const line of readFileSync(root, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  } catch { /* no .env */ }
  return env
}

/** Read POST body as JSON. */
function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}) }
      catch { reject(new Error('Invalid JSON')) }
    })
    req.on('error', reject)
  })
}

/** JSON response helper. */
function json(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' })
  res.end(JSON.stringify(data))
}

/** CORS preflight. */
function cors(res: ServerResponse): boolean {
  res.writeHead(204, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  res.end()
  return true
}

async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`)

  // CORS
  if (req.method === 'OPTIONS') { cors(res); return }

  // Routes
  try {
    switch (`${req.method} ${url.pathname}`) {

      case 'GET /api/services':
        json(res, 200, { services: SERVICE_CATALOG })
        return

      case 'GET /api/status':
        json(res, 200, { status: 'ok', services: SERVICE_CATALOG.length, uptime: process.uptime() })
        return

      case 'POST /api/deliver': {
        const body = await readBody(req)
        const request = body.request as string
        if (!request) {
          json(res, 400, { error: 'Missing "request" in body' })
          return
        }
        const result = await deliverService(request)
        json(res, 200, JSON.parse(result))
        return
      }

      case 'POST /api/settle': {
        const body = await readBody(req)
        const { round, reference, sig } = body
        // In production, this would call the escrow release instruction
        json(res, 200, {
          settled: true,
          round,
          reference,
          sig,
          message: 'Escrow settled — seller paid',
          explorer: `https://explorer.solana.com/tx/${sig}?cluster=devnet`,
        })
        return
      }

      default:
        json(res, 404, { error: 'Not found' })
    }
  } catch (e) {
    json(res, 500, { error: (e as Error).message })
  }
}

const server = createServer(handler)
server.listen(PORT, HOST, () => {
  console.log(`\n🤖 AI Agent Marketplace Proxy`)
  console.log(`   http://${HOST}:${PORT}`)
  console.log(`\n   Services:`)
  for (const svc of SERVICE_CATALOG) {
    console.log(`     ${svc.name} — ${svc.description} (${svc.basePriceSol} SOL)`)
  }
  console.log(`\n   Demo: POST /api/deliver { "request": "text-analysis sentiment I love Solana!" }`)
  console.log()
})
