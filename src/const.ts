import { PublicKey } from '@solana/web3.js'
import {
  TOKEN_PROGRAM_ID as TOKEN_PROGRAM_ID_SOLANA,
  ASSOCIATED_TOKEN_PROGRAM_ID,
} from '@solana/spl-token'

export const TOKEN_PROGRAM_ID = TOKEN_PROGRAM_ID_SOLANA
export const programId = 'xSHLJPXU8QW3A9kGiRoL94bksJ7ZZPY4dUwJPAT8CVK'

export const ATA_PROGRAM_ID = ASSOCIATED_TOKEN_PROGRAM_ID
export const TOKEN_MINT_ADDRESS = new PublicKey('So11111111111111111111111111111111111111112')

/** Data-PDA upload program used to stage poke chunks on current Xandeum devnet. */
export const DATA_PDA_PROGRAM_ID = new PublicKey('3WLN8ubvECA3Msy7VRtdGno3PS68WXDVSSfX7L6umNei')

export const SYSTEM_PROGRAM_ID = new PublicKey('11111111111111111111111111111111')
export const RENT_SYSVAR_ID = new PublicKey('SysvarRent111111111111111111111111111111111')

/** Public JSON-RPC endpoint for the currently deployed Xandeum devnet. */
export const DEVNET_RPC_URL = 'https://api.devnet.xandeum.com'

/** On-chain poke chunk size. Larger chunks fail to deserialize or exceed the transaction size limit. */
export const CHUNK_SIZE = 700

/** Inner storage payload size expected by `XandShieldInstruction::StorageTx { data: [u8; 128] }`. */
export const STORAGE_TX_INNER_SIZE = 128

/** StorageTx instruction length: 1-byte variant plus the 128-byte inner payload. */
export const STORAGE_TX_DATA_SIZE = 129
