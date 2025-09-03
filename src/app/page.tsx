"use client";

import { useState } from "react";

/**
 * Minimal UI to deploy the HelloWorld contract using the server API.
 * - Accepts a constructor message
 * - Posts to /api/deploy and renders tx hash + Etherscan link
 */
export default function Home() {
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("Hello from MetaKeep!");

  /**
   * Calls the deployment API with the constructor message
   */
  const deploy = async () => {
    setLoading(true);
    setTxHash(null);
    setError(null);
    try {
      const res = await fetch("/api/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to deploy");
      setTxHash(data.txHash);
    } catch (e: any) {
      setError(e.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4 border rounded-lg p-6">
        <h1 className="text-xl font-semibold">Deploy HelloWorld (Sepolia)</h1>
        <div className="space-y-2">
          <label className="text-sm">Constructor message</label>
          <input
            className="w-full border rounded px-3 py-2 text-black bg-white"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>
        <button
          onClick={deploy}
          disabled={loading}
          className="w-full bg-black text-white rounded py-2 disabled:opacity-60"
        >
          {loading ? "Deploying..." : "Deploy Contract"}
        </button>
        {txHash && (
          <div className="text-sm space-y-1">
            <div className="font-medium">Transaction Hash:</div>
            <div className="break-all">{txHash}</div>
            <a
              className="text-blue-600 underline break-all"
              href={`https://sepolia.etherscan.io/tx/${txHash}`}
              target="_blank"
              rel="noreferrer"
            >
              View on Etherscan
            </a>
          </div>
        )}
        {error && <div className="text-sm text-red-600">{error}</div>}
        <p className="text-xs text-gray-500">
          Signs via MetaKeep developer wallet and broadcasts to Sepolia via
          Alchemy.
        </p>
      </div>
    </main>
  );
}
