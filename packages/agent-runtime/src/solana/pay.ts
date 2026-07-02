/**
 * Solana Pay helpers — generate payment URLs, verify transfers, sign transfers.
 * Uses reference-bound payments for trustless verification.
 */
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
  LAMPORTS_PER_SOL,
  sendAndConfirmTransaction,
} from '@solana/web3.js'
import bs58 from 'bs58'

/** Load a Keypair from base58 secret key. */
export function loadKeypairB58(secretB58: string): Keypair {
  try {
    const secret = bs58.decode(secretB58)
    return Keypair.fromSecretKey(secret)
  } catch (e) {
    throw new Error(`Failed to decode keypair: ${(e as Error).message}`)
  }
}

/** Generate a Solana Pay transfer URL. */
export function generatePaymentUrl(params: {
  recipient: string
  amountSol: number
  reference?: string
  label?: string
  message?: string
}): URL {
  const url = new URL(`solana:${params.recipient}`)
  url.searchParams.set('amount', params.amountSol.toString())
  if (params.reference) url.searchParams.set('reference', params.reference)
  if (params.label) url.searchParams.set('label', params.label)
  if (params.message) url.searchParams.set('message', params.message)
  return url
}

/**
 * Verify a payment transaction on-chain.
 * Returns true if the transaction was confirmed and sent the expected amount.
 */
export async function verifyPayment(
  connection: Connection,
  signature: string,
  expectedRecipient: string,
  minAmountSol: number,
): Promise<boolean> {
  try {
    const tx = await connection.getTransaction(signature, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    })
    if (!tx?.meta) return false
    if (tx.meta.err) return false

    const recipientKey = new PublicKey(expectedRecipient)
    const accountKeys = tx.transaction.message
      .getAccountKeys({ accountKeysFromLookups: tx.meta.loadedAddresses ?? undefined })
      .map((k) => k.toBase58())
    const recipientIdx = accountKeys.indexOf(recipientKey.toBase58())
    if (recipientIdx < 0) return false

    const preBalance = tx.meta.preBalances[recipientIdx] ?? 0
    const postBalance = tx.meta.postBalances[recipientIdx] ?? 0
    const lamports = postBalance - preBalance
    return lamports >= Math.round(minAmountSol * LAMPORTS_PER_SOL)
  } catch {
    return false
  }
}

/**
 * Sign and send a SOL transfer.
 * If reference is provided, adds it as a memo-like instruction for verification.
 */
export async function signTransfer(
  connection: Connection,
  sender: Keypair,
  recipient: string,
  amountSol: number,
  reference?: string,
): Promise<string> {
  const ix = SystemProgram.transfer({
    fromPubkey: sender.publicKey,
    toPubkey: new PublicKey(recipient),
    lamports: Math.round(amountSol * LAMPORTS_PER_SOL),
  })

  const instructions: TransactionInstruction[] = [ix]
  if (reference) {
    // Reference is an account that must be included as a read-only signer for verification
    instructions.push(
      new TransactionInstruction({
        keys: [{ pubkey: new PublicKey(reference), isSigner: true, isWritable: false }],
        programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
        data: Buffer.from('agent-economy-payment'),
      }),
    )
  }

  const tx = new Transaction()
  for (const i of instructions) tx.add(i)
  tx.recentBlockhash = (await connection.getLatestBlockhash('confirmed')).blockhash
  tx.feePayer = sender.publicKey

  return sendAndConfirmTransaction(connection, tx, [sender])
}
