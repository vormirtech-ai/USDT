// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title MockUSDT
/// @notice TESTNET-ONLY mock of a 6-decimal stablecoin. It has no value and is
///         not affiliated with Tether. Anyone can mint unlimited tokens, so it
///         must never be deployed to mainnet or presented as real USDT.
contract MockUSDT is ERC20 {
    constructor(uint256 initialSupply) ERC20("Mock Tether USD", "mUSDT") {
        _mint(msg.sender, initialSupply);
    }

    /// @notice 6 decimals, matching real USDT.
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /// @notice Unrestricted mint, for testing only.
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
