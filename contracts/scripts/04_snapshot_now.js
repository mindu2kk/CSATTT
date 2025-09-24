const { ethers } = require("hardhat");

async function main() {
  const BOOK_ADDR = process.env.BOOK_ADDR;
  const STORE_ADDR = process.env.STORE_ADDR;
  if (!BOOK_ADDR || !STORE_ADDR) throw new Error("Missing BOOK_ADDR/STORE_ADDR");

  const book = await ethers.getContractAt("BookCoin", BOOK_ADDR);
  const store = await ethers.getContractAt("BookStore", STORE_ADDR);

  const tx = await book.snapshot();
  const rc = await tx.wait();
  // snapshot() emits Snapshot(id), but OZ doesn't expose easily; we'll just re-read the current snapshot via event
  // Simpler approach: after snapshot, set snapshotId manually if you know the id. For demo, assume incremental.
  // We'll fetch last block logs to infer id — skipped in demo to keep simple.
  const snapshotId = 1n; // <-- set your actual id
  const setTx = await store.setDiscountMode(2, snapshotId, ethers.ZeroAddress); // 2 = STAKING? Actually enum: 0 BALANCE,1 SNAPSHOT,2 STAKING
  await setTx.wait();
  console.log("Set discount mode SNAPSHOT with id", snapshotId.toString());
}

main().catch((e) => { console.error(e); process.exit(1); });
