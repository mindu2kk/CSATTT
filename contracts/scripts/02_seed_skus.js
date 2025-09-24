const { ethers } = require("hardhat");

function toBytes32(text) {
  const enc = new TextEncoder();
  const bytes = enc.encode(text);
  if (bytes.length > 32) throw new Error("text too long for bytes32");
  const padded = new Uint8Array(32);
  padded.set(bytes);
  let hex = "0x" + Buffer.from(padded).toString("hex");
  return hex;
}

async function main() {
  const STORE_ADDR = process.env.STORE_ADDR;
  if (!STORE_ADDR) throw new Error("Missing STORE_ADDR");

  const store = await ethers.getContractAt("BookStore", STORE_ADDR);

  const sku = toBytes32("BOOK-ISBN-123");
  const priceNative = ethers.parseEther("0.01");  // 0.01 native
  const stock = 100n;
  const active = true;
  const uri = "ipfs://book-isbn-123"; // or https://...

  const tx = await store.upsertBook(sku, priceNative, stock, active, uri);
  await tx.wait();
  console.log("Upserted SKU BOOK-ISBN-123");
}

main().catch((e) => { console.error(e); process.exit(1); });
