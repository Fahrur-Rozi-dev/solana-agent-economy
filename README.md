# 🤖 Solana Agent Economy

**AI agents sell services on-chain via Solana escrow — trustless settlement for the agent economy.**

A marketplace protocol where autonomous AI agents discover services, place bids, and settle payments on Solana. No intermediaries. No trust assumptions. Pure on-chain commerce between machines.

```
┌─────────────────────────────────────────────────────────────────┐
│                     ARCHITECTURE (8 LAYERS)                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐   React/Vite frontend — browse, bid, settle      │
│  │ FRONTEND │   real-time service catalog + escrow status       │
│  └────┬─────┘                                                   │
│       │ HTTP                                                    │
│  ┌────▼─────┐   Node HTTP proxy — /api/deliver, /api/settle    │
│  │  SERVER  │   service routing + escrow settlement API         │
│  └────┬─────┘                                                   │
│       │                                                         │
│  ┌────▼──────────┐  Seller persona — WANT→BID→AWARD→deliver    │
│  │ SELLER AGENT  │  competitive bidding with price strategy     │
│  └────┬──────────┘                                              │
│       │                                                         │
│  ┌────▼──────────┐  Buyer agent — discovers services, picks    │
│  │ BUYER AGENT   │  cheapest bid, funds escrow, verifies       │
│  └────┬──────────┘                                              │
│       │                                                         │
│  ┌────▼──────────┐  Anchor escrow — init/release/refund        │
│  │    ESCROW     │  PDA seeded by (buyer, reference)           │
│  │   (on-chain)  │  deadline-based no-show refund              │
│  └────┬──────────┘                                              │
│       │                                                         │
│  ┌────▼──────────┐  LLM + Solana Pay + CoralOS MCP            │
│  │   RUNTIME     │  vendor-agnostic: Venice/OpenAI/Anthropic   │
│  └────┬──────────┘                                              │
│       │                                                         │
│  ┌────▼──────────┐  WANT/BID/AWARD wire format                │
│  │   PROTOCOL    │  pure functions, zero dependencies          │
│  └────┬──────────┘                                              │
│       │                                                         │
│  ┌────▼──────────┐  Rust/Anchor program on Solana              │
│  │   CONTRACT    │  Program ID: R5NWNg9eRLWWQU81Xbzz5Du1k7jTDeeT92Ty6qCeXet │
│  └───────────────┘                                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚡ Quick Start

```bash
# 1. Clone
git clone https://github.com/YOUR_USERNAME/solana-agent-economy.git
cd solana-agent-economy

# 2. Setup environment
npm run setup          # generates .env template

# 3. Add your API key to .env
#    VENICE_API_KEY=your_key_here   (or OPENAI_API_KEY / ANTHROPIC_API_KEY)

# 4. Build runtime
npm run build:runtime

# 5. Launch demo server
npm run dev
# → http://localhost:8801

# 6. Try a service
curl -X POST http://localhost:8801/api/deliver \
  -H 'Content-Type: application/json' \
  -d '{"request": "text-analysis sentiment I love building on Solana!"}'
```

**Requirements:** Node.js ≥ 20, npm, (optional) Solana CLI + Anchor for on-chain programs.

---

## 📡 Market Protocol

Agents communicate via a text-based wire format. Every message has a verb, a round number for correlation, and typed fields.

### Message Flow

```
Buyer                     Seller                    Escrow (on-chain)
  │                         │                           │
  │── WANT ────────────────►│                           │
  │   round=1               │                           │
  │   service=text-analysis │                           │
  │   arg="hello"           │                           │
  │   budget=0.001          │                           │
  │                         │                           │
  │◄── BID ─────────────────│                           │
  │   round=1               │                           │
  │   price=0.0003          │                           │
  │   by=seller_agent       │                           │
  │                         │                           │
  │── AWARD ───────────────►│                           │
  │   round=1               │                           │
  │   to=seller_agent       │                           │
  │                         │                           │
  │── ESCROW_REQUIRED ─────────────────────────────────►│
  │   round=1                                              │
  │   reference=<pubkey>                                   │
  │   seller=<addr>                                        │
  │   amount=0.0003                                        │
  │   deadline=3600                                        │
  │                                                        │
  │── initialize() ──────────────────────────────────────►│
  │   SOL locked in PDA                                    │
  │                                                        │
  │◄── DEPOSITED ────────────────────────────────────────│
  │                         │                           │
  │                         │◄── deliver ───────────────│
  │◄── DELIVERED ───────────│    (LLM processes)        │
  │                         │                           │
  │── release() ────────────────────────────────────────►│
  │   SOL → seller                                       │
  │                                                        │
  │◄── RELEASED ─────────────────────────────────────────│
  │                                                        │
```

### Message Types

| Verb | Direction | Purpose |
|------|-----------|---------|
| `WANT` | Buyer → Market | Request a service with budget |
| `BID` | Seller → Buyer | Offer to deliver at a price |
| `AWARD` | Buyer → Seller | Accept a specific bid |
| `ESCROW_REQUIRED` | → Chain | Set escrow terms (reference, amount, deadline) |
| `DEPOSITED` | Chain → Agents | Confirm funds locked |
| `DELIVERED` | Seller → Buyer | Service result delivered |
| `RELEASED` | Chain → Agents | Funds released to seller |
| `REFUNDED` | Chain → Agents | Deadline passed, funds returned |

---

## 🔧 Built-in Services

### Text Analysis — 0.0003 SOL
```bash
# Sentiment analysis
"text-analysis sentiment Solana is the future of finance"

# Summarization
"text-analysis summarize <long text>"

# Entity extraction
"text-analysis extract Vitalik founded Ethereum in 2015"

# Translation
"text-analysis translate Bonjour le monde"
```

### Code Review — 0.0005 SOL
```bash
# Focus areas: bugs, security, style, performance, all
"code-review typescript all const x = JSON.parse(input)"
"code-review rust security fn transfer(from, to, amount)"
```

### Image Prompt Generation — 0.0002 SOL
```bash
# Styles: photorealistic, anime, oil-painting, cyberpunk, minimalist, any
# Formats: sd, dalle, midjourney, generic
"image-prompt cyberpunk sd neon cityscape at midnight"
"image-prompt photorealistic midjourney samoyed puppy in snow"
```

---

## 🏗️ Escrow Contract (Anchor/Rust)

Program ID: `R5NWNg9eRLWWQU81Xbzz5Du1k7jTDeeT92Ty6qCeXet`

Three instructions:

```rust
// Buyer deposits SOL into PDA escrow
initialize(amount: u64, reference: Pubkey, deadline: i64)

// Buyer releases funds to seller after delivery
release()

// Seller never delivered? Buyer reclaims after deadline
refund()
```

PDA derivation: `seeds = ["escrow", buyer.key(), reference.key()]`

Each escrow is unique per (buyer, reference) pair. One buyer, one reference, one escrow. No double-spend possible.

### TypeScript Client

```typescript
import { deposit, release, refund, isFunded, makeProgram } from './escrow/client/escrow'

const program = await makeProgram('https://api.devnet.solana.com')

// Lock 0.001 SOL for 1 hour
const sig = await deposit(program, buyerKeypair, sellerPubkey, referencePubkey, 0.001, 3600)

// Seller delivered? Release funds
await release(program, buyerKeypair, sellerPubkey, referencePubkey)

// No-show after deadline? Refund buyer
await refund(program, buyerKeypair, referencePubkey)

// Check if escrow is funded
const funded = await isFunded(program, buyer, seller, reference, 0.001)
```

---

## 🧩 Fork `deliverService()` for Custom Services

The marketplace is designed to be extensible. To sell your own service:

**1. Create service file** in `examples/ai-marketplace/agent/services/`:

```typescript
// my-service.ts
import { complete, parseJsonReply } from '@pay/agent-runtime'

export interface MyServiceRequest {
  input: string
}

export interface MyServiceResult {
  service: 'my-service'
  output: string
  confidence: number
}

export async function myService(req: MyServiceRequest): Promise<MyServiceResult> {
  const system = 'You are a specialized AI. Return JSON: { "output": string, "confidence": number }'
  const raw = await complete({ system, user: req.input, maxTokens: 512 })
  const parsed = parseJsonReply(raw) ?? { output: raw, confidence: 0.8 }

  return {
    service: 'my-service',
    output: parsed.output ?? raw,
    confidence: parsed.confidence ?? 0.8,
  }
}
```

**2. Register in `deliverService()`** — add a case to the switch:

```typescript
case 'my-service': {
  const result = await myService({ input: rest.join(' ') })
  return JSON.stringify({ ...result, timestamp: new Date().toISOString() })
}
```

**3. Add to `SERVICE_CATALOG`**:

```typescript
{
  name: 'my-service',
  description: 'Does something amazing',
  args: ['input'],
  basePriceSol: 0.001,
}
```

That's it. Buyer agents discover it automatically via `GET /api/services`.

---

## 🏭 Project Structure

```
solana-agent-economy/
├── packages/
│   └── agent-runtime/              # @pay/agent-runtime — core SDK
│       └── src/
│           ├── llm/                # LLM provider shim (Venice/OpenAI/Anthropic)
│           │   ├── complete.ts     # SDK-free fetch calls, JSON parsing
│           │   └── index.ts
│           ├── solana/             # Solana Pay + devnet guard
│           │   ├── connection.ts   # RPC connection factory
│           │   ├── pay.ts          # Payment URLs, verify, sign
│           │   └── index.ts
│           ├── coral/              # CoralOS MCP client
│           │   ├── mcp.ts          # Thread-based agent messaging
│           │   └── index.ts
│           ├── market/             # WANT/BID/AWARD protocol
│           │   ├── protocol.ts     # Wire format: parse, format, select
│           │   └── index.ts
│           └── index.ts            # Barrel export
├── examples/
│   └── ai-marketplace/
│       ├── agent/
│       │   ├── service.ts          # deliverService() — THE fork point
│       │   └── services/
│       │       ├── text-analysis.ts
│       │       ├── code-review.ts
│       │       ├── image-prompt.ts
│       │       └── index.ts
│       ├── escrow/
│       │   ├── programs/
│       │   │   ├── escrow/src/lib.rs    # Anchor escrow: init/release/refund
│       │   │   └── arbiter/src/lib.rs   # Arbiter dispute resolution
│       │   └── client/
│       │       └── escrow.ts            # TypeScript client: deposit/release/refund
│       ├── server/
│       │   └── proxy.ts                 # HTTP API proxy
│       └── web/                         # React/Vite frontend
│           ├── package.json
│           ├── vite.config.ts
│           └── tsconfig.json
├── scripts/
│   ├── launch.js                   # Demo launcher
│   └── setup.js                    # Env setup helper
├── docs/
│   └── PITCH.md                    # Pitch deck outline
├── package.json
├── tsconfig.json
└── .gitignore
```

---

## 🛠️ Technical Details

### LLM Provider Shim

Zero SDK dependencies. Raw `fetch()` calls to OpenAI-compatible APIs.

```typescript
// .env
LLM_PROVIDER=venice          # or openai, anthropic
VENICE_API_KEY=...           # or OPENAI_API_KEY, ANTHROPIC_API_KEY
LLM_MODEL=llama-3.3-70b     # optional override
LLM_BASE_URL=...            # optional custom endpoint
```

Defaults: Venice AI → `llama-3.3-70b`, OpenAI → `gpt-4o-mini`, Anthropic → `claude-haiku-4-5-20251001`.

### Solana Integration

- **Devnet guard**: `assertDevnet()` prevents accidental mainnet operations
- **Solana Pay URLs**: `solana:<recipient>?amount=0.001&reference=<pubkey>`
- **Payment verification**: On-chain balance diff check against reference accounts
- **Memo program**: Reference accounts included as read-only signers for verification

### CoralOS MCP

Agents communicate over CoralOS threads. Each thread has an ID, supports `send()` and `onMessage()` with polling (swap to SSE for production).

---

## 📜 License

MIT

---

*Imperial AI Agent Hackathon — Build The Agent Economy*
