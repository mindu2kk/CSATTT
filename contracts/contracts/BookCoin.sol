// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * BookCoin (BOOK) — ERC20 mintable/burnable + snapshot (chống flash-loan khi dùng balanceAt).
 */
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Snapshot.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract BookCoin is ERC20, ERC20Burnable, ERC20Snapshot, Ownable {
    constructor(uint256 initialSupply) ERC20("BookCoin", "BOOK") {
        _mint(msg.sender, initialSupply);
    }

    function snapshot() external onlyOwner returns (uint256) {
        return _snapshot();
    }

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    // Required override for solidity multiple inheritance
    function _update(address from, address to, uint256 value) internal override(ERC20, ERC20Snapshot) {
        super._update(from, to, value);
    }
}
