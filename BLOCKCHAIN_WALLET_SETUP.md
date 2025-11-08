# Hyperledger Fabric Wallet Setup Guide

## Overview

This project uses **Hyperledger Fabric** as the blockchain platform. Unlike public blockchains (like Ethereum), Hyperledger Fabric uses a **permissioned blockchain** model with a **wallet system** for managing user identities.

### Important: Fabric Wallet vs Cryptocurrency Wallet

**Hyperledger Fabric Wallet** is NOT a cryptocurrency wallet. It's a file-based system that stores:
- **User identities** (certificates and private keys)
- **Organization membership** information
- **Authentication credentials** for interacting with the Fabric network

This is used for **authentication and authorization** on the permissioned blockchain network, not for managing cryptocurrency.

## Current Status

- ✅ **Chaincode** (smart contract) is implemented in `chaincode/src/index.ts`
- ✅ **Memory Adapter** is working (in-memory storage for demo)
- ❌ **Fabric Adapter** is stubbed and needs implementation
- ❌ **Fabric Network** needs to be set up
- ❌ **Wallet** needs to be configured

## Architecture

The project uses a **swappable adapter pattern**:
- **`memoryAdapter.ts`** - Currently active (in-memory storage, no blockchain)
- **`fabricAdapter.ts`** - Stub that needs implementation (connects to Fabric network)

To switch to blockchain mode, you need to:
1. Set up the Fabric network
2. Generate user identities (wallet)
3. Implement the `fabricAdapter.ts`
4. Switch the import in route files from `memoryAdapter` to `fabricAdapter`

## Step-by-Step Setup

### Prerequisites

1. **Docker and Docker Compose** (for running Fabric network)
2. **Node.js >= 18** (already installed)
3. **Hyperledger Fabric binaries** (for generating crypto material)

### Step 1: Install Hyperledger Fabric SDK

The backend needs the Fabric SDK to connect to the network:

```bash
cd backend-api
npm install fabric-network fabric-ca-client @hyperledger/fabric-gateway
```

### Step 2: Set Up Fabric Network

The project includes a reference setup in `blockchain-network/`:

```bash
cd blockchain-network
```

**Option A: Use Fabric Test Network (Recommended)**

1. Clone Fabric samples:
```bash
git clone https://github.com/hyperledger/fabric-samples.git
cd fabric-samples/test-network
```

2. Start the network:
```bash
./network.sh up createChannel -c mychannel
```

3. Deploy chaincode:
```bash
./network.sh deployCC -ccn traceability -ccp ../../SIH/chaincode -ccl typescript
```

**Option B: Use Custom Network (Advanced)**

Follow the reference in `blockchain-network/README.md` to set up a custom network with organizations:
- FarmersCoop
- WildCollectors
- TestingLabs
- ProcessingFacilities
- Manufacturers

### Step 3: Generate User Identities (Wallet)

Hyperledger Fabric uses a **wallet** to store user identities. The wallet is typically a directory containing:
- User certificates (`.pem` files)
- Private keys (`.key` files)
- MSP (Membership Service Provider) configuration

#### Using Fabric Test Network:

1. **Enroll Admin User:**
```bash
cd fabric-samples/test-network
export PATH=${PWD}/../bin:$PATH
export FABRIC_CFG_PATH=$PWD/../config/

# Enroll Org1 Admin
export CORE_PEER_LOCALMSPID="Org1MSP"
export CORE_PEER_MSPCONFIGPATH=${PWD}/organizations/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp
export CORE_PEER_TLS_ROOTCERT_FILE=${PWD}/organizations/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt
export CORE_PEER_ADDRESS=localhost:7051
```

2. **Create Wallet Directory:**
```bash
mkdir -p backend-api/wallet
```

3. **Copy Identity to Wallet:**
```bash
# Copy admin identity
cp -r fabric-samples/test-network/organizations/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp/* backend-api/wallet/admin/
```

4. **Enroll Application User:**
You'll need to enroll a user through the CA (Certificate Authority). This typically involves:
- Connecting to the CA
- Registering a new user
- Enrolling the user (getting certificate and key)
- Storing in wallet

### Step 4: Implement Fabric Adapter

Update `backend-api/src/adapters/fabricAdapter.ts`:

```typescript
import { Gateway, Wallets, Network, Contract } from 'fabric-network';
import * as FabricCAServices from 'fabric-ca-client';
import * as path from 'path';
import * as fs from 'fs';
import { CollectionEvent, ProcessingStep, QualityTest, Provenance } from '../models/types.js';

// Wallet path
const WALLET_PATH = path.join(process.cwd(), 'wallet');
const CONNECTION_PROFILE_PATH = path.join(process.cwd(), 'connection-profile.json');

async function getContract(): Promise<Contract> {
  // Load connection profile
  const connectionProfile = JSON.parse(fs.readFileSync(CONNECTION_PROFILE_PATH, 'utf8'));
  
  // Create wallet
  const wallet = await Wallets.newFileSystemWallet(WALLET_PATH);
  
  // Check if user exists in wallet
  const identity = await wallet.get('admin'); // or your app user
  if (!identity) {
    throw new Error('Admin identity not found in wallet');
  }
  
  // Create gateway and connect
  const gateway = new Gateway();
  await gateway.connect(connectionProfile, {
    wallet,
    identity: 'admin',
    discovery: { enabled: true, asLocalhost: true }
  });
  
  // Get network and contract
  const network = await gateway.getNetwork('mychannel'); // your channel name
  const contract = network.getContract('traceability'); // your chaincode name
  
  return contract;
}

export const adapter = {
  async addCollectionEvent(evt: CollectionEvent) {
    const contract = await getContract();
    await contract.submitTransaction('addCollectionEvent', JSON.stringify(evt));
  },
  
  async addProcessingStep(step: ProcessingStep) {
    const contract = await getContract();
    await contract.submitTransaction('addProcessingStep', JSON.stringify(step));
  },
  
  async addQualityTest(q: QualityTest) {
    const contract = await getContract();
    await contract.submitTransaction('addQualityTest', JSON.stringify(q));
  },
  
  async getProvenance(batchId: string): Promise<Provenance> {
    const contract = await getContract();
    const result = await contract.evaluateTransaction('getProvenance', batchId);
    return JSON.parse(result.toString());
  },
};

export type FabricAdapter = typeof adapter;
```

### Step 5: Create Connection Profile

Create `backend-api/connection-profile.json`:

```json
{
  "name": "test-network-org1",
  "version": "1.0.0",
  "client": {
    "organization": "Org1",
    "connection": {
      "timeout": {
        "peer": {
          "endorser": "300"
        }
      }
    }
  },
  "organizations": {
    "Org1": {
      "mspid": "Org1MSP",
      "peers": [
        "peer0.org1.example.com"
      ],
      "certificateAuthorities": [
        "ca.org1.example.com"
      ]
    }
  },
  "orderers": {
    "orderer.example.com": {
      "url": "grpc://localhost:7050"
    }
  },
  "peers": {
    "peer0.org1.example.com": {
      "url": "grpc://localhost:7051"
    }
  },
  "certificateAuthorities": {
    "ca.org1.example.com": {
      "url": "https://localhost:7054",
      "caName": "ca.org1.example.com",
      "tlsCACerts": {
        "pem": ["<path to CA cert>"]
      },
      "httpOptions": {
        "verify": false
      }
    }
  }
}
```

### Step 6: Switch to Fabric Adapter

Update route files to use `fabricAdapter` instead of `memoryAdapter`:

**In `backend-api/src/routes/collection.ts`:**
```typescript
// Change from:
import { adapter } from '../adapters/memoryAdapter.js';

// To:
import { adapter } from '../adapters/fabricAdapter.js';
```

Repeat for:
- `processing.ts`
- `quality.ts`
- `provenance.ts`
- `dashboard.ts`
- `fabric-logs.ts`

## Wallet Structure

A typical Fabric wallet directory structure:

```
wallet/
├── admin/
│   ├── admin-cert.pem          # User certificate
│   ├── admin-key.pem           # Private key
│   └── msp/                    # MSP configuration
│       ├── config.yaml
│       ├── cacerts/
│       └── admincerts/
└── appuser/
    ├── appuser-cert.pem
    ├── appuser-key.pem
    └── msp/
```

## Environment Variables

Create `.env` file in `backend-api/`:

```env
FABRIC_WALLET_PATH=./wallet
FABRIC_CONNECTION_PROFILE=./connection-profile.json
FABRIC_USER_IDENTITY=admin
FABRIC_CHANNEL_NAME=mychannel
FABRIC_CHAINCODE_NAME=traceability
```

## Testing the Setup

1. **Verify wallet exists:**
```bash
ls -la backend-api/wallet/
```

2. **Test connection:**
```bash
cd backend-api
npm run dev
```

3. **Check logs** for connection errors

## Troubleshooting

### Common Issues:

1. **"Identity not found in wallet"**
   - Ensure wallet directory exists
   - Verify identity files are in correct location
   - Check identity name matches what you're using in code

2. **"Connection refused"**
   - Ensure Fabric network is running
   - Check connection profile URLs match network ports
   - Verify Docker containers are up: `docker ps`

3. **"Channel not found"**
   - Verify channel name matches what was created
   - Check if chaincode is installed and committed

## Additional Resources

- [Hyperledger Fabric Documentation](https://hyperledger-fabric.readthedocs.io/)
- [Fabric Gateway SDK](https://hyperledger.github.io/fabric-gateway/)
- [Fabric Test Network](https://hyperledger-fabric.readthedocs.io/en/latest/test_network.html)

## Current Demo Mode

The project is currently running in **demo mode** using the `memoryAdapter`, which stores data in memory (not on blockchain). To enable blockchain functionality, follow the steps above to set up the Fabric network and wallet.

