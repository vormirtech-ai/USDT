import { ethers, network } from "hardhat";

/** Networks this mock token may ever be deployed to. Mainnet is deliberately absent. */
export const ALLOWED_CHAIN_IDS: Record<string, string> = {
  "31337": "hardhat (local)",
  "11155111": "sepolia (testnet)",
};

export const DECIMALS = 6;
export const DEFAULT_INITIAL_SUPPLY_TOKENS = "1000000"; // 1,000,000 mUSDT
export const DEPLOYMENT_FILE = "deployment-info.json";

/** Refuse to run on anything but an allowed testnet/local chain. */
export async function assertTestnet(): Promise<bigint> {
  const { chainId } = await ethers.provider.getNetwork();
  if (!ALLOWED_CHAIN_IDS[chainId.toString()]) {
    throw new Error(
      `Refusing to run on chainId ${chainId} (network "${network.name}"). ` +
        `MockUSDT is testnet-only. Allowed: ${JSON.stringify(ALLOWED_CHAIN_IDS)}`
    );
  }
  return chainId;
}

/** Parse a human token amount ("1000000", "100.5") into base units with validation. */
export function parseTokenAmount(input: string, label: string): bigint {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(trimmed)) {
    throw new Error(`${label} "${input}" must be a positive decimal with at most ${DECIMALS} decimal places.`);
  }
  const value = ethers.parseUnits(trimmed, DECIMALS);
  if (value <= 0n) throw new Error(`${label} must be greater than zero.`);
  // Sanity cap so a typo (extra zeros, or passing base units as tokens) is caught.
  const cap = ethers.parseUnits("1000000000000", DECIMALS); // 1 trillion tokens
  if (value > cap) throw new Error(`${label} ${trimmed} exceeds the sanity cap of 1,000,000,000,000 tokens.`);
  return value;
}

/** Validate a recipient address: checksum-correct, not zero, optionally not equal to `notEqual`. */
export function validateAddress(input: string | undefined, label: string, notEqual?: string): string {
  if (!input) throw new Error(`${label} is not set.`);
  const trimmed = input.trim();
  if (!ethers.isAddress(trimmed)) throw new Error(`${label} "${trimmed}" is not a valid address.`);
  // ethers.getAddress throws on a mixed-case address with a bad checksum.
  const checksummed = ethers.getAddress(trimmed);
  if (checksummed === ethers.ZeroAddress) throw new Error(`${label} must not be the zero address.`);
  if (notEqual && checksummed === ethers.getAddress(notEqual)) {
    throw new Error(`${label} must differ from ${notEqual}.`);
  }
  return checksummed;
}

/** Get the single configured signer, with a helpful error if PRIVATE_KEY is missing/malformed. */
export async function getDeployer() {
  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    throw new Error(
      `No account configured for network "${network.name}". Set PRIVATE_KEY in .env ` +
        `(64 hex chars, with or without 0x). Use a throwaway testnet-only wallet.`
    );
  }
  return signers[0];
}
