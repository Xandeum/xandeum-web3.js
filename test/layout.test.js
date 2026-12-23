'use strict'

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { PublicKey } = require('@solana/web3.js')
const {
  TOKEN_PROGRAM_ID,
  NATIVE_MINT,
  getAssociatedTokenAddressSync,
} = require('@solana/spl-token')

const sdk = require('../dist/index.js')

const WALLET = new PublicKey('6L5HDnDkx3hQJUhpzYeQ78jmbcrEy9PR2EzwdGWArhGD')
const XSHL = 'xSHLJPXU8QW3A9kGiRoL94bksJ7ZZPY4dUwJPAT8CVK'

function instructionOf (tx) {
  assert.equal(tx.instructions.length, 1)
  return tx.instructions[0]
}

function assertStorageAccounts (ix, wallet, dataAccount) {
  assert.equal(ix.programId.toBase58(), XSHL)
  assert.equal(ix.keys.length, 6)
  assert.equal(ix.keys[0].pubkey.toBase58(), wallet.toBase58())
  assert.equal(ix.keys[0].isSigner, true)
  assert.equal(ix.keys[0].isWritable, true)

  const yuga = sdk.getCurrentYuga()
  const feePda = sdk.getFeeDistributorPda(yuga).pda
  assert.equal(ix.keys[1].pubkey.toBase58(), feePda.toBase58())
  assert.equal(ix.keys[1].isSigner, false)
  assert.equal(ix.keys[1].isWritable, true)

  assert.equal(ix.keys[2].pubkey.toBase58(), dataAccount.toBase58())
  assert.equal(ix.keys[2].isSigner, false)
  assert.equal(ix.keys[2].isWritable, false)

  const payerAta = getAssociatedTokenAddressSync(NATIVE_MINT, wallet)
  const feeAta = getAssociatedTokenAddressSync(NATIVE_MINT, feePda, true)
  assert.equal(ix.keys[3].pubkey.toBase58(), payerAta.toBase58())
  assert.equal(ix.keys[3].isWritable, true)
  assert.equal(ix.keys[4].pubkey.toBase58(), feeAta.toBase58())
  assert.equal(ix.keys[4].isWritable, true)
  assert.equal(ix.keys[5].pubkey.toBase58(), TOKEN_PROGRAM_ID.toBase58())
}

function assertStorageData (ix, inner) {
  assert.equal(ix.data.length, 129)
  assert.equal(ix.data[0], 0)
  assert.deepEqual(Buffer.from(ix.data.subarray(1, 1 + inner.length)), inner)
  assert.ok(ix.data.subarray(1 + inner.length).every((b) => b === 0))
}

describe('devnet yuga clock and PDAs', () => {
  it('uses the current-devnet yuga start and duration', () => {
    assert.equal(sdk.YUGA_START_TIMESTAMP, 1773502200)
    assert.equal(sdk.YUGA_DURATION_SECONDS, 245760)
    assert.equal(sdk.getYugaFromTimestamp(1773502200), 0)
    assert.equal(sdk.getYugaFromTimestamp(1773502200 + 245760), 1)
    assert.equal(sdk.getYugaFromTimestamp(1773502200 - 1), 0)
  })

  it('matches the spec fee-distributor PDA for yuga 97', () => {
    const { pda } = sdk.getFeeDistributorPda(97)
    assert.equal(pda.toBase58(), 'ETLywLhDB8uGBXRmBxPLHdWnizhz4LCUnWMqzHPbd1TN')
  })

  it('derives data PDAs from data_seed and wallet', () => {
    const { pda } = sdk.getDataAccountPda(0, WALLET)
    const [expected] = PublicKey.findProgramAddressSync(
      [Buffer.from('data_0'), WALLET.toBuffer()],
      sdk.DATA_PDA_PROGRAM_ID
    )
    assert.equal(pda.toBase58(), expected.toBase58())
    assert.equal(sdk.DATA_PDA_PROGRAM_ID.toBase58(), '3WLN8ubvECA3Msy7VRtdGno3PS68WXDVSSfX7L6umNei')
    assert.equal(sdk.CHUNK_SIZE, 700)
  })
})

describe('StorageTx encoding', () => {
  it('wraps peek in a 129-byte StorageTx with the payer as the data account', async () => {
    const tx = await sdk.peek('151', '/manifest.json', 0, 3773, WALLET)
    const ix = instructionOf(tx)
    const inner = Buffer.concat([
      Buffer.from([3]),
      (() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(151n); return b })(),
      (() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(0n); return b })(),
      (() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(3773n); return b })(),
      Buffer.from('/manifest.json'),
    ])
    assertStorageData(ix, inner)
    assertStorageAccounts(ix, WALLET, WALLET)
  })

  it('wraps poke with the staged data PDA as the third account', async () => {
    const { pda } = sdk.getDataAccountPda(0, WALLET)
    const tx = await sdk.poke('151', '/manifest.json', 0, WALLET, pda)
    const ix = instructionOf(tx)
    const path = Buffer.from('/manifest.json')
    const inner = Buffer.concat([
      Buffer.from([4]),
      (() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(151n); return b })(),
      (() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(0n); return b })(),
      (() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(path.length)); return b })(),
      path,
    ])
    assertStorageData(ix, inner)
    assertStorageAccounts(ix, WALLET, pda)
  })

  it('encodes createFile, createDirectory, and bigbang as StorageTx', async () => {
    const createFileIx = instructionOf(await sdk.createFile('151', '/', 'hello.txt', WALLET))
    assertStorageData(createFileIx, Buffer.concat([
      Buffer.from([2]),
      (() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(151n); return b })(),
      Buffer.from('/\0hello.txt'),
    ]))
    assertStorageAccounts(createFileIx, WALLET, WALLET)

    const mkdirIx = instructionOf(await sdk.createDirectory('151', '/', 'docs', WALLET))
    assert.equal(mkdirIx.data[1], 6)
    assert.equal(mkdirIx.data.length, 129)
    assertStorageAccounts(mkdirIx, WALLET, WALLET)

    const bigbangIx = instructionOf(await sdk.bigbang(3, WALLET))
    const inner = Buffer.alloc(9)
    inner[0] = 0
    inner.writeBigUInt64LE(3n, 1)
    assertStorageData(bigbangIx, inner)
    assertStorageAccounts(bigbangIx, WALLET, WALLET)
  })

  it('rejects inner payloads longer than 128 bytes', () => {
    assert.throws(
      () => sdk.buildInstructionData(Buffer.alloc(129, 1)),
      /128/
    )
  })
})

describe('upload helpers', () => {
  it('builds a 709-byte data-PDA chunk instruction', async () => {
    const chunk = Buffer.from('hello xandeum')
    const tx = await sdk.writeDataChunk(0, chunk, WALLET)
    const ix = instructionOf(tx)
    const { pda } = sdk.getDataAccountPda(0, WALLET)

    assert.equal(ix.programId.toBase58(), sdk.DATA_PDA_PROGRAM_ID.toBase58())
    assert.equal(ix.data.length, 709)
    assert.equal(ix.data[0], 1)
    assert.equal(ix.data.readBigUInt64LE(1), 0n)
    assert.deepEqual(Buffer.from(ix.data.subarray(9, 9 + chunk.length)), chunk)
    assert.ok(ix.data.subarray(9 + chunk.length).every((b) => b === 0))
    assert.equal(ix.keys.length, 4)
    assert.equal(ix.keys[0].pubkey.toBase58(), WALLET.toBase58())
    assert.equal(ix.keys[1].pubkey.toBase58(), pda.toBase58())
    assert.equal(ix.keys[1].isWritable, true)
  })

  it('builds InitializeFeeDistributorPda for the current yuga', async () => {
    const tx = await sdk.initializeFeeDistributor(WALLET)
    const ix = instructionOf(tx)
    const yuga = sdk.getCurrentYuga()
    const { pda } = sdk.getFeeDistributorPda(yuga)
    assert.equal(ix.programId.toBase58(), XSHL)
    assert.equal(ix.data.length, 9)
    assert.equal(ix.data[0], 1)
    assert.equal(ix.data.readBigUInt64LE(1), BigInt(yuga))
    assert.equal(ix.keys[1].pubkey.toBase58(), pda.toBase58())
  })
})
