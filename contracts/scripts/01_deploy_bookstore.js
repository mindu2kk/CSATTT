const { ethers } = require("hardhat");

async function main() {
  const BOOK_ADDR = process.env.BOOK_ADDR;
  if (!BOOK_ADDR) throw new Error("Missing BOOK_ADDR in env");

  const PAY_TOKEN = process.env.PAY_TOKEN || "0x0000000000000000000000000000000000000000"; // native
  const PAYOUT = process.env.PAYOUT || ethers.ZeroAddress;
  const reward = ethers.parseEther("10");   // 10 BOOK / order
  const threshold = ethers.parseEther("100");  // >=100 BOOK
  const discountBps = 2000;  // 20%

  const Store = await ethers.getContractFactory("BookStore");
  const store = await Store.deploy(BOOK_ADDR, PAY_TOKEN, PAYOUT, reward, threshold, discountBps);
  await store.waitForDeployment();
  console.log("BookStore:", await store.getAddress());
}

main().catch((e) => { console.error(e); process.exit(1); });
