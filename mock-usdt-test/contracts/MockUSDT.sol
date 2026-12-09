// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title MockUSDT (expiring)
/// @notice TESTNET-ONLY mock of a 6-decimal stablecoin. It has no value and is
///         not affiliated with Tether. Anyone can mint unlimited tokens, so it
///         must never be deployed to mainnet or presented as real USDT.
///
/// Expiry model:
///  - Every minted batch is valid for 30 days. It expires at the first 00:00 UTC
///    that is at least 30 days after the mint (so it lives 30 to 31 days).
///  - Transfers keep the original expiry: receiving tokens never resets the clock.
///  - Transfers spend the soonest-expiring valid tokens first.
///  - Expired tokens are excluded from balanceOf and totalSupply and cannot move.
///
/// Balances are kept in daily buckets keyed by expiry day, so at most 31 buckets
/// per account are ever live and every transfer does a bounded amount of work.
contract MockUSDT is ERC20 {
    uint256 public constant VALIDITY = 30 days;
    uint256 private constant DAY = 1 days;
    /// Number of expiry days that can hold valid tokens at any moment.
    uint256 private constant WINDOW = 31;

    /// account => expiry day (timestamp / 1 day) => amount
    mapping(address => mapping(uint256 => uint256)) private _buckets;
    /// expiry day => total amount across all accounts
    mapping(uint256 => uint256) private _supplyBuckets;

    constructor(uint256 initialSupply) ERC20("Mock Tether USD", "mUSDT") {
        _mint(msg.sender, initialSupply);
    }

    /// @notice 6 decimals, matching real USDT.
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /// @notice Unrestricted mint, for testing only. Tokens expire after VALIDITY.
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    /// @notice Unexpired balance of `account`.
    function balanceOf(address account) public view override returns (uint256 total) {
        uint256 today = block.timestamp / DAY;
        for (uint256 day = today + 1; day <= today + WINDOW; ++day) {
            total += _buckets[account][day];
        }
    }

    /// @notice Total unexpired supply.
    function totalSupply() public view override returns (uint256 total) {
        uint256 today = block.timestamp / DAY;
        for (uint256 day = today + 1; day <= today + WINDOW; ++day) {
            total += _supplyBuckets[day];
        }
    }

    /// @notice The unexpired batches held by `account`, soonest expiry first.
    /// @return expiresAt Unix timestamps at which each batch stops being valid.
    /// @return amounts   Amount in each batch.
    function balanceDetails(address account)
        external
        view
        returns (uint256[] memory expiresAt, uint256[] memory amounts)
    {
        uint256 today = block.timestamp / DAY;
        uint256 count;
        for (uint256 day = today + 1; day <= today + WINDOW; ++day) {
            if (_buckets[account][day] != 0) ++count;
        }
        expiresAt = new uint256[](count);
        amounts = new uint256[](count);
        uint256 i;
        for (uint256 day = today + 1; day <= today + WINDOW; ++day) {
            uint256 amount = _buckets[account][day];
            if (amount != 0) {
                expiresAt[i] = day * DAY;
                amounts[i] = amount;
                ++i;
            }
        }
    }

    /// @dev Replaces OpenZeppelin's balance bookkeeping with expiry buckets.
    ///      ERC20's own _balances/_totalSupply are intentionally unused.
    function _update(address from, address to, uint256 value) internal override {
        if (from == address(0)) {
            // Mint: new batch, expiring at the first 00:00 UTC >= now + VALIDITY.
            uint256 expiryDay = (block.timestamp + VALIDITY + DAY - 1) / DAY;
            _buckets[to][expiryDay] += value;
            _supplyBuckets[expiryDay] += value;
        } else {
            uint256 available = balanceOf(from);
            if (available < value) revert ERC20InsufficientBalance(from, available, value);

            uint256 remaining = value;
            uint256 today = block.timestamp / DAY;
            for (uint256 day = today + 1; remaining != 0 && day <= today + WINDOW; ++day) {
                uint256 held = _buckets[from][day];
                if (held == 0) continue;
                uint256 take = held < remaining ? held : remaining;
                _buckets[from][day] = held - take;
                if (to == address(0)) {
                    _supplyBuckets[day] -= take; // burn
                } else {
                    _buckets[to][day] += take; // keep original expiry
                }
                remaining -= take;
            }
        }
        emit Transfer(from, to, value);
    }
}
