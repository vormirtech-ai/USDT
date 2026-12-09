import { HardhatUserConfig, subtask } from "hardhat/config";
import { TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD } from "hardhat/builtin-tasks/task-names";
import "@nomicfoundation/hardhat-toolbox";
import "dotenv/config";

const SOLC_VERSION = "0.8.24";

// Optional: use the solc-js compiler from npm (devDependency `solc`) instead of
// downloading it from binaries.soliditylang.org. Only needed in sandboxes that
// block that host. Enable with HARDHAT_USE_NPM_SOLC=1.
if (process.env.HARDHAT_USE_NPM_SOLC === "1") {
  subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(
    async (args: { solcVersion: string }, _hre, runSuper) => {
      if (args.solcVersion !== SOLC_VERSION) return runSuper();
      const compilerPath = require.resolve("solc/soljson.js");
      // e.g. "0.8.24+commit.e11b9ed9.Emscripten.clang" -> "0.8.24+commit.e11b9ed9"
      const longVersion = (require("solc").version() as string).replace(/\.Emscripten.*$/, "");
      return { compilerPath, isSolcJs: true, version: args.solcVersion, longVersion };
    }
  );
}

const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL ?? "";
const PRIVATE_KEY = process.env.PRIVATE_KEY ?? "";
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY ?? "";

// Only accept a well-formed 32-byte hex key; otherwise leave accounts empty so
// a typo fails loudly at deploy time instead of producing a confusing error.
const normalizedKey = PRIVATE_KEY.startsWith("0x") ? PRIVATE_KEY : `0x${PRIVATE_KEY}`;
const accounts = /^0x[0-9a-fA-F]{64}$/.test(normalizedKey) ? [normalizedKey] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: SOLC_VERSION,
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    sepolia: {
      url: SEPOLIA_RPC_URL,
      accounts,
      chainId: 11155111,
    },
  },
  etherscan: {
    apiKey: ETHERSCAN_API_KEY,
  },
  sourcify: { enabled: false },
};

export default config;
