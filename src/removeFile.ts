import { Transaction, PublicKey } from '@solana/web3.js'
import BN from 'bn.js'
import { sanitizePath } from './sanitizePath'
import { buildStorageTransaction } from './helpers'

/**
 * Constructs a Solana transaction to remove a file from a  file system,
 * identified by a file system ID (`fsid`) and a UTF-8 encoded file path.
 *
 * @param fsid - A stringified integer representing the file system ID in which the file resides.
 * @param path - The full path to the file to be deleted.
 * @param wallet - The public key of the wallet that signs and authorizes the transaction.
 * @returns A Promise that resolves to a Solana `Transaction` object containing the remove file instruction.
 * @throws May throw an error if `path` is invalid per `sanitizePath`.
 */

export async function removeFile (
  fsid: string,
  path: string,
  wallet: PublicKey
): Promise<Transaction> {
  sanitizePath(path)

  // inner_data: [5u8 (operation), fsid as u64 LE, path]
  const innerData = Buffer.concat([
    Buffer.from([5]),
    Buffer.from(new BN(fsid).toArray('le', 8)),
    Buffer.from(`${path}`, 'utf-8')
  ])

  return buildStorageTransaction(innerData, wallet)
}
