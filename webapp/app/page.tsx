"use client";
import { useCallback, useEffect, useState } from "react";
import { ethers } from "ethers";
import ConnectWallet from "./components/ConnectWallet";
import { CONTRACTS, DEMO_SKU } from "./lib/contracts";
import BookStoreAbi from "./lib/BookStore.abi.json";
import BookCoinAbi from "./lib/BookCoin.abi.json";

const ERC20_ABI = [
  "function decimals() view returns (uint8)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 value) returns (bool)",
];

export default function Page() {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [address, setAddress] = useState<string>("");
  const [price, setPrice] = useState<bigint>(0n);
  const [stock, setStock] = useState<string>("");
  const [eligible, setEligible] = useState<boolean>(false);
  const [netPrice, setNetPrice] = useState<bigint>(0n);
  const [payToken, setPayToken] = useState<string>("0x0000000000000000000000000000000000000000");
  const [payDecimals, setPayDecimals] = useState<number>(18);
  const [mode, setMode] = useState<"native"|"erc20">("native");

  const ready = useCallback(async (addr: string) => {
    const eth = (window as any).ethereum;
    const p = new ethers.BrowserProvider(eth);
    setProvider(p);
    const s = await p.getSigner();
    setSigner(s);
    setAddress(addr);
  }, []);

  useEffect(() => {
    (async () => {
      if (!provider || !signer) return;
      if (!CONTRACTS.bookstore.address || !CONTRACTS.bookcoin.address) return;

      const store = new ethers.Contract(CONTRACTS.bookstore.address, BookStoreAbi, provider);
      const book = new ethers.Contract(CONTRACTS.bookcoin.address, BookCoinAbi, provider);

      // fetch book info
      const info = await store.books(DEMO_SKU);
      const _price: bigint = info.price;
      setPrice(_price);
      setStock(info.stock.toString());

      // read payment token
      const paymentTokenAddr: string = await store.paymentToken();
      setPayToken(paymentTokenAddr);
      const isNative = paymentTokenAddr === "0x0000000000000000000000000000000000000000";
      setMode(isNative ? "native" : "erc20");

      if (!isNative) {
        const erc20 = new ethers.Contract(paymentTokenAddr, ERC20_ABI, provider);
        const decimals: number = await erc20.decimals();
        setPayDecimals(decimals);
      } else {
        setPayDecimals(18);
      }

      // discount calc
      const me = await signer.getAddress();
      const bal: bigint = await book.balanceOf(me);
      const threshold: bigint = await store.discountThreshold();
      const isEligible = bal >= threshold;
      setEligible(isEligible);
      const bps: bigint = await store.discountBps();
      const discount: bigint = isEligible ? (_price * bps) / 10000n : 0n;
      setNetPrice(_price - discount);
    })();
  }, [provider, signer]);

  const buyNative = async () => {
    if (!provider || !signer) return alert("Wallet not connected");
    const store = new ethers.Contract(CONTRACTS.bookstore.address, BookStoreAbi, signer);
    const tx = await store.buyWithNative(DEMO_SKU, 1, { value: netPrice });
    await tx.wait();
    alert("Purchased with native! +10 BOOK");
  };

  const buyErc20 = async () => {
    if (!provider || !signer) return alert("Wallet not connected");
    if (payToken === "0x0000000000000000000000000000000000000000") return alert("Payment token is native");
    const storeAddr = CONTRACTS.bookstore.address;
    const erc20 = new ethers.Contract(payToken, ERC20_ABI, signer);
    const allowance: bigint = await erc20.allowance(address, storeAddr);
    if (allowance < netPrice) {
      const tx1 = await erc20.approve(storeAddr, netPrice);
      await tx1.wait();
    }
    const store = new ethers.Contract(storeAddr, BookStoreAbi, signer);
    const tx = await store.buyWithERC20(DEMO_SKU, 1);
    await tx.wait();
    alert("Purchased with ERC-20! +10 BOOK");
  };

  const fmt = (x: bigint, decimals: number) => {
    return ethers.formatUnits(x, decimals);
  };

  return (
    <main style={{ padding: 24, fontFamily: "system-ui, Arial" }}>
      <h1>BookStore DApp (Demo)</h1>
      <ConnectWallet onReady={ready} />
      {!CONTRACTS.bookstore.address && <p style={{color:"red"}}>Set NEXT_PUBLIC_BOOKSTORE and NEXT_PUBLIC_BOOKCOIN in .env.local</p>}

      <section style={{ marginTop: 16, padding: 16, border: "1px solid #ddd", borderRadius: 8 }}>
        <h3>SKU: BOOK-ISBN-123</h3>
        <p>Payment mode: <b>{mode}</b></p>
        <p>Price: {mode==="native" ? fmt(price, 18) : fmt(price, payDecimals)}</p>
        <p>Stock: {stock || "-"}</p>
        <p>Eligible for discount? {eligible ? "Yes" : "No"}</p>
        <p><b>Net price: {mode==="native" ? fmt(netPrice, 18) : fmt(netPrice, payDecimals)}</b></p>
        {mode==="native" ? (
          <button onClick={buyNative} className="px-4 py-2 border rounded">Buy with Native</button>
        ) : (
          <button onClick={buyErc20} className="px-4 py-2 border rounded">Buy with ERC‑20</button>
        )}
      </section>
    </main>
  );
}
