import { Transaction, PublicKey } from '@solana/web3.js'
import BN from 'bn.js'
import { sanitizePath } from './sanitizePath'
import { buildStorageTransaction } from './helpers'

/**
 * Constructs a Solana transaction to copy a file or directory from one  path to another.
 *
 * @param fsid - The unique numeric identifier representing the target file system.
 * @param srcPath - The source path to copy from (e.g., `/documents/report.txt`).
 * @param destPath - The destination path to copy to (e.g., `/archive/report.txt`).
 * @param wallet - The wallet public key used to sign and authorize the transaction.
 * @returns A Promise that resolves to a Solana `Transaction` object containing the copyPath instruction.
 * @throws Will throw an error if `srcPath` or `destPath` contains invalid characters.
 *
 */

export async function copyPath (
  fsid: string,
  srcPath: string,
  destPath: string,
  wallet: PublicKey
): Promise<Transaction> {
  sanitizePath(srcPath)

  sanitizePath(destPath)

  const rest = Buffer.from(`${srcPath}\0${destPath}`, 'utf-8')

  // inner_data: [9u8 (operation), fsid as u64 LE, paths]
  const innerData = Buffer.concat([
    Buffer.from([9]),
    Buffer.from(new BN(fsid).toArray('le', 8)),
    rest
  ])

  return buildStorageTransaction(innerData, wallet)
}
