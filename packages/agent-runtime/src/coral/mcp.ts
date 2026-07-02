/**
 * Minimal CoralOS MCP client — messages over a shared thread.
 */
export interface MCPMessage {
  role: 'user' | 'assistant'
  content: string
}

/** A CoralOS thread handle. */
export interface MCPThread {
  id: string
  send(message: string): Promise<void>
  onMessage(handler: (msg: MCPMessage) => void): void
  close(): void
}

/**
 * Create an MCP thread via CoralOS API.
 * Returns a minimal client that can send/receive over the thread.
 */
export async function createThread(
  baseUrl: string,
  sessionId: string,
  agentName: string,
): Promise<MCPThread> {
  const res = await fetch(`${baseUrl}/api/v1/threads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, agentName }),
  })
  if (!res.ok) throw new Error(`Failed to create thread: ${res.status}`)
  const { threadId } = await res.json() as { threadId: string }

  const thread: MCPThread = {
    id: threadId,
    async send(message: string): Promise<void> {
      const r = await fetch(`${baseUrl}/api/v1/threads/${threadId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'user', content: message }),
      })
      if (!r.ok) throw new Error(`Failed to send message: ${r.status}`)
    },
    onMessage(handler: (msg: MCPMessage) => void): void {
      // Poll for messages (swap to SSE in production)
      const poll = setInterval(async () => {
        try {
          const r = await fetch(`${baseUrl}/api/v1/threads/${threadId}/messages`)
          if (!r.ok) return
          const msgs = await r.json() as MCPMessage[]
          for (const msg of msgs) {
            if (msg.role === 'assistant') handler(msg)
          }
        } catch { /* ignore */ }
      }, 1000)
      thread.close = () => clearInterval(poll)
    },
    close() { /* default noop, overwritten by onMessage */ },
  }

  return thread
}
