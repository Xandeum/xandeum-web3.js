import {
  PublicKey,
  Transaction,
  TransactionInstruction,
  AccountMeta,
} from '@solana/web3.js'
import {
  programId,
  TOKEN_PROGRAM_ID,
  ATA_PROGRAM_ID,
  TOKEN_MINT_ADDRESS,
  DATA_PDA_PROGRAM_ID,
  SYSTEM_PROGRAM_ID,
  RENT_SYSVAR_ID,
  CHUNK_SIZE,
  STORAGE_TX_INNER_SIZE,
  STORAGE_TX_DATA_SIZE,
} from './const'
import BN from 'bn.js'

/**
 * Seed used for deriving the fee distributor PDA
 */
export const FEE_DISTRIBUTOR_SEED = 'fee_distributor'

/**
 * Duration of one pulse in seconds
 */
export const PULSE_DURATION_SECONDS = 15

/**
 * Number of pulses in one yuga
 */
export const PULSES_PER_YUGA = 16384

/**
 * Duration of one yuga in seconds (16384 * 15 = 245,760 seconds ≈ 2.84 days)
 */
export const YUGA_DURATION_SECONDS = PULSES_PER_YUGA * PULSE_DURATION_SECONDS

/**
 * Unix timestamp (in seconds) when the first yuga started
 */
export const YUGA_START_TIMESTAMP = 1773502200

/**
 * Calculates the yuga number from a given unix timestamp.
 *
 * @param unixTimestamp - Unix timestamp in seconds
 * @returns The yuga number for the given timestamp
 */
export function getYugaFromTimestamp (unixTimestamp: number): number {
  if (unixTimestamp < YUGA_START_TIMESTAMP) {
    return 0
  }
  return Math.floor((unixTimestamp - YUGA_START_TIMESTAMP) / YUGA_DURATION_SECONDS)
}

/**
 * Gets the current yuga value.
 * Yuga represents an epoch or era in the Xandeum system.
 * Each yuga lasts 245,760 seconds (approximately 2.84 days).
 *
 * @returns The current yuga number
 */
export function getCurrentYuga (): number {
  const currentTime = Math.floor(Date.now() / 1000)
  return getYugaFromTimestamp(currentTime)
}

/**
 * Derives the Associated Token Address (ATA) for a given wallet using custom program IDs.
 *
 * @param walletAddress - The public key of the wallet
 * @returns An object containing the ATA public key and bump seed
 */
export function getAssociatedTokenAddressWithProgramIds (walletAddress: PublicKey): { ata: PublicKey; bump: number } {
  const [ata, bump] = PublicKey.findProgramAddressSync(
    [
      walletAddress.toBuffer(),
      TOKEN_PROGRAM_ID.toBuffer(),
      TOKEN_MINT_ADDRESS.toBuffer(),
    ],
    ATA_PROGRAM_ID
  )
  return { ata, bump }
}

/**
 * Converts a u64 value to little-endian bytes.
 *
 * @param value - The value to convert (number)
 * @returns A Buffer containing the 8-byte little-endian representation
 */
export function u64ToLeBytes (value: number): Buffer {
  const bn = new BN(value)
  if (bn.isNeg() || bn.byteLength() > 8) {
    throw new Error(`u64 out of range: ${value}`)
  }
  return Buffer.from(bn.toArray('le', 8))
}

/**
 * Builds the StorageTx instruction data for current Xandeum devnet.
 *
 * The xSHL program expects borsh `XandShieldInstruction::StorageTx { data: [u8; 128] }`:
 * a 129-byte buffer whose first byte is variant 0 and whose remaining 128 bytes are
 * the inner storage payload, zero-padded.
 *
 * @param innerData - The inner storage payload to embed in the instruction
 * @returns A 129-byte Buffer containing the instruction data
 */
export function buildInstructionData (innerData: Buffer): Buffer {
  if (innerData.length > STORAGE_TX_INNER_SIZE) {
    throw new Error(
      `Storage instruction payload is ${innerData.length} bytes; current devnet allows ${STORAGE_TX_INNER_SIZE}`
    )
  }
  const instructionData = Buffer.alloc(STORAGE_TX_DATA_SIZE, 0)
  instructionData[0] = 0
  innerData.copy(instructionData, 1)
  return instructionData
}

/**
 * Derives the Program Derived Address (PDA) for the fee distributor of a given yuga.
 *
 * @param yuga - Yuga number. Defaults to the current yuga.
 */
export function getFeeDistributorPda (yuga: number = getCurrentYuga()): { pda: PublicKey; bump: number } {
  const yugaBuffer = Buffer.from(new BN(yuga).toArray('le', 8))

  const [pda, bump] = PublicKey.findProgramAddressSync(
    [
      Buffer.from(FEE_DISTRIBUTOR_SEED, 'utf-8'),
      yugaBuffer
    ],
    new PublicKey(programId)
  )

  return { pda, bump }
}

/**
 * Accounts required by every StorageTx on current devnet, in order:
 * wallet, fee distributor PDA, data account, payer wSOL ATA, fee-distributor wSOL ATA, token program.
 *
 * For poke, `dataAccount` is the data PDA that holds the chunk. For every other storage
 * operation it is the payer wallet.
 */
export function buildStorageAccounts (wallet: PublicKey, dataAccount: PublicKey = wallet): AccountMeta[] {
  const feeDistributorPda = getFeeDistributorPda()
  const payerAta = getAssociatedTokenAddressWithProgramIds(wallet)
  const feeAta = getAssociatedTokenAddressWithProgramIds(feeDistributorPda.pda)

  return [
    { pubkey: wallet, isSigner: true, isWritable: true },
    { pubkey: feeDistributorPda.pda, isSigner: false, isWritable: true },
    { pubkey: dataAccount, isSigner: false, isWritable: false },
    { pubkey: payerAta.ata, isSigner: false, isWritable: true },
    { pubkey: feeAta.ata, isSigner: false, isWritable: true },
    { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
  ]
}

/**
 * Builds a StorageTx instruction for the current xSHL program.
 */
export function buildStorageInstruction (
  innerData: Buffer,
  wallet: PublicKey,
  dataAccount: PublicKey = wallet
): TransactionInstruction {
  return new TransactionInstruction({
    keys: buildStorageAccounts(wallet, dataAccount),
    programId: new PublicKey(programId),
    data: buildInstructionData(innerData),
  })
}

/**
 * Wraps a StorageTx instruction in a Solana transaction.
 */
export function buildStorageTransaction (
  innerData: Buffer,
  wallet: PublicKey,
  dataAccount: PublicKey = wallet
): Transaction {
  return new Transaction().add(buildStorageInstruction(innerData, wallet, dataAccount))
}

/**
 * Derives the data PDA used to stage one poke chunk.
 *
 * Seeds: `["data_" + seedNo, wallet]`.
 */
export function getDataAccountPda (seedNo: number, wallet: PublicKey): { pda: PublicKey; bump: number } {
  const [pda, bump] = PublicKey.findProgramAddressSync(
    [
      Buffer.from(`data_${seedNo}`, 'utf-8'),
      wallet.toBuffer(),
    ],
    DATA_PDA_PROGRAM_ID
  )
  return { pda, bump }
}

/**
 * Builds the data-PDA chunk instruction: `[0x01] + u64 LE seedNo + 700 zero-padded bytes`.
 */
export function buildDataChunkInstruction (
  seedNo: number,
  chunk: Buffer,
  wallet: PublicKey
): TransactionInstruction {
  if (chunk.length > CHUNK_SIZE) {
    throw new Error(`Chunk is ${chunk.length} bytes; max is ${CHUNK_SIZE}`)
  }
  const data = Buffer.alloc(1 + 8 + CHUNK_SIZE, 0)
  data[0] = 1
  data.writeBigUInt64LE(BigInt(seedNo), 1)
  chunk.copy(data, 9)

  const { pda } = getDataAccountPda(seedNo, wallet)
  return new TransactionInstruction({
    programId: DATA_PDA_PROGRAM_ID,
    data,
    keys: [
      { pubkey: wallet, isSigner: true, isWritable: true },
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: SYSTEM_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: RENT_SYSVAR_ID, isSigner: false, isWritable: false },
    ],
  })
}

/**
 * Builds `InitializeFeeDistributorPda` (variant 1 + u64 yuga).
 * Anyone can create the fee distributor PDA for a new yuga.
 */
export function buildInitializeFeeDistributorInstruction (
  payer: PublicKey,
  yuga: number = getCurrentYuga()
): TransactionInstruction {
  const data = Buffer.alloc(9)
  data[0] = 1
  data.writeBigUInt64LE(BigInt(yuga), 1)

  const { pda } = getFeeDistributorPda(yuga)
  const feeAta = getAssociatedTokenAddressWithProgramIds(pda)

  return new TransactionInstruction({
    programId: new PublicKey(programId),
    data,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: pda, isSigner: false, isWritable: true },
      { pubkey: feeAta.ata, isSigner: false, isWritable: true },
      { pubkey: TOKEN_MINT_ADDRESS, isSigner: false, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: ATA_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SYSTEM_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: RENT_SYSVAR_ID, isSigner: false, isWritable: false },
    ],
  })
}
