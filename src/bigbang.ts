import { Transaction, PublicKey } from '@solana/web3.js'
import { u64ToLeBytes, buildStorageTransaction } from './helpers'

/**
 * Constructs a Solana transaction that triggers the "bigbang" instruction and creates a new file system.
 *
 * @param replicaCount - The number of replicas for the new file system. Must be 2 or greater. The total number of copies will be replicaCount + 1 (one original plus the replicas).
 * @param wallet - The public key of the wallet that will sign and authorize the transaction.
 * @returns A Promise that resolves to a Solana `Transaction` object containing the bigbang instruction.
 */
export async function bigbang (replicaCount: number, wallet: PublicKey): Promise<Transaction> {
  const innerData = Buffer.concat([Buffer.from([0]), u64ToLeBytes(replicaCount)])
  return buildStorageTransaction(innerData, wallet)
}
