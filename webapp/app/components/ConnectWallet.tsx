"use client";
import { useEffect, useState } from "react";

export default function ConnectWallet({ onReady }: { onReady: (addr: string) => void }) {
  const [account, setAccount] = useState<string>("");

  useEffect(() => {
    const eth = (window as any).ethereum;
    if (!eth) return;
    eth.request({ method: "eth_accounts" }).then((accs: string[]) => {
      if (accs && accs[0]) {
        setAccount(accs[0]);
        onReady(accs[0]);
      }
    });
    eth.on("accountsChanged", (accs: string[]) => {
      const a = accs && accs[0] || "";
      setAccount(a);
      if (a) onReady(a);
    });
  }, [onReady]);

  const connect = async () => {
    const eth = (window as any).ethereum;
    if (!eth) return alert("Please install MetaMask");
    const accs = await eth.request({ method: "eth_requestAccounts" });
    setAccount(accs[0]);
    onReady(accs[0]);
  };

  if (!account) {
    return <button onClick={connect} className="px-4 py-2 border rounded">Connect Wallet</button>;
  }
  return <div className="text-sm">Connected: {account.slice(0,6)}...{account.slice(-4)}</div>;
}
