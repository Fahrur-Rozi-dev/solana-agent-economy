/**
 * Escrow TypeScript client — buyer-side operations.
 * Fetches IDL on-chain, no local build needed.
 */
import anchor from '@coral-xyz/anchor'
import type { Program } from '@coral-xyz/anchor'
import {
  Keypair,
  PublicKey,
  LAMPORTS_PER_SOL,
  SystemProgram,
} from '@solana/web3.js'
import { solanaConnection } from '@pay/agent-runtime'

export const PROGRAM_ID = new PublicKey('R5NWNg9eRLWWQU81Xbzz5Du1k7jTDeeT92Ty6qCeXet')

/** Per-order escrow PDA: one per (buyer, reference). */
export function escrowPda(buyer: PublicKey, reference: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('escrow'), buyer.toBuffer(), reference.toBuffer()],
    PROGRAM_ID,
  )[0]
}

/** Create a read-only Program handle. */
export async function makeProgram(rpcUrl: string): Promise<Program> {
  const provider = new anchor.AnchorProvider(
    solanaConnection(rpcUrl),
    new anchor.Wallet(Keypair.generate()),
    { commitment: 'confirmed' },
  )
  const idl = await anchor.Program.fetchIdl(PROGRAM_ID, provider)
  if (!idl) throw new Error('Escrow IDL not found on-chain — is the program deployed?')
  return new anchor.Program(idl, provider)
}

/** Deposit SOL into escrow. Returns the transaction signature. */
export async function deposit(
  program: Program,
  buyerKeypair: Keypair,
  sellerPubkey: PublicKey,
  referencePubkey: PublicKey,
  amountSol: number,
  deadlineSecs: number,
): Promise<string> {
  const pda = escrowPda(buyerKeypair.publicKey, referencePubkey)
  const deadline = Math.floor(Date.now() / 1000) + deadlineSecs

  const sig = await (program.methods as any)
    .initialize(
      Math.round(amountSol * LAMPORTS_PER_SOL),
      referencePubkey,
      new anchor.BN(deadline),
    )
    .accounts({
      escrow: pda,
      buyer: buyerKeypair.publicKey,
      seller: sellerPubkey,
      systemProgram: SystemProgram.programId,
    })
    .signers([buyerKeypair])
    .rpc()

  return sig as string
}

/** Release escrow to seller. */
export async function release(
  program: Program,
  buyerKeypair: Keypair,
  sellerPubkey: PublicKey,
  referencePubkey: PublicKey,
): Promise<string> {
  const pda = escrowPda(buyerKeypair.publicKey, referencePubkey)

  const sig = await (program.methods as any)
    .release()
    .accounts({
      escrow: pda,
      buyer: buyerKeypair.publicKey,
      seller: sellerPubkey,
    })
    .signers([buyerKeypair])
    .rpc()

  return sig as string
}

/** Refund escrow to buyer (after deadline). */
export async function refund(
  program: Program,
  buyerKeypair: Keypair,
  referencePubkey: PublicKey,
): Promise<string> {
  const pda = escrowPda(buyerKeypair.publicKey, referencePubkey)

  const sig = await (program.methods as any)
    .refund()
    .accounts({
      escrow: pda,
      buyer: buyerKeypair.publicKey,
    })
    .signers([buyerKeypair])
    .rpc()

  return sig as string
}

/** Check if escrow is funded for (buyer, reference) naming `seller`. */
export async function isFunded(
  program: Program,
  buyer: PublicKey,
  seller: PublicKey,
  reference: PublicKey,
  minAmountSol = 0,
): Promise<boolean> {
  const pda = escrowPda(buyer, reference)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const acct = await (program.account as any).escrow.fetchNullable(pda)
  if (!acct) return false
  return (
    acct.buyer.equals(buyer) &&
    acct.seller.equals(seller) &&
    acct.amount.toNumber() >= Math.round(minAmountSol * LAMPORTS_PER_SOL)
  )
}
