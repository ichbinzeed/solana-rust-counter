# Solana Counter

A simple Solana app to create and manage an on-chain counter. The project
connects an Anchor program to a vanilla JavaScript frontend.

![Solana Counter frontend](./front_screen.png)

## Features

- Connect a Solana wallet.
- Create, read, increment, decrement, and close a counter.
- Use one active PDA counter per wallet.
- Simulate transactions before signing.
- Return the account's SOL to its owner when closing it.

The program checks the counter's authority and prevents arithmetic overflow
and underflow. Counters created before the PDA update can still be used.

## Tech stack

- **Program:** Rust, Anchor, Solana
- **Frontend:** JavaScript, Vite, CSS
- **Wallet and RPC:** Wallet Standard, Solana Kit
- **Tests:** LiteSVM, Node.js

## Devnet

[View the program on Solana Explorer](https://explorer.solana.com/address/86bxGLTbxkWvtMkt7JUBhf79APLxvMz4sWStSq2vqweV?cluster=devnet)

To use the app, you need a compatible wallet and SOL on Devnet.

## Run locally

You need Node.js 20.19+ (20.x) or 22.12+.

```bash
cd app
npm install
npm run dev
```

Open the URL shown in the terminal. The app interface is in Spanish.

## Tests

Run the frontend tests from the `app` directory:

```bash
npm test
```

To run the program test, build a separate SBPF v0 file for LiteSVM from the
project root:

```bash
cargo build-sbf --arch v0 --tools-version v1.57 --manifest-path programs/counter/Cargo.toml --sbf-out-dir "$PWD/target/test-deploy"
cargo test -p counter --test test_initialize
```

The deployable program is built separately for SBPF v3. See
[app/README.md](./app/README.md) for build and deployment details.

## Project structure

- [Program](./programs/counter/src/lib.rs) — instructions and account checks.
- [Frontend](./app/) — wallet connection, transactions, and UI.
- [Program test](./programs/counter/tests/test_initialize.rs) — counter and PDA behavior.
