// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

interface IBookSnapshotToken {
    function balanceOf(address) external view returns (uint256);
    function balanceOfAt(address account, uint256 snapshotId) external view returns (uint256);
}

interface ISimpleBookStaking {
    function stakedBalance(address user) external view returns (uint256);
}

contract BookStore is ReentrancyGuard, Pausable, Ownable {
    using SafeERC20 for IERC20;

    enum DiscountMode { BALANCE, SNAPSHOT, STAKING }

    IERC20 public immutable bookToken;     // BOOK ERC20
    IERC20 public paymentToken;            // ERC20 pay token; address(0) => native
    address public payoutWallet;

    uint256 public rewardPerOrder;
    uint256 public discountThreshold;
    uint16  public discountBps;

    // Anti-flash-loan options
    DiscountMode public discountMode;
    uint256 public discountSnapshotId;     // used when SNAPSHOT
    ISimpleBookStaking public staking;     // used when STAKING

    struct Book {
        uint256 price;
        uint256 stock;
        bool active;
        string metadataURI;
    }
    mapping(bytes32 => Book) public books;

    event BookUpsert(bytes32 indexed sku, uint256 price, uint256 stock, bool active, string metadataURI);
    event BookStockChanged(bytes32 indexed sku, uint256 newStock);
    event ParamsUpdated(uint256 rewardPerOrder, uint256 discountThreshold, uint16 discountBps, address paymentToken, address payoutWallet);
    event DiscountModeUpdated(DiscountMode mode, uint256 snapshotId, address staking);
    event Purchased(address indexed buyer, bytes32 indexed sku, uint256 quantity, uint256 grossPrice, uint256 discount, uint256 netPaid, bool paidInERC20);

    event Withdrawn(address indexed to, uint256 nativeAmount);
    event ERC20Withdrawn(address indexed token, address indexed to, uint256 amount);

    constructor(
        address _bookToken,
        address _paymentTokenOrZeroForNative,
        address _payoutWallet,
        uint256 _rewardPerOrder,
        uint256 _discountThreshold,
        uint16  _discountBps
    ) {
        require(_bookToken != address(0), "BOOK=0");
        require(_discountBps <= 10_000, "bps too high");
        bookToken = IERC20(_bookToken);
        paymentToken = _paymentTokenOrZeroForNative == address(0) ? IERC20(address(0)) : IERC20(_paymentTokenOrZeroForNative);
        payoutWallet = _payoutWallet;
        rewardPerOrder = _rewardPerOrder;
        discountThreshold = _discountThreshold;
        discountBps = _discountBps;
        discountMode = DiscountMode.BALANCE;
    }

    // --- Admin ---
    function upsertBook(bytes32 sku, uint256 price, uint256 stock, bool active, string calldata metadataURI) external onlyOwner {
        books[sku] = Book({ price: price, stock: stock, active: active, metadataURI: metadataURI });
        emit BookUpsert(sku, price, stock, active, metadataURI);
    }

    function setBookActive(bytes32 sku, bool active) external onlyOwner {
        books[sku].active = active;
        emit BookUpsert(sku, books[sku].price, books[sku].stock, active, books[sku].metadataURI);
    }

    function addStock(bytes32 sku, uint256 addQty) external onlyOwner {
        books[sku].stock += addQty;
        emit BookStockChanged(sku, books[sku].stock);
    }

    function setParams(
        uint256 _rewardPerOrder,
        uint256 _discountThreshold,
        uint16  _discountBps,
        address _paymentTokenOrZeroForNative,
        address _payoutWallet
    ) external onlyOwner {
        require(_discountBps <= 10_000, "bps too high");
        rewardPerOrder = _rewardPerOrder;
        discountThreshold = _discountThreshold;
        discountBps = _discountBps;
        paymentToken = _paymentTokenOrZeroForNative == address(0) ? IERC20(address(0)) : IERC20(_paymentTokenOrZeroForNative);
        payoutWallet = _payoutWallet;
        emit ParamsUpdated(_rewardPerOrder, _discountThreshold, _discountBps, address(paymentToken), _payoutWallet);
    }

    function setDiscountMode(DiscountMode mode, uint256 snapshotId, address stakingAddr) external onlyOwner {
        discountMode = mode;
        discountSnapshotId = snapshotId;
        staking = ISimpleBookStaking(stakingAddr);
        emit DiscountModeUpdated(mode, snapshotId, stakingAddr);
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    // --- Buy ---
    function buyWithNative(bytes32 sku, uint256 quantity) external payable nonReentrant whenNotPaused {
        require(address(paymentToken) == address(0), "native disabled");
        _processPurchase(sku, quantity, true);
    }

    function buyWithERC20(bytes32 sku, uint256 quantity) external nonReentrant whenNotPaused {
        require(address(paymentToken) != address(0), "erc20 disabled");
        _processPurchase(sku, quantity, false);
    }

    function _eligible(address user) internal view returns (bool) {
        if (discountMode == DiscountMode.BALANCE) {
            return IERC20(bookToken).balanceOf(user) >= discountThreshold;
        } else if (discountMode == DiscountMode.SNAPSHOT) {
            // Need a token that supports snapshot
            return IBookSnapshotToken(address(bookToken)).balanceOfAt(user, discountSnapshotId) >= discountThreshold;
        } else { // STAKING
            require(address(staking) != address(0), "staking=0");
            return staking.stakedBalance(user) >= discountThreshold;
        }
    }

    function _processPurchase(bytes32 sku, uint256 quantity, bool isNative) internal {
        require(quantity > 0, "qty=0");
        Book storage b = books[sku];
        require(b.active, "inactive");
        require(b.stock >= quantity, "out of stock");

        uint256 gross = b.price * quantity;
        bool eligible = _eligible(msg.sender);
        uint256 discount = eligible ? (gross * discountBps) / 10_000 : 0;
        uint256 net = gross - discount;
        require(net > 0, "net=0");

        if (isNative) {
            require(msg.value == net, "bad msg.value");
        } else {
            IERC20(address(paymentToken)).safeTransferFrom(msg.sender, address(this), net);
        }

        b.stock -= quantity;
        emit BookStockChanged(sku, b.stock);

        if (rewardPerOrder > 0) {
            require(IERC20(address(bookToken)).balanceOf(address(this)) >= rewardPerOrder, "insufficient BOOK in store");
            IERC20(address(bookToken)).safeTransfer(msg.sender, rewardPerOrder);
        }

        emit Purchased(msg.sender, sku, quantity, gross, discount, net, !isNative);
    }

    // --- Withdraw ---
    function withdrawNative(uint256 amount) external onlyOwner nonReentrant {
        address to = payoutWallet == address(0) ? owner() : payoutWallet;
        (bool ok, ) = payable(to).call{value: amount}("");
        require(ok, "withdraw native failed");
        emit Withdrawn(to, amount);
    }

    function withdrawERC20(address token, uint256 amount) external onlyOwner nonReentrant {
        IERC20(token).safeTransfer(payoutWallet == address(0) ? owner() : payoutWallet, amount);
        emit ERC20Withdrawn(token, payoutWallet == address(0) ? owner() : payoutWallet, amount);
    }

    receive() external payable {}
}
