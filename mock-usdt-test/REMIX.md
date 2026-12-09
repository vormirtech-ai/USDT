# Deploying MockUSDT with Remix (free, Sepolia testnet)

Total cost: **$0**. Gas is paid in Sepolia test ETH, which is free from faucets and has no value.
Whoever *receives* tokens pays nothing.

You do every step in your own browser; nobody else needs your private key or seed phrase.
Never share them with anyone, including in chat.

## 0. One-time setup (free)

1. Install MetaMask (or another browser wallet). Create a **new account used only for testing**.
2. In MetaMask, turn on test networks (Settings → Advanced → Show test networks) and switch to **Sepolia**.
3. Get free Sepolia ETH from a faucet (Google Cloud Web3 faucet, Alchemy, Infura or similar).
   About 0.05 Sepolia ETH is plenty. If one faucet asks for mainnet ETH, try another.

## 1. Add the contract to Remix

1. Open https://remix.ethereum.org
2. In the File explorer, create `contracts/MockUSDT.sol`.
3. Paste the full contents of [`contracts/MockUSDT.sol`](contracts/MockUSDT.sol) from this repo.
   Remix fetches the `@openzeppelin/contracts` import automatically.

## 2. Compile

1. Open the **Solidity compiler** tab.
2. Compiler: **0.8.24** (or any 0.8.24+).
3. Click **Compile MockUSDT.sol**. You should get a green check.

## 3. Deploy to Sepolia

1. Open the **Deploy & run transactions** tab.
2. Environment: **Injected Provider - MetaMask**. Approve the connection in MetaMask.
3. **Check that Remix shows `Sepolia (11155111)` under the environment.** If it shows anything
   else, stop and switch MetaMask to Sepolia. This token must never go on Ethereum mainnet.
4. Contract: **MockUSDT**.
5. Next to **Deploy**, enter the `initialSupply` in base units (6 decimals):
   - 1,000,000 mUSDT → `1000000000000`
   - 1,000 mUSDT → `1000000000`
6. Click **Deploy**, review the MetaMask popup (network = Sepolia, fee in SepoliaETH), confirm.
7. When it confirms, copy the contract address from **Deployed Contracts**.

The whole initial supply is minted to **the wallet that deployed it**. If that is your wallet,
you are done: the tokens are already in your account.

## 4. Getting tokens into another address (optional)

Recipient pays nothing in both cases; the sender pays a small amount of free test ETH.

- **transfer**: in Deployed Contracts, expand MockUSDT, fill `transfer(to, amount)` with the
  recipient address and the amount in base units (`100000000` = 100 mUSDT), click, confirm.
- **mint**: `mint(to, amount)` creates new tokens directly in any address. Anyone can call it.

Double-check the recipient address before confirming: transactions can't be undone.

## 5. See the tokens in MetaMask

MetaMask → Tokens → Import tokens → paste the contract address. Symbol `mUSDT`, decimals `6`.

## 6. Expiry

Each batch of tokens is valid for 30 days (until the first 00:00 UTC at least 30 days after it
was minted). After that the balance shown drops and those tokens can't be moved. Call
`balanceDetails(address)` in Remix to see each batch and its expiry timestamp.

## 7. Verify on Etherscan (optional, free)

On https://sepolia.etherscan.io open your contract → Contract → Verify and Publish, or use the
Remix **Etherscan - Contract Verification** plugin with a free Etherscan API key. Use the same
compiler version and optimizer settings you compiled with in Remix.

## What "free" can't mean

- There is no way to send a transaction on Sepolia (or any real chain) with zero gas. On Sepolia
  the gas is free test ETH, so it costs nothing.
- **Remix VM** (the default in-browser environment) needs no ETH at all, but it is a simulation
  inside your browser tab: tokens there never reach a real wallet and vanish when you close the tab.
  It's fine for clicking through the contract, not for sending tokens to your account.
