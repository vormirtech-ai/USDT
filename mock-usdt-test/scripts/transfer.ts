/**
 * Transfers mUSDT from the deployer to RECIPIENT_ADDRESS. BROADCASTS A TRANSACTION.
 *   RECIPIENT_ADDRESS=0x... npx hardhat run scripts/transfer.ts --network sepolia
 * Optional: AMOUNT=<tokens> (default 100).
 */
import fs from "fs";
import path from "path";
import { ethers, network } from "hardhat";
import { assertTestnet, getDeployer, parseTokenAmount, validateAddress, DEPLOYMENT_FILE } from "./lib";

async function main() {
  const chainId = await assertTestnet();
  const deployer = await getDeployer();

  const infoPath = path.join(__dirname, "..", DEPLOYMENT_FILE);
  if (!fs.existsSync(infoPath)) throw new Error(`${DEPLOYMENT_FILE} not found. Run scripts/deploy.ts first.`);
  const info = JSON.parse(fs.readFileSync(infoPath, "utf8"));
  if (BigInt(info.chainId) !== chainId) {
    throw new Error(`${DEPLOYMENT_FILE} is for chainId ${info.chainId}, but you are connected to ${chainId}.`);
  }
  const tokenAddress = validateAddress(info.address, "deployment-info.json address");
  if ((await ethers.provider.getCode(tokenAddress)) === "0x") {
    throw new Error(`No contract code at ${tokenAddress} on ${network.name}.`);
  }

  const recipient = validateAddress(process.env.RECIPIENT_ADDRESS, "RECIPIENT_ADDRESS", deployer.address);
  if ((await ethers.provider.getCode(recipient)) !== "0x") {
    console.log(`Note: ${recipient} is a contract, not a regular wallet.`);
  }
  const amount = parseTokenAmount(process.env.AMOUNT ?? "100", "AMOUNT");

  const token = new ethers.Contract(tokenAddress, info.abi, deployer);
  const senderBalance: bigint = await token.balanceOf(deployer.address);
  if (senderBalance < amount) {
    throw new Error(`Deployer balance ${ethers.formatUnits(senderBalance, 6)} mUSDT is less than ${ethers.formatUnits(amount, 6)}.`);
  }
  const before: bigint = await token.balanceOf(recipient);

  console.log(`Transferring ${ethers.formatUnits(amount, 6)} mUSDT on ${network.name}`);
  console.log(`  token : ${tokenAddress}`);
  console.log(`  from  : ${deployer.address}`);
  console.log(`  to    : ${recipient}`);
  const tx = await token.transfer(recipient, amount);
  console.log(`Transaction hash: ${tx.hash}`);
  const receipt = await tx.wait(1);
  if (!receipt || receipt.status !== 1) throw new Error(`Transfer failed: ${tx.hash}`);
  console.log(`Confirmed in block ${receipt.blockNumber}`);

  const after: bigint = await token.balanceOf(recipient);
  console.log(`Recipient balance: ${ethers.formatUnits(before, 6)} -> ${ethers.formatUnits(after, 6)} mUSDT`);
  if (after - before !== amount) throw new Error("Recipient balance did not increase by the expected amount.");
  console.log("Transfer verified.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
