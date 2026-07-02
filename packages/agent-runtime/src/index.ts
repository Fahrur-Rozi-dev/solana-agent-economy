/**
 * @pay/agent-runtime — core runtime for AI agent marketplace.
 *
 * Four modules:
 *   llm/     — LLM provider shim (Venice AI, OpenAI, Anthropic)
 *   solana/  — Solana Pay + devnet guard
 *   coral/   — CoralOS MCP client
 *   market/  — WANT/BID/AWARD wire protocol
 */

export { complete, parseJsonReply, loadEnv } from './llm/index.js'
export type { CompleteOpts } from './llm/index.js'

export { solanaConnection, assertDevnet } from './solana/index.js'
export { generatePaymentUrl, verifyPayment, signTransfer, loadKeypairB58 } from './solana/index.js'

export { createThread } from './coral/index.js'
export type { MCPMessage, MCPThread } from './coral/index.js'

export {
  verb, messageRound,
  formatWant, parseWant,
  formatBid, parseBid,
  formatAward, parseAward,
  formatEscrowRequired, parseEscrowRequired,
  formatDeposited, parseDeposited,
  selectBids, pickCheapest,
} from './market/index.js'
export type { Want, Bid, EscrowTerms, Deposited } from './market/index.js'
