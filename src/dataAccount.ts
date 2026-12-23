import { Transaction, PublicKey } from '@solana/web3.js'
import { buildDataChunkInstruction, getDataAccountPda } from './helpers'

/**
 * Constructs a transaction that writes one poke chunk into a reusable data PDA.
 *
 * Current devnet accepts at most 700 bytes per chunk. After this transaction confirms,
 * call `poke` with the same data PDA.
 *
 * @param seedNo - Seed used to derive the data PDA (`data_${seedNo}`).
 * @param chunk - Bytes to stage. Must be 700 bytes or fewer.
 * @param wallet - Wallet that signs and owns the data PDA.
 */
export async function writeDataChunk (
  seedNo: number,
  chunk: Buffer,
  wallet: PublicKey
): Promise<Transaction> {
  return new Transaction().add(buildDataChunkInstruction(seedNo, chunk, wallet))
}

export { getDataAccountPda }
