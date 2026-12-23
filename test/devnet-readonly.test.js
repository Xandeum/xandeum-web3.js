'use strict'

const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const { Connection, PublicKey } = require('@solana/web3.js')
const sdk = require('../dist/index.js')

const RPC = process.env.XANDEUM_RPC_URL || sdk.DEVNET_RPC_URL

describe('public devnet read-only checks', () => {
  it('lists filesystem 151 and reads manifest metadata without a key', async () => {
    const connection = new Connection(RPC, 'confirmed')
    const listed = await sdk.listDirectoryEntry(connection, '/151')
    const entries = listed?.result?.response?.response?.ListDir?.entries
    assert.ok(Array.isArray(entries), 'listDirs should return entries')
    assert.ok(entries.some((entry) => entry.name === 'manifest.json'))

    const metadata = await sdk.getMetadata(connection, '/151/manifest.json')
    const meta = metadata?.result?.response?.response?.Metadata
    assert.equal(meta?.path, '/151/manifest.json')
    assert.ok(meta?.owner)
    assert.ok(meta?.size > 0)
  })

  it('finds the xSHL program and current-yuga fee distributor', async () => {
    const connection = new Connection(RPC, 'confirmed')
    const program = await connection.getAccountInfo(new PublicKey(sdk.programId))
    assert.ok(program?.executable, 'xSHL program should be deployed')

    const dataProgram = await connection.getAccountInfo(sdk.DATA_PDA_PROGRAM_ID)
    assert.ok(dataProgram?.executable, 'data-PDA upload program should be deployed')

    const yuga = sdk.getCurrentYuga()
    const { pda } = sdk.getFeeDistributorPda(yuga)
    const feeDistributor = await connection.getAccountInfo(pda)
    // The PDA may be missing at a yuga boundary; that is reported rather than treated as a layout failure.
    if (!feeDistributor) {
      console.warn(`Fee distributor PDA for yuga ${yuga} (${pda.toBase58()}) is not initialized yet`)
    } else {
      assert.equal(feeDistributor.owner.toBase58(), sdk.programId)
    }
  })
})
