# @xandeum/web3.js

> Solana transaction builder for interacting with a file system on the Xandeum network.

This package constructs Solana transactions for creating, modifying, and managing file systems on Xandeum.

**This tree is `@xandeum/web3.js@1.3.5-devnet`**, a release candidate for the Xandeum devnet currently deployed at `https://api.devnet.xandeum.com`. Published `1.3.15`, `1.3.4-devnet`, and `2.1.0` do not produce the StorageTx encoding that this devnet accepts.

## Features

- Create and delete file systems (`bigbang`, `armageddon`)
- Manage files and directories (`create`, `rename`, `remove`, `copy`)
- Stage 700-byte chunks and write file contents (`writeDataChunk`, `poke`)
- Read file contents with byte-level control (`peek`)
- List directories and read metadata over JSON-RPC
- Create the current yuga fee-distributor PDA when it does not exist yet
- Compatible with `@solana/web3.js`

## Installation

Until this version is published, install from this branch:

```bash
npm install Xandeum/xandeum-web3.js#cursor/web3-1.3.5-devnet-cf9b
```

After publication:

```bash
npm install @xandeum/web3.js@1.3.5-devnet
```

## Devnet requirements

Current devnet storage calls go to the xSHL program `xSHLJPXU8QW3A9kGiRoL94bksJ7ZZPY4dUwJPAT8CVK`.

Every storage instruction is a 129-byte `StorageTx`: variant `0` plus a 128-byte inner payload, zero-padded. Each one needs six accounts:

1. Wallet (signer, writable)
2. Fee distributor PDA for the current yuga (writable)
3. Data account: the data PDA for `poke`, otherwise the wallet
4. Wallet wSOL ATA (writable)
5. Fee distributor wSOL ATA (writable)
6. Token program

Yuga number is `floor((unix_now - 1773502200) / 245760)`. If the fee distributor PDA for the current yuga does not exist, send `initializeFeeDistributor` first.

The payer needs a wSOL associated token account with a small balance. `poke` costs 1000 lamports of wSOL; other storage transactions cost 100 lamports.

Uploads are chunked. Write at most 700 bytes into a data PDA with `writeDataChunk`, then `poke` that PDA into the file. A PDA can be reused for later chunks.

Add `ComputeBudgetProgram.setComputeUnitLimit({ units: 3_000_000 })` when sending storage transactions.

## Usage

```js
import {
  bigbang,
  createFile,
  writeDataChunk,
  getDataAccountPda,
  poke,
  peek,
  initializeFeeDistributor,
  getXandeumResult,
  DEVNET_RPC_URL
} from '@xandeum/web3.js'

import {
  Connection,
  sendAndConfirmTransaction,
  Keypair,
  ComputeBudgetProgram,
  Transaction
} from '@solana/web3.js'

const connection = new Connection(DEVNET_RPC_URL)
const signer = Keypair.generate() // use a funded wallet that already holds wSOL
const wallet = signer.publicKey

async function send (tx) {
  const wrapped = new Transaction()
  wrapped.add(ComputeBudgetProgram.setComputeUnitLimit({ units: 3_000_000 }))
  wrapped.add(tx)
  return sendAndConfirmTransaction(connection, wrapped, [signer])
}

async function main () {
  await send(await initializeFeeDistributor(wallet))

  const createFs = await send(await bigbang(3, wallet))
  const created = await getXandeumResult(connection, createFs)
  const fsid = String(created.result.fsid)

  await send(await createFile(fsid, '/', 'hello.txt', wallet))

  const payload = Buffer.from('Hello Xandeum!')
  const seedNo = 0
  const { pda } = getDataAccountPda(seedNo, wallet)
  await send(await writeDataChunk(seedNo, payload, wallet))
  await send(await poke(fsid, '/hello.txt', 0, wallet, pda))

  const peekSig = await send(await peek(fsid, '/hello.txt', 0, payload.length, wallet))
  const peekResult = await getXandeumResult(connection, peekSig)
  const bytes = Buffer.from(JSON.parse(peekResult.result.message))
  console.log(bytes.toString())
}
```

`listDirectoryEntry` and `getMetadata` take paths that include the filesystem id, for example `/151/manifest.json`. Metadata sizes on this devnet are rounded up to a multiple of 700; peek the exact length you stored.

## API Overview

`bigbang(replicaCount: number, wallet: PublicKey): Promise<Transaction>`
Creates a new file system.

`armageddon(fsid: string, wallet: PublicKey): Promise<Transaction>`
Deletes a file system by ID.

`createFile(fsid: string, path: string, name: string, wallet: PublicKey): Promise<Transaction>`
Creates a new file at the given parent path.

`createDirectory(fsid: string, path: string, name: string, wallet: PublicKey): Promise<Transaction>`
Creates a new directory at the given parent path.

`writeDataChunk(seedNo: number, chunk: Buffer, wallet: PublicKey): Promise<Transaction>`
Stages up to 700 bytes in the data PDA for `seedNo`.

`poke(fsid: string, path: string, position: number, wallet: PublicKey, dataKey: PublicKey): Promise<Transaction>`
Copies the staged data PDA into a file at a byte offset.

`peek(fsid: string, path: string, startPosition: number, endPosition: number, wallet: PublicKey): Promise<Transaction>`
Reads bytes from a file. `endPosition` is exclusive.

`initializeFeeDistributor(wallet: PublicKey, yuga?: number): Promise<Transaction>`
Creates the fee distributor PDA for a yuga.

Other available functions:
`renamePath`, `removeFile`, `removeDirectory`, `copyPath`, `move`, `assignCoowner`, `exists`, `listDirectoryEntry`, `getMetadata`, `find`, `getXandeumResult`, `getDataAccountPda`, `getFeeDistributorPda`

All functions that accept a file or directory path validate inputs using `sanitizePath`.

## WebSocket Subscription

`subscribeResult(connection: Connection, tx: string, onResult: (result: ResultValue) => void, onError?: (err: any) => void, onClose?: () => void): void`

Subscribes to results from a transaction via WebSocket.

## Tests

```bash
npm test
```

Offline tests check StorageTx length, account order, yuga PDA derivation, and chunk encoding. Read-only tests call public devnet RPC methods and do not use a key.

Apache-2.0 © Xandeum
