const { expect } = require("chai");
const { ethers } = require("hardhat");

function toBytes32(text) {
  const enc = new TextEncoder();
  const bytes = enc.encode(text);
  if (bytes.length > 32) throw new Error("text too long");
  const arr = new Uint8Array(32);
  arr.set(bytes);
  return "0x" + Buffer.from(arr).toString("hex");
}

describe("BookStore suite", function () {
  it("native & erc20 purchase, discount modes, reward", async () => {
    const [owner, buyer] = await ethers.getSigners();

    // Deploy BOOK
    const Book = await ethers.getContractFactory("BookCoin");
    const book = await Book.deploy(ethers.parseEther("1000000"));
    await book.waitForDeployment();

    // Deploy mock USDC (basic ERC20-like)
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    const usdc = await MockERC20.deploy("MockUSDC", "USDC", 6);
    await usdc.waitForDeployment();

    // Deploy Store (native payments by default)
    const Store = await ethers.getContractFactory("BookStore");
    const reward = ethers.parseEther("10");
    const threshold = ethers.parseEther("100");
    const store = await Store.deploy(await book.getAddress(), ethers.ZeroAddress, owner.address, reward, threshold, 2000);
    await store.waitForDeployment();

    // Seed SKU
    const sku = toBytes32("BOOK-ISBN-123");
    await store.upsertBook(sku, ethers.parseEther("0.01"), 10, true, "ipfs://x");

    // Fund store with BOOK for rewards
    await book.transfer(await store.getAddress(), ethers.parseEther("1000"));

    // Buyer not eligible yet — buy with native
    await expect(store.connect(buyer).buyWithNative(sku, 1, { value: ethers.parseEther("0.01") })).to.emit(store, "Purchased");

    // Give buyer 100 BOOK to become eligible
    await book.transfer(buyer.address, ethers.parseEther("100"));

    // Now discount should apply (20% off)
    const gross = ethers.parseEther("0.01");
    const net = gross * 80n / 100n; // 20% off
    await expect(store.connect(buyer).buyWithNative(sku, 1, { value: net })).to.emit(store, "Purchased");

    // Switch to ERC20 payments (USDC @6 decimals) and update price to 10 USDC
    await store.setParams(reward, threshold, 2000, await usdc.getAddress(), owner.address);
    await store.upsertBook(sku, 10_000000, 8, true, "ipfs://x"); // price=10 USDC

    // Mint USDC to buyer and approve
    await usdc.mint(buyer.address, 1000_000000);
    await usdc.connect(buyer).approve(await store.getAddress(), 10_000000);
    await expect(store.connect(buyer).buyWithERC20(sku, 1)).to.emit(store, "Purchased");

    // Staking mode
    const Staking = await ethers.getContractFactory("SimpleBookStaking");
    const staking = await Staking.deploy(await book.getAddress(), 1);
    await staking.waitForDeployment();
    await store.setDiscountMode(2, 0, await staking.getAddress()); // 2 = STAKING
    // Unstake all buyer tokens to break BALANCE eligibility
    await book.connect(buyer).transfer(owner.address, await book.balanceOf(buyer.address));
    // Stake threshold
    await book.transfer(buyer.address, threshold);
    await book.connect(buyer).approve(await staking.getAddress(), threshold);
    await staking.connect(buyer).stake(threshold);

    // In staking mode, buyer eligible via stakedBalance
    await usdc.connect(buyer).approve(await store.getAddress(), 10_000000);
    await expect(store.connect(buyer).buyWithERC20(sku, 1)).to.emit(store, "Purchased");
  });
});
