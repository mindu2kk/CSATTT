// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * SimpleBookStaking — người dùng stake BOOK để đủ điều kiện giảm giá.
 * - Không reward, chỉ theo dõi số BOOK đã stake.
 * - Có optional lock (minLockSeconds) để hạn chế rút ngay.
 */
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract SimpleBookStaking is Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable book;
    uint256 public minLockSeconds; // e.g., 3600

    struct StakeInfo {
        uint256 amount;
        uint256 unlockAt;
    }

    mapping(address => StakeInfo) public stakes;

    event Staked(address indexed user, uint256 amount, uint256 unlockAt);
    event Unstaked(address indexed user, uint256 amount);

    constructor(address _book, uint256 _minLockSeconds) {
        require(_book != address(0), "book=0");
        book = IERC20(_book);
        minLockSeconds = _minLockSeconds;
    }

    function setMinLockSeconds(uint256 s) external onlyOwner {
        minLockSeconds = s;
    }

    function stakedBalance(address user) external view returns (uint256) {
        return stakes[user].amount;
    }

    function stake(uint256 amount) external {
        require(amount > 0, "amount=0");
        StakeInfo storage si = stakes[msg.sender];
        book.safeTransferFrom(msg.sender, address(this), amount);
        si.amount += amount;
        uint256 unlockAt = block.timestamp + minLockSeconds;
        if (unlockAt > si.unlockAt) {
            si.unlockAt = unlockAt;
        }
        emit Staked(msg.sender, amount, si.unlockAt);
    }

    function unstake(uint256 amount) external {
        StakeInfo storage si = stakes[msg.sender];
        require(amount > 0 && amount <= si.amount, "bad amount");
        require(block.timestamp >= si.unlockAt, "locked");
        si.amount -= amount;
        book.safeTransfer(msg.sender, amount);
        emit Unstaked(msg.sender, amount);
    }
}
