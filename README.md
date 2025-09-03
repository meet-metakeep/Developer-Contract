This app deploys a minimal Solidity contract on Sepolia using MetaKeep developer wallet signing.

Quick start

1. Create a `.env` file in the project root with below details:

```
ALCHEMY_SEPOLIA_RPC_URL=YOUR_ALCHEMY_SEPOLIA_RPC
METAKEEP_SIGN_URL=https://api.metakeep.xyz/v2/app/sign/transaction
DEV_WALLET_ADDRESS=YOUR_DEV_WALLET_ADDRESS
METAKEEP_API_KEY=YOUR_METAKEEP_API_KEY
```

2. Install dependencies and run:

```
npm i
npm run dev
```

Open http://localhost:3000 and click Deploy.

Notes

- Contract: `HelloWorld` with constructor(string message) and `setMessage`.
- Signing happens server-side via MetaKeep API; transaction is broadcast via Alchemy Sepolia RPC.