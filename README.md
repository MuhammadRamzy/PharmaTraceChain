# Pharmaceutical Anti-Counterfeiting System with Blockchain

## Overview

This repository contains a comprehensive blockchain-based pharmaceutical anti-counterfeiting and traceability system. It provides end-to-end tracking of pharmaceutical products from manufacturing to consumer, with geofencing, QR code authentication, and blockchain verification to combat counterfeit drugs.

### Key Features

- **Blockchain-Based Traceability**: Permissioned blockchain (Hyperledger Fabric) for immutable product records
- **QR Code Authentication**: Unique serial numbers with QR codes for product verification
- **Geofencing**: Location-based verification to ensure products are in authorized facilities
- **Anti-Counterfeiting**: Multi-layer verification including:
  - Serial number validation
  - Location authorization
  - Expiry date checking
  - Recall status verification
  - Tamper detection
  - Authenticity scoring
- **Supply Chain Tracking**: Complete visibility from manufacturing to distribution
- **Quality Assurance**: Lab testing and certification tracking
- **Recall Management**: Batch and serial-level recall capabilities

## Architecture

The system includes:

- **Permissioned blockchain smart contract** (TypeScript chaincode) for pharmaceutical tracking
- **Backend API** (Node.js/Express) with swappable adapters:
  - In-memory adapter (default for quick demo)
  - Fabric adapter (for production blockchain integration)
- **Consumer verification portal** (web) to scan QR codes and verify product authenticity
- **Manufacturing portal** (web) to record manufacturing events and generate serial numbers
- **Distribution tracking** (web) to track products through supply chain
- **Admin dashboard** (web) for monitoring and analytics
- **Fabric logs viewer** for blockchain transaction monitoring
- **IoT/SMS gateway service** (HTTP webhook) for integration with external systems

## Quickstart (Demo Mode: In-Memory)

### Single Command Start (All on Port 4000)

```bash
./start.sh
```

**All services available on port 4000:**
- **Dashboard**: http://localhost:4000/dashboard
- **Consumer Portal**: http://localhost:4000/consumer (QR code verification)
- **Manufacturing Portal**: http://localhost:4000/collectors (manufacturing events)
- **Fabric Logs**: http://localhost:4000/logs (blockchain transactions)
- **API**: http://localhost:4000/api

## API Endpoints

### Manufacturing
- `POST /api/manufacturing` - Record manufacturing event
- `POST /api/manufacturing/product` - Register new product
- `GET /api/manufacturing` - Get all manufacturing events

### Distribution
- `POST /api/distribution` - Record distribution step
- Track products through warehouse, distributor, pharmacy, hospital, retail

### Quality Testing
- `POST /api/quality` - Record quality test results
- Tests include: active ingredient content, impurities, dissolution, sterility, authenticity

### Authentication & Verification
- `POST /api/authentication/verify` - Verify product by QR code/serial number
- `GET /api/authentication/history/:serialNumber` - Get verification history

### QR Codes
- `GET /api/qrcode/serial/:serialNumber.png` - Generate QR code for serial number
- `GET /api/qrcode/batch/:batchId.png` - Generate QR code for batch
- `POST /api/qrcode/verify` - Verify QR code data

### Provenance
- `GET /api/provenance/batch/:batchId` - Get full provenance by batch
- `GET /api/provenance/serial/:serialNumber` - Get full provenance by serial number

### Recalls
- `POST /api/recall` - Create product recall
- `GET /api/recall/batch/:batchId` - Get recalls for a batch

## Environment

- Node >= 18
- Modern browser (for PWA + geolocation)
- Docker (for blockchain network setup)

## Anti-Counterfeiting Features

### 1. Unique Serial Numbers
Each pharmaceutical unit gets a unique serial number that's registered on the blockchain at manufacturing.

### 2. QR Code Authentication
- High-error-correction QR codes for durability
- Cryptographic verification
- Timestamp-based validation

### 3. Geofencing
- Authorized facility locations tracked
- Distribution steps must occur in authorized zones
- Consumer verification can check location

### 4. Multi-Layer Verification
When a product is scanned:
- ✅ Serial number exists in blockchain
- ✅ Product not expired
- ✅ Product not recalled
- ✅ Location is authorized
- ✅ No tampering detected
- ✅ Quality tests passed

### 5. Authenticity Score
Each product gets an authenticity score (0-100) based on:
- Compliance with geofencing rules
- Quality test results
- Expiry status
- Recall status
- Tamper detection
- Verification history

### 6. Recall Management
- Batch-level recalls
- Serial-level recalls (for specific units)
- Severity levels: LOW, MEDIUM, HIGH, CRITICAL
- Active recall checking during verification

## Blockchain Integration (Hyperledger Fabric)

### Current Status
- ✅ **Chaincode** implemented for pharmaceutical tracking
- ✅ **Memory Adapter** working (in-memory storage for demo)
- ⚠️ **Fabric Adapter** stubbed (needs implementation for production)

### Setup Instructions
See `BLOCKCHAIN_WALLET_SETUP.md` for complete blockchain setup guide.

### Quick Setup
1. Install Fabric SDK:
```bash
cd backend-api
npm install fabric-network fabric-ca-client @hyperledger/fabric-gateway
```

2. Set up Fabric network (see `blockchain-network/`)

3. Generate user identities (wallet)

4. Implement `fabricAdapter.ts` (template provided in setup guide)

5. Switch imports from `memoryAdapter` to `fabricAdapter` in route files

## Supply Chain Flow

1. **Product Registration**: Register product details (name, active ingredient, dosage, etc.)
2. **Manufacturing**: Record manufacturing event with batch ID and serial numbers
3. **Quality Testing**: Lab tests verify product quality and authenticity
4. **Distribution**: Track product through warehouse → distributor → pharmacy/hospital
5. **Consumer Verification**: End users scan QR code to verify authenticity
6. **Recall** (if needed): Initiate recall for affected batches/serials

## Security & Privacy Notes

- GPS data and identities are sensitive
- In production, apply:
  - Data minimization
  - Consent flows
  - Encryption at rest and in transit
  - Role-based access controls
  - Audit logging

## Data Models

### ProductInfo
- Product identification (ID, name, active ingredient)
- Dosage form and strength
- Manufacturer details and license
- Batch number, manufacturing date, expiry date

### ManufacturingEvent
- Batch and product information
- Facility location (geofenced)
- Quantity manufactured
- Serial numbers for each unit
- Quality checks

### DistributionStep
- Step type (warehouse, distributor, pharmacy, etc.)
- Facility location and details
- Temperature and humidity tracking
- Authorized personnel

### QualityTest
- Lab information
- Test results (active ingredient, impurities, sterility, etc.)
- Authenticity verification
- Pass/fail status

### AuthenticationEvent
- Serial number and QR code
- Scan location and timestamp
- Verification results
- Counterfeit detection

### RecallEvent
- Batch or serial numbers affected
- Reason and severity
- Status (active, resolved, cancelled)

## Development

### Running Services Separately

For development with hot reload, see individual service directories:
- `backend-api/` - Main API server
- `consumer-portal/` - Consumer verification app
- `collectors-app/` - Manufacturing portal
- `web-dashboard/` - Admin dashboard
- `fabric-logs-viewer/` - Blockchain logs viewer

### Building

```bash
npm run build:all
```

## License

MIT

## Contributing

This is a proof-of-concept system. For production use, additional security, scalability, and compliance features should be implemented.
