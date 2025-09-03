import axios from "axios";
import solc from "solc";
import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

function compileContract() {
  const contractPath = path.join(process.cwd(), "src", "contracts", "HelloWorld.sol");
  const CONTRACT_SOURCE = fs.readFileSync(contractPath, "utf-8");
  const input = {
    language: "Solidity",
    sources: {
      "HelloWorld.sol": {
        content: CONTRACT_SOURCE,
      },
    },
    settings: {
      optimizer: { enabled: false, runs: 200 },
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode", "evm.deployedBytecode"],
        },
      },
    },
  } as const;

  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  if (output.errors && output.errors.some((e: any) => e.severity === "error")) {
    const err = output.errors.find((e: any) => e.severity === "error");
    throw new Error(`Solc error: ${err.formattedMessage || err.message}`);
  }
  const contract = output.contracts["HelloWorld.sol"]["HelloWorld"];
  const abi = contract.abi;
  const bytecode: string = contract.evm.bytecode.object;
  return { abi, bytecode };
}

/**
 * POST /api/deploy
 * Compiles HelloWorld, builds a deployment transaction, asks MetaKeep to sign,
 * and broadcasts to Sepolia via Alchemy.
 */
export async function POST(req: NextRequest) {
  try {
    const {
      message = "Hello from MetaKeep!",
    } = (await req.json().catch(() => ({}))) as { message?: string };

    const ALCHEMY_RPC = process.env.ALCHEMY_SEPOLIA_RPC_URL;
    const METAKEEP_SIGN_URL = process.env.METAKEEP_SIGN_URL || "https://api.metakeep.xyz/v2/app/sign/transaction";
    const DEVELOPER_WALLET = process.env.DEV_WALLET_ADDRESS;
    const METAKEEP_API_KEY = process.env.METAKEEP_API_KEY;

    if (!ALCHEMY_RPC) return NextResponse.json({ error: "Missing env ALCHEMY_SEPOLIA_RPC_URL" }, { status: 400 });
    if (!DEVELOPER_WALLET) return NextResponse.json({ error: "Missing env DEV_WALLET_ADDRESS" }, { status: 400 });
    if (!METAKEEP_API_KEY) return NextResponse.json({ error: "Missing env METAKEEP_API_KEY" }, { status: 400 });

    // 1) Compile contract
    const { bytecode, abi } = compileContract();

    // constructor arg encoding (string)
    // We will do a simple ABI encoding via ethers-like encoding but avoid full ethers in API route.
    // Since ethers is available, we can import dynamically to keep edge-friendly.
    const { ethers } = await import("ethers");
    const iface = new ethers.Interface(abi);
    const constructorData = iface.encodeDeploy([message]);
    const deploymentData = `0x${bytecode}${constructorData.slice(2)}`;

    // 2) Fetch nonce and gas params from RPC
    const [chainIdHex, nonceHex, gasPriceHex, gasLimitHex] = await Promise.all([
      // eth_chainId
      axios
        .post(ALCHEMY_RPC, { jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] })
        .then((r) => r.data.result),
      // eth_getTransactionCount
      axios
        .post(ALCHEMY_RPC, { jsonrpc: "2.0", id: 2, method: "eth_getTransactionCount", params: [DEVELOPER_WALLET, "latest"] })
        .then((r) => r.data.result),
      // eth_gasPrice
      axios
        .post(ALCHEMY_RPC, { jsonrpc: "2.0", id: 3, method: "eth_gasPrice", params: [] })
        .then((r) => r.data.result),
      // estimate gas for deployment
      axios
        .post(ALCHEMY_RPC, {
          jsonrpc: "2.0",
          id: 4,
          method: "eth_estimateGas",
          params: [
            {
              from: DEVELOPER_WALLET,
              data: deploymentData,
            },
          ],
        })
        .then((r) => r.data.result),
    ]);

    const chainId = Number(chainIdHex);

    // 3) Build unsigned transaction
    // Build EIP-1559 contract creation tx object expected by MetaKeep (omit `to`)
    const tx = {
      chainId: `0x${chainId.toString(16)}`,
      from: DEVELOPER_WALLET,
      data: deploymentData,
      nonce: nonceHex,
      gas: gasLimitHex,
      maxFeePerGas: gasPriceHex,
      maxPriorityFeePerGas: gasPriceHex,
      value: "0x0",
      type: "0x2",
    } as const;

    // 4) Ask MetaKeep to sign
    // Note: Uses API key from env for authorization
    const signHeaders: Record<string, string> = {
      "Content-Type": "application/json",
    };
    signHeaders["x-api-key"] = METAKEEP_API_KEY as string;

    const signResp = await axios.post(
      METAKEEP_SIGN_URL,
      {
        transactionObject: tx,
        reason: "Deploy HelloWorld contract to Sepolia",
      },
      { headers: signHeaders }
    );

    const { status, signedRawTransaction, transactionHash } = signResp.data || {};
    if (status !== "SUCCESS" || !signedRawTransaction) {
      return NextResponse.json({ error: "MetaKeep signing failed", response: signResp.data }, { status: 500 });
    }

    // 5) Broadcast raw transaction
    const sendResp = await axios.post(ALCHEMY_RPC, {
      jsonrpc: "2.0",
      id: 5,
      method: "eth_sendRawTransaction",
      params: [signedRawTransaction],
    });

    const txHash = sendResp.data.result || transactionHash;
    const etherscanUrl = txHash ? `https://sepolia.etherscan.io/tx/${txHash}` : undefined;

    return NextResponse.json({
      ok: true,
      txHash,
      etherscanUrl,
      metaKeepStatus: status,
    });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err?.message || "Unknown error" }, { status: 500 });
  }
}


