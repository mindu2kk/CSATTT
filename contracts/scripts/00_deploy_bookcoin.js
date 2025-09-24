const { ethers } = require("hardhat");

async function main() {
  const initialSupply = ethers.parseEther("1000000"); // 1,000,000 BOOK
  const BookCoin = await ethers.getContractFactory("BookCoin");
  const book = await BookCoin.deploy(initialSupply);
  await book.waitForDeployment();
  console.log("BookCoin:", await book.getAddress());
}

main().catch((e) => { console.error(e); process.exit(1); });
