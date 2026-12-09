/**
 * Deploys MockUSDT. BROADCASTS A TRANSACTION and spends testnet gas.
 *   npx hardhat run scripts/deploy.ts --network sepolia
 * Optional: INITIAL_SUPPLY=<tokens> (default 1000000), CONFIRMATIONS=<n> (default 2 on testnet).
 */
import fs from "fs";
import path from "path";
import { ethers, network, artifacts } from "hardhat";
import { assertTestnet, getDeployer, parseTokenAmount, DEFAULT_INITIAL_SUPPLY_TOKENS, DEPLOYMENT_FILE } from "./lib";

async function main() {
  const chainId = await assertTestnet();
  const deployer = await getDeployer();
  const supplyTokens = process.env.INITIAL_SUPPLY ?? DEFAULT_INITIAL_SUPPLY_TOKENS;
  const initialSupply = parseTokenAmount(supplyTokens, "INITIAL_SUPPLY");
  const isLocal = chainId === 31337n;
  const confirmations = Number(process.env.CONFIRMATIONS ?? (isLocal ? 1 : 2));
  if (!Number.isInteger(confirmations) || confirmations < 1 || confirmations > 12) {
    throw new Error(`CONFIRMATIONS must be an integer between 1 and 12.`);
  }

  console.log(`Deploying MockUSDT to ${network.name} (chainId ${chainId}) from ${deployer.address}`);
  console.log(`Initial supply: ${ethers.formatUnits(initialSupply, 6)} mUSDT (${initialSupply} base units)`);

  const token = await ethers.deployContract("MockUSDT", [initialSupply], deployer);
  const tx = token.deploymentTransaction();
  if (!tx) throw new Error("No deployment transaction returned.");
  console.log(`Deployment tx: ${tx.hash}`);
  console.log(`Waiting for ${confirmations} confirmation(s)...`);
  const receipt = await tx.wait(confirmations);
  if (!receipt || receipt.status !== 1) throw new Error(`Deployment transaction failed: ${tx.hash}`);

  const address = await token.getAddress();
  // Post-deploy sanity check against the chain itself.
  const [name, symbol, decimals, supply] = await Promise.all([
    token.name(), token.symbol(), token.decimals(), token.totalSupply(),
  ]);
  if (decimals !== 6n || supply !== initialSupply) throw new Error("Post-deploy state does not match expectations.");

  console.log(`MockUSDT deployed at: ${address}`);
  console.log(`  ${name} (${symbol}), decimals ${decimals}, totalSupply ${ethers.formatUnits(supply, 6)}`);

  const { abi } = await artifacts.readArtifact("MockUSDT");
  const info = {
    network: network.name,
    chainId: Number(chainId),
    address,
    deployer: deployer.address,
    transactionHash: tx.hash,
    blockNumber: receipt.blockNumber,
    constructorArgs: [initialSupply.toString()],
    deployedAt: new Date().toISOString(),
    abi,
  };
  const outPath = path.join(__dirname, "..", DEPLOYMENT_FILE);
  fs.writeFileSync(outPath, JSON.stringify(info, null, 2) + "\n");
  console.log(`Saved address + ABI to ${DEPLOYMENT_FILE}`);
  if (!isLocal) {
    console.log(`Explorer: https://sepolia.etherscan.io/address/${address}`);
    console.log(`To verify: npx hardhat verify --network ${network.name} ${address} ${initialSupply}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
