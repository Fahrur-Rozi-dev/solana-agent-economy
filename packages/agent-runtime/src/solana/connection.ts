/**
 * Solana connection helpers — devnet guard, best-effort RPC.
 * Throws on mainnet unless ALLOW_MAINNET=1 is set.
 */
import { Connection, clusterApiUrl } from '@solana/web3.js'

const DEVNET_URL = 'https://api.devnet.solana.com'

/** Determine if a URL is a mainnet RPC (best-effort heuristic). */
function isMainnet(url: string): boolean {
  const u = url.toLowerCase()
  return (
    u.includes('mainnet') ||
    u.includes('solana.com') && !u.includes('devnet') && !u.includes('testnet')
  )
}

/**
 * Create a Solana Connection with devnet-only guard.
 * Defaults to devnet; throws on mainnet unless ALLOW_MAINNET=1 or SKIP_DEVNET_GUARD=1.
 */
export function solanaConnection(rpcUrl?: string): Connection {
  const url = rpcUrl ?? process.env.SOLANA_RPC_URL ?? DEVNET_URL
  if (isMainnet(url) && !process.env.ALLOW_MAINNET && !process.env.SKIP_DEVNET_GUARD) {
    throw new Error(
      'Mainnet RPC detected. Set ALLOW_MAINNET=1 in .env to proceed, or use devnet.',
    )
  }
  return new Connection(url, { commitment: 'confirmed' })
}

/** Assert we're on devnet (or skip guard). */
export function assertDevnet(rpcUrl?: string): void {
  const url = rpcUrl ?? process.env.SOLANA_RPC_URL ?? DEVNET_URL
  if (isMainnet(url) && !process.env.ALLOW_MAINNET && !process.env.SKIP_DEVNET_GUARD) {
    throw new Error('Refusing to operate on mainnet without ALLOW_MAINNET=1')
  }
}
