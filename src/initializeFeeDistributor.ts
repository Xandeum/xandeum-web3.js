import { Transaction, PublicKey } from '@solana/web3.js'
import { buildInitializeFeeDistributorInstruction, getCurrentYuga } from './helpers'

/**
 * Constructs a transaction that creates the fee distributor PDA for a yuga.
 *
 * Storage transactions fail if the current yuga's fee distributor does not exist.
 * Anyone can send this instruction.
 *
 * @param wallet - Fee payer and signer.
 * @param yuga - Yuga to initialize. Defaults to the current yuga.
 */
export async function initializeFeeDistributor (
  wallet: PublicKey,
  yuga: number = getCurrentYuga()
): Promise<Transaction> {
  return new Transaction().add(buildInitializeFeeDistributorInstruction(wallet, yuga))
}
