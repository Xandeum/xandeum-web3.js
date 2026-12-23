import { Transaction, PublicKey } from '@solana/web3.js'
import BN from 'bn.js'
import { sanitizePath } from './sanitizePath'
import { buildStorageTransaction } from './helpers'

/**
 * Constructs a Solana transaction to create a new directory within a  file system.
 *
 * @param fsid - A numeric filesystem identifier used to scope the directory creation.
 * @param path - The parent path where the directory should be created (e.g., `/documents`).
 * @param name - The name of the new directory (e.g., `reports`).
 * @param wallet - The signer's public key that authorizes the transaction.
 * @returns A Promise that resolves to a Solana `Transaction` object containing the createDirectory instruction.
 * @throws Will throw an error if `path` or `name` contains invalid characters.@throws Will throw if the combined path is invalid (non-alphanumeric or unsupported characters).
 */

export async function createDirectory (
  fsid: string,
  path: string,
  name: string,
  wallet: PublicKey
): Promise<Transaction> {
  const combinedPath = path.endsWith('/') ? `${path}${name}` : `${path}/${name}`
  sanitizePath(combinedPath)
  const rest = Buffer.from(`${path}\0${name}`, 'utf-8')

  // inner_data: [6u8 (operation), fsid as u64 LE, paths]
  const innerData = Buffer.concat([
    Buffer.from([6]),
    Buffer.from(new BN(fsid).toArray('le', 8)),
    rest
  ])

  return buildStorageTransaction(innerData, wallet)
}
