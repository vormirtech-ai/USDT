# mock-usdt-test

**Testnet-only** mock of a 6-decimal stablecoin: "Mock Tether USD" (`mUSDT`).
It has no value and is not affiliated with Tether. **Anyone can mint unlimited tokens.**
Never deploy it to mainnet or present it as real USDT. The scripts refuse any chain other
than Hardhat local (31337) and Sepolia (11155111).

## 30-day expiry

- Every minted batch is valid for 30 days: it expires at the first 00:00 UTC at least
  30 days after the mint, so it lives 30 to 31 days.
- Transfers keep the original expiry; receiving tokens never resets the clock.
- Transfers spend the soonest-expiring tokens first.
- Expired tokens drop out of `balanceOf` / `totalSupply` and cannot be transferred.
- `balanceDetails(address)` lists an account's valid batches with their expiry timestamps.

## Cost: free

Everything here costs nothing:
- **Local:** `npx hardhat test` and `npx hardhat node` need no wallet, ETH or account.
- **Sepolia:** gas is paid in Sepolia test ETH, which has no value and comes from free faucets.
  A deploy uses about 0.9M gas and a transfer about 145k gas.
- **RPC:** the free tier of Alchemy or Infura, or a public Sepolia RPC endpoint.
- **Etherscan verification:** a free Etherscan API key.

## Setup

```bash
npm install
cp .env.example .env   # fill in SEPOLIA_RPC_URL, PRIVATE_KEY (throwaway testnet wallet), ETHERSCAN_API_KEY
```

## Commands

| Step | Command | Sends a tx? |
|---|---|---|
| Unit tests | `npx hardhat test` | no |
| Pre-flight (plan + gas estimate) | `npx hardhat run scripts/preflight.ts --network sepolia` | no |
| Deploy | `npx hardhat run scripts/deploy.ts --network sepolia` | **yes** |
| Verify on Etherscan | `npx hardhat verify --network sepolia <address> <initialSupplyBaseUnits>` | no (API call) |
| Transfer 100 mUSDT | `RECIPIENT_ADDRESS=0x... npx hardhat run scripts/transfer.ts --network sepolia` | **yes** |

Optional env vars: `INITIAL_SUPPLY` (tokens, default `1000000`), `AMOUNT` (tokens, default `100`),
`CONFIRMATIONS` (default 2 on Sepolia).

`deploy.ts` writes `deployment-info.json` (address, ABI, tx hash, constructor args); `transfer.ts` reads it.

If your network blocks `binaries.soliditylang.org`, set `HARDHAT_USE_NPM_SOLC=1` to compile with
the solc-js 0.8.24 package from npm instead.
