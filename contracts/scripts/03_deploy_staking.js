const { ethers } = require("hardhat");

async function main() {
  const BOOK_ADDR = process.env.BOOK_ADDR;
  if (!BOOK_ADDR) throw new Error("Missing BOOK_ADDR");
  const minLock = BigInt(process.env.MIN_LOCK || "3600"); // 1h

  const Staking = await ethers.getContractFactory("SimpleBookStaking");
  const staking = await Staking.deploy(BOOK_ADDR, minLock);
  await staking.waitForDeployment();
  console.log("SimpleBookStaking:", await staking.getAddress());
}

main().catch((e) => { console.error(e); process.exit(1); });
