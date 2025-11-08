# How to Run the Pharmaceutical Anti-Counterfeiting System

## Quick Start

### Option 1: Single Command (Recommended)

Simply run the start script:

```bash
./start.sh
```

This will:
1. Check Node.js version (requires >= 18)
2. Install dependencies for all services
3. Build all frontend applications
4. Check if port 4000 is available
5. Start the unified server on port 4000

**Note:** If port 4000 is already in use, the script will:
- Warn you about the conflict
- Ask if you want to stop the existing server
- Or you can stop it manually first: `./stop.sh`

### Option 2: Manual Start

If you prefer to start services manually:

#### Step 1: Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend-api
npm install
cd ..

# Install frontend dependencies
cd consumer-portal && npm install && cd ..
cd collectors-app && npm install && cd ..
cd web-dashboard && npm install && cd ..
cd fabric-logs-viewer && npm install && cd ..
```

#### Step 2: Build Frontend Applications

```bash
cd consumer-portal && npm run build && cd ..
cd collectors-app && npm run build && cd ..
cd web-dashboard && npm run build && cd ..
cd fabric-logs-viewer && npm run build && cd ..
```

#### Step 3: Start the Backend Server

```bash
cd backend-api
npm run dev
```

## Accessing the Application

Once the server is running, all services are available on **port 4000**:

### Web Interfaces

- **Dashboard**: http://localhost:4000/dashboard
  - Admin dashboard for monitoring and analytics
  
- **Consumer Portal**: http://localhost:4000/consumer
  - QR code verification for consumers
  - Product authenticity checking
  
- **Manufacturing Portal**: http://localhost:4000/collectors
  - Record manufacturing events
  - Generate serial numbers
  - Register products
  
- **Fabric Logs Viewer**: http://localhost:4000/logs
  - View blockchain transactions
  - Monitor supply chain events

### API Endpoints

- **Health Check**: http://localhost:4000/health
- **API Base**: http://localhost:4000/api

### API Documentation

#### Manufacturing
- `POST /api/manufacturing` - Record manufacturing event
- `POST /api/manufacturing/product` - Register new product
- `GET /api/manufacturing` - Get all manufacturing events

#### Distribution
- `POST /api/distribution` - Record distribution step

#### Quality Testing
- `POST /api/quality` - Record quality test results

#### Authentication & Verification
- `POST /api/authentication/verify` - Verify product by QR code/serial number
- `GET /api/authentication/history/:serialNumber` - Get verification history

#### QR Codes
- `GET /api/qrcode/serial/:serialNumber.png` - Generate QR code for serial number
- `GET /api/qrcode/batch/:batchId.png` - Generate QR code for batch
- `POST /api/qrcode/verify` - Verify QR code data

#### Provenance
- `GET /api/provenance/batch/:batchId` - Get full provenance by batch
- `GET /api/provenance/serial/:serialNumber` - Get full provenance by serial number

#### Recalls
- `POST /api/recall` - Create product recall
- `GET /api/recall/batch/:batchId` - Get recalls for a batch

#### Dashboard
- `GET /api/dashboard/batches` - Get all batches
- `GET /api/dashboard/events` - Get all manufacturing events
- `GET /api/dashboard/stats` - Get statistics

## Testing the Application

### 1. Register a Product

```bash
curl -X POST http://localhost:4000/api/manufacturing/product \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "PROD-001",
    "productName": "Paracetamol 500mg Tablets",
    "activeIngredient": "Paracetamol",
    "dosageForm": "TABLET",
    "strength": "500mg",
    "manufacturerId": "MFG-001",
    "manufacturerName": "Pharma Corp",
    "manufacturingLicense": "LIC-12345",
    "expiryDate": "2026-12-31T00:00:00Z",
    "batchNumber": "BATCH-001",
    "mfgDate": "2024-01-15T00:00:00Z"
  }'
```

### 2. Record Manufacturing Event

```bash
curl -X POST http://localhost:4000/api/manufacturing \
  -H "Content-Type: application/json" \
  -d '{
    "batchId": "BATCH-001",
    "productId": "PROD-001",
    "productName": "Paracetamol 500mg Tablets",
    "manufacturerId": "MFG-001",
    "manufacturerName": "Pharma Corp",
    "facilityId": "FAC-001",
    "facilityLocation": {"lat": 28.6139, "lng": 77.2090},
    "timestamp": "2024-01-15T10:00:00Z",
    "quantity": 1000,
    "serialNumbers": ["SN-001", "SN-002", "SN-003"],
    "qualityChecks": {
      "passed": true,
      "checkedBy": "QA-001",
      "notes": "All quality checks passed"
    }
  }'
```

### 3. Verify a Product

```bash
curl -X POST http://localhost:4000/api/authentication/verify \
  -H "Content-Type: application/json" \
  -d '{
    "serialNumber": "SN-001",
    "qrCode": "SN-001",
    "scannedLocation": {"lat": 18.5204, "lng": 73.8567}
  }'
```

### 4. Get Product Provenance

```bash
# By batch ID
curl http://localhost:4000/api/provenance/batch/BATCH-001

# By serial number
curl http://localhost:4000/api/provenance/serial/SN-001
```

### 5. Generate QR Code

```bash
# For serial number
curl http://localhost:4000/api/qrcode/serial/SN-001.png -o qrcode.png

# For batch
curl http://localhost:4000/api/qrcode/batch/BATCH-001.png -o batch-qrcode.png
```

## Stopping the Server

Press `Ctrl+C` in the terminal where the server is running, or:

```bash
# Find the process
lsof -i :4000

# Kill the process (replace PID with actual process ID)
kill <PID>
```

## Troubleshooting

### Port Already in Use

If port 4000 is already in use, you have several options:

**Option 1: Stop the existing server**
```bash
./stop.sh
./start.sh
```

**Option 2: Use a different port**
```bash
PORT=4001 ./start.sh
```

**Option 3: Manual kill**
```bash
# Find what's using the port
lsof -i :4000

# Kill the process
kill $(lsof -t -i:4000)
```

### Dependencies Not Installed

If you get module not found errors:

```bash
# Reinstall all dependencies
./start.sh
```

### Build Errors

If frontend builds fail:

```bash
# Clean and rebuild
cd consumer-portal && rm -rf node_modules dist && npm install && npm run build && cd ..
cd collectors-app && rm -rf node_modules dist && npm install && npm run build && cd ..
cd web-dashboard && rm -rf node_modules dist && npm install && npm run build && cd ..
cd fabric-logs-viewer && rm -rf node_modules dist && npm install && npm run build && cd ..
```

### TypeScript Compilation Errors

If you get TypeScript errors:

```bash
cd backend-api
npm run build:backend
```

## Development Mode

For development with hot reload:

```bash
# Backend only
cd backend-api
npm run dev

# Frontend development (in separate terminals)
cd consumer-portal && npm run dev
cd collectors-app && npm run dev
cd web-dashboard && npm run dev
```

## Production Build

For production:

```bash
# Build backend
cd backend-api
npm run build
npm start

# Frontends are already built and served from backend-api/public/
```

## Environment Variables

You can configure the server using environment variables:

```bash
export PORT=4000
export NODE_ENV=production
cd backend-api && npm run dev
```

## Next Steps

1. **Test the API**: Use the curl examples above to test the endpoints
2. **Access Web Interfaces**: Open the URLs in your browser
3. **Set Up Blockchain**: See `BLOCKCHAIN_WALLET_SETUP.md` for Hyperledger Fabric setup
4. **Customize**: Modify the code to fit your specific requirements

## Support

For issues or questions:
- Check the README.md for architecture details
- Review BLOCKCHAIN_WALLET_SETUP.md for blockchain configuration
- Check the API responses for error messages

