/**
 * READ-ONLY pre-flight check. Sends no transaction and spends no gas.
 * Shows network, deployer, balance, constructor args and estimated deployment cost.
 *   npx hardhat run scripts/preflight.ts --network sepolia
 */
import { ethers, network } from "hardhat";
import { assertTestnet, getDeployer, parseTokenAmount, DEFAULT_INITIAL_SUPPLY_TOKENS, ALLOWED_CHAIN_IDS } from "./lib";

async function main() {
  const chainId = await assertTestnet();
  const deployer = await getDeployer();
  const supplyTokens = process.env.INITIAL_SUPPLY ?? DEFAULT_INITIAL_SUPPLY_TOKENS;
  const initialSupply = parseTokenAmount(supplyTokens, "INITIAL_SUPPLY");

  const factory = await ethers.getContractFactory("MockUSDT", deployer);
  const deployTx = await factory.getDeployTransaction(initialSupply);
  const gasEstimate = await ethers.provider.estimateGas({ ...deployTx, from: deployer.address });
  const fee = await ethers.provider.getFeeData();
  const maxFeePerGas = fee.maxFeePerGas ?? fee.gasPrice ?? 0n;
  const maxCost = gasEstimate * maxFeePerGas;
  const balance = await ethers.provider.getBalance(deployer.address);
  const nonce = await ethers.provider.getTransactionCount(deployer.address);

  console.log("=== MockUSDT deployment plan (nothing has been sent) ===");
  console.log(`Network            : ${network.name} (chainId ${chainId}, ${ALLOWED_CHAIN_IDS[chainId.toString()]})`);
  console.log(`Deployer           : ${deployer.address} (nonce ${nonce})`);
  console.log(`Deployer balance   : ${ethers.formatEther(balance)} ETH`);
  console.log(`Constructor arg    : initialSupply = ${initialSupply} base units`);
  console.log(`                     = ${ethers.formatUnits(initialSupply, 6)} mUSDT (6 decimals)`);
  console.log(`Estimated gas      : ${gasEstimate}`);
  console.log(`Max fee per gas    : ${ethers.formatUnits(maxFeePerGas, "gwei")} gwei`);
  console.log(`Max estimated cost : ${ethers.formatEther(maxCost)} ETH (upper bound)`);
  if (balance < maxCost) {
    console.log(`WARNING: balance is below the estimated cost. Fund the deployer from a Sepolia faucet first.`);
    process.exitCode = 1;
  } else {
    console.log("Balance OK.");
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
