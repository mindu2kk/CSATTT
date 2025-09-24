import BookStoreAbi from "./BookStore.abi.json";
import BookCoinAbi from "./BookCoin.abi.json";

export const CONTRACTS = {
  bookstore: {
    address: process.env.NEXT_PUBLIC_BOOKSTORE || "",
    abi: BookStoreAbi as any
  },
  bookcoin: {
    address: process.env.NEXT_PUBLIC_BOOKCOIN || "",
    abi: BookCoinAbi as any
  }
};

export const DEMO_SKU = process.env.NEXT_PUBLIC_DEMO_SKU || "0x424f4f4b2d4953424e2d31323300000000000000000000000000000000000000"; // bytes32("BOOK-ISBN-123")
