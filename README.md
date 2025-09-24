# BookStore DApp — BookCoin + BookStore (Hardhat + Next.js)

Một repo mẫu tối giản để bạn chạy thử:
- ERC-20 **BookCoin (BOOK)**
- **BookStore**: bán sách, thanh toán native (ETH/MATIC/BNB) hoặc ERC-20, giảm giá nếu hold BOOK, thưởng BOOK.

## Cấu trúc
```
bookstore-dapp/
├─ contracts/        # Hardhat (Solidity)
│  ├─ contracts/
│  │  ├─ BookCoin.sol
│  │  └─ BookStore.sol
│  ├─ scripts/
│  │  ├─ 00_deploy_bookcoin.js
│  │  ├─ 01_deploy_bookstore.js
│  │  └─ 02_seed_skus.js
│  ├─ .env.example
│  ├─ hardhat.config.js
│  └─ package.json
└─ webapp/           # Next.js + ethers v6
   ├─ app/
   │  ├─ page.tsx
   │  └─ lib/BookStore.abi.json, BookCoin.abi.json, contracts.ts
   ├─ .env.local.example
   └─ package.json
```

## 1) Deploy contracts (Polygon Amoy testnet ví dụ)
```bash
cd contracts
cp .env.example .env

# Điền RPC_URL (Polygon Amoy), PRIVATE_KEY, ETHERSCAN_API_KEY (nếu verify)
npm i
npx hardhat compile
npm run deploy:book
# => copy địa chỉ BookCoin vào .env (BOOK_ADDR=...)

npm run deploy:store
# => copy địa chỉ BookStore vào .env (STORE_ADDR=...)

# Seed SKU demo
npm run seed:skus

# Nạp BOOK thưởng vào BookStore: chuyển một ít BOOK từ ví owner -> địa chỉ BookStore.
```

## 2) Chạy webapp
```bash
cd ../webapp
cp .env.local.example .env.local
# điền NEXT_PUBLIC_BOOKCOIN, NEXT_PUBLIC_BOOKSTORE = địa chỉ đã deploy
npm i
npm run dev
```

## Demo luồng
- Mở web, Connect Wallet.
- App tải SKU `BOOK-ISBN-123`, hiển thị giá, tồn kho.
- App lấy `balanceOf(BOOK)` + `discountThreshold` để tính giảm giá 20%.
- Bấm **Buy with Native**, ví gửi `value = netPrice` đến `BookStore.buyWithNative`.
- Sau khi mua: nhận thưởng 10 BOOK (nếu contract đã có sẵn BOOK để phát).

> Lưu ý: Đây là demo tối giản phục vụ thử nghiệm/học tập. Cần **audit** và hoàn thiện UX, xử lý lỗi, theo dõi event, chống flash-loan điều kiện giảm giá, v.v. trước khi dùng thực tế.

## Tính năng mới thêm
- **Thanh toán ERC‑20 (USDC, v.v.) ở frontend**: tự động phát hiện chế độ thanh toán từ `BookStore.paymentToken()`; nếu là ERC‑20 sẽ hiển thị nút **Buy with ERC‑20**, tự `approve()` khi cần.
- **Test Hardhat đầy đủ**:
  - Mua bằng native và ERC‑20.
  - Áp dụng giảm giá theo số dư BOOK.
  - Chuyển sang **staking mode**, stake BOOK để được giảm giá.
  - Kiểm tra phát thưởng BOOK sau mua.
- **Chống mượn BOOK để “ăn giảm giá”**:
  - **SNAPSHOT**: `BookCoin` nay hỗ trợ `snapshot()` (ERC20Snapshot). Bạn có thể chuyển `BookStore` sang `SNAPSHOT` mode và đặt `discountSnapshotId` để eligibility dựa trên **balanceAt** thời điểm snapshot.
  - **STAKING**: thêm `SimpleBookStaking.sol`. Đặt `discountMode=STAKING` để chỉ xét `stakedBalance(user)` (kèm `minLockSeconds`).

### Lệnh hữu ích
```bash
# Deploy staking
npm run deploy:staking    # trong ./contracts (cần BOOK_ADDR)

# Chuyển sang ERC-20 thanh toán (ví dụ USDC)
# - Deploy/đặt địa chỉ USDC test vào .env -> PAY_TOKEN
# - Gọi setParams(...) với PAY_TOKEN != 0

# Bật STAKING mode
# - Lấy địa chỉ staking từ deploy:staking
# - store.setDiscountMode(2, 0, STAKING_ADDR)  # 0=BALANCE,1=SNAPSHOT,2=STAKING

# Bật SNAPSHOT mode
# - owner gọi book.snapshot() để lấy id (tuỳ bạn track id)
# - store.setDiscountMode(1, SNAPSHOT_ID, 0x000...)
```

> Lưu ý: script `04_snapshot_now.js` đặt `snapshotId=1` minh hoạ; bạn nên chỉnh cho khớp id thực tế (đọc event `Snapshot(uint256 id)` trong log).
