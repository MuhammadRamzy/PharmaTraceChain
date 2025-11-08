import {
  ManufacturingEvent,
  DistributionStep,
  QualityTest,
  AuthenticationEvent,
  RecallEvent,
  Provenance,
  ProductInfo,
  GeoPoint,
} from '../models/types.js';

class MemoryStore {
  manufacturingEvents: Map<string, ManufacturingEvent> = new Map();
  distributionSteps: Map<string, DistributionStep> = new Map();
  qualityTests: Map<string, QualityTest> = new Map();
  authenticationEvents: Map<string, AuthenticationEvent> = new Map();
  recallEvents: Map<string, RecallEvent> = new Map();
  products: Map<string, ProductInfo> = new Map();
  serialNumberToBatch: Map<string, string> = new Map();
  serialNumberScans: Map<string, number> = new Map(); // track scan count per serial
  serialNumberStatus: Map<string, { status: string; batchId: string; timestamp: string; facilityId?: string; facilityName?: string }> = new Map(); // track serial number status

  getByBatch<T extends { batchId: string }>(store: Map<string, T>, batchId: string): T[] {
    return [...store.values()].filter((v) => v.batchId === batchId);
  }

  getBySerialNumber<T extends { serialNumber?: string }>(store: Map<string, T>, serialNumber: string): T[] {
    return [...store.values()].filter((v) => v.serialNumber === serialNumber);
  }
}

const db = new MemoryStore();

// Authorized facility locations (geofencing)
const authorizedFacilities: Array<{ id: string; name: string; location: GeoPoint; radius: number }> = [
  { id: 'mfg-001', name: 'Pharma Manufacturing Plant A', location: { lat: 28.6139, lng: 77.2090 }, radius: 0.5 }, // Delhi
  { id: 'wh-001', name: 'Central Warehouse', location: { lat: 19.0760, lng: 72.8777 }, radius: 1.0 }, // Mumbai
  { id: 'dist-001', name: 'Regional Distributor', location: { lat: 12.9716, lng: 77.5946 }, radius: 0.5 }, // Bangalore
  { id: 'pharm-001', name: 'City Pharmacy', location: { lat: 18.5204, lng: 73.8567 }, radius: 0.1 }, // Pune
];

function isWithinAuthorizedZone(gps: GeoPoint, facilityType: string): boolean {
  // Check if location is within any authorized facility
  for (const facility of authorizedFacilities) {
    const distance = calculateDistance(gps, facility.location);
    if (distance <= facility.radius) {
      return true;
    }
  }
  // Fallback: Check if within India bounds (for general validation)
  const inLat = gps.lat >= 6 && gps.lat <= 38;
  const inLng = gps.lng >= 68 && gps.lng <= 98;
  return inLat && inLng;
}

/**
 * Detect geo-fencing anomalies (Industry Standard: Anomaly detection)
 * Detects suspicious movement patterns (>1000 km in <24 hours or speed >1000 km/h)
 */
function detectGeoFencingAnomaly(serialNumber: string, newLocation: GeoPoint, timestamp: string): void {
  const prevSteps = db.getBySerialNumber(db.distributionSteps, serialNumber);
  if (prevSteps.length === 0) return; // No previous steps, no anomaly
  
  // Sort by timestamp descending to get the most recent step
  const sortedSteps = prevSteps.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const lastStep = sortedSteps[0];
  
  const distance = calculateDistance(lastStep.facilityLocation, newLocation);
  const timeDiff = new Date(timestamp).getTime() - new Date(lastStep.timestamp).getTime();
  const hoursDiff = timeDiff / (1000 * 60 * 60);
  
  // Industry Standard: Detect suspicious movement (>1000 km in <24 hours)
  if (distance > 1000 && hoursDiff < 24) {
    throw new Error(`GEO-FENCING ANOMALY: Product moved ${distance.toFixed(2)} km in ${hoursDiff.toFixed(2)} hours. Possible tampering or unauthorized transport.`);
  }
  
  // Detect impossible movement (speed > 1000 km/h)
  if (hoursDiff > 0 && distance / hoursDiff > 1000) {
    throw new Error(`GEO-FENCING ANOMALY: Impossible movement speed detected. Distance: ${distance.toFixed(2)} km, Time: ${hoursDiff.toFixed(2)} hours`);
  }
}

function calculateDistance(point1: GeoPoint, point2: GeoPoint): number {
  // Haversine formula for distance in km
  const R = 6371; // Earth radius in km
  const dLat = ((point2.lat - point1.lat) * Math.PI) / 180;
  const dLon = ((point2.lng - point1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((point1.lat * Math.PI) / 180) *
      Math.cos((point2.lat * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function isNotExpired(expiryDate: string): boolean {
  return new Date(expiryDate) > new Date();
}

function calculateAuthenticityScore(provenance: Provenance): number {
  let score = 100;

  // Deduct points for compliance failures
  if (!provenance.compliance.geoFenceOk) score -= 20;
  if (!provenance.compliance.qualityOk) score -= 30;
  if (!provenance.compliance.notExpired) score -= 25;
  if (!provenance.compliance.notRecalled) score -= 30;
  if (!provenance.compliance.tamperFree) score -= 20;
  if (!provenance.compliance.authentic) score -= 40;

  // Deduct for multiple scans (potential tampering)
  if (provenance.serialNumber) {
    const scanCount = db.serialNumberScans.get(provenance.serialNumber) || 0;
    if (scanCount > 5) score -= 10; // suspicious if scanned too many times
  }

  return Math.max(0, score);
}

export const adapter = {
  async addManufacturingEvent(evt: ManufacturingEvent) {
    // Validate geofencing for manufacturing
    if (!isWithinAuthorizedZone(evt.facilityLocation, 'MANUFACTURING')) {
      throw new Error(`GEO-FENCING VIOLATION: Manufacturing location (${evt.facilityLocation.lat}, ${evt.facilityLocation.lng}) is not within authorized manufacturing zone`);
    }
    
    // Validate quality checks
    if (!evt.qualityChecks.passed) {
      throw new Error('Quality check failed: Product does not meet standards');
    }
    
    // Check for duplicate serial numbers (counterfeiting detection)
    for (const serial of evt.serialNumbers) {
      if (db.serialNumberToBatch.has(serial)) {
        throw new Error(`COUNTERFEIT DETECTED: Duplicate serial number ${serial} detected`);
      }
    }
    
    // Validate serial number format (GS1 standard)
    for (const serial of evt.serialNumbers) {
      if (!serial.startsWith(evt.batchId)) {
        throw new Error(`Invalid serial number format: ${serial} does not match batch ${evt.batchId}`);
      }
      if (serial.length < 10 || serial.length > 50) {
        throw new Error(`Invalid serial number format: ${serial} length is invalid (must be 10-50 characters)`);
      }
      if (!/^[A-Z0-9-]+$/.test(serial)) {
        throw new Error(`Invalid serial number format: ${serial} contains invalid characters`);
      }
    }
    
    // Validate quantity
    if (evt.quantity <= 0 || evt.quantity > 1000000) {
      throw new Error('Invalid quantity: Must be between 1 and 1,000,000 units');
    }
    
    if (evt.serialNumbers.length !== evt.quantity) {
      throw new Error(`Serial number count (${evt.serialNumbers.length}) does not match quantity (${evt.quantity})`);
    }
    
    db.manufacturingEvents.set(evt.id, evt);
    // Map serial numbers to batch and set initial status (matches chaincode serial:status:${serialNumber})
    evt.serialNumbers.forEach((sn) => {
      db.serialNumberToBatch.set(sn, evt.batchId);
      // Set initial status to MANUFACTURED (matches chaincode behavior)
      db.serialNumberStatus.set(sn, {
        status: 'MANUFACTURED',
        batchId: evt.batchId,
        timestamp: evt.timestamp,
        facilityId: evt.facilityId,
      });
    });
  },

  async addDistributionStep(step: DistributionStep) {
    // STEP 1: Validate input data (EXACTLY as chaincode does)
    // This matches chaincode.validateDistributionStep()
    if (!step.batchId || step.batchId.trim().length === 0) {
      throw new Error('Batch ID is required');
    }
    if (!step.stepType || !['WAREHOUSE', 'DISTRIBUTOR', 'PHARMACY', 'HOSPITAL', 'RETAIL'].includes(step.stepType)) {
      throw new Error('Invalid step type');
    }
    if (!step.facilityLocation || typeof step.facilityLocation.lat !== 'number' || typeof step.facilityLocation.lng !== 'number') {
      throw new Error('Valid facility location is required');
    }
    if (!step.authorizedPerson || step.authorizedPerson.trim().length === 0) {
      throw new Error('Authorized person is required');
    }
    
    // STEP 2: Verify product exists (Industry Standard: Product validation)
    // This matches chaincode logic - verify BEFORE geofencing
    if (step.serialNumber) {
      const batchId = db.serialNumberToBatch.get(step.serialNumber);
      if (!batchId) {
        throw new Error(`COUNTERFEIT: Serial number ${step.serialNumber} does not exist`);
      }
      // Ensure serial number matches the batch ID provided
      if (batchId !== step.batchId) {
        throw new Error(`COUNTERFEIT: Serial number ${step.serialNumber} belongs to batch ${batchId}, not ${step.batchId}`);
      }
    } else {
      // Verify batch exists
      const manufacturingEvents = db.getByBatch(db.manufacturingEvents, step.batchId);
      if (manufacturingEvents.length === 0) {
        throw new Error(`Batch ${step.batchId} does not exist`);
      }
    }
    
    // STEP 3: Geo-fencing validation based on step type
    // This matches chaincode.assertGeoFence()
    if (!isWithinAuthorizedZone(step.facilityLocation, step.stepType)) {
      throw new Error(`GEO-FENCING VIOLATION: Location (${step.facilityLocation.lat}, ${step.facilityLocation.lng}) is not within authorized ${step.stepType} zone`);
    }
    
    // STEP 4: Detect geo-fencing anomalies (Industry Standard: Anomaly detection)
    // This matches chaincode.detectGeoFencingAnomaly()
    if (step.serialNumber) {
      detectGeoFencingAnomaly(step.serialNumber, step.facilityLocation, step.timestamp);
    }
    
    // STEP 5: Validate temperature and humidity (Industry Standard: Storage condition monitoring)
    // This matches chaincode QUALITY_THRESHOLDS
    const QUALITY_THRESHOLDS = {
      TEMPERATURE_MIN: -20,
      TEMPERATURE_MAX: 40,
      HUMIDITY_MAX: 75,
    };
    
    if (step.temperature !== undefined) {
      if (step.temperature < QUALITY_THRESHOLDS.TEMPERATURE_MIN || step.temperature > QUALITY_THRESHOLDS.TEMPERATURE_MAX) {
        throw new Error(`Temperature anomaly: ${step.temperature}°C outside safe range (${QUALITY_THRESHOLDS.TEMPERATURE_MIN}°C to ${QUALITY_THRESHOLDS.TEMPERATURE_MAX}°C)`);
      }
    }
    
    if (step.humidity !== undefined) {
      if (step.humidity > QUALITY_THRESHOLDS.HUMIDITY_MAX) {
        throw new Error(`Humidity anomaly: ${step.humidity}% exceeds maximum (${QUALITY_THRESHOLDS.HUMIDITY_MAX}%)`);
      }
    }
    
    // STEP 6: Store distribution step (matches chaincode storage)
    db.distributionSteps.set(step.id, step);
    
    // STEP 7: Update serial number status (matches chaincode serial:status update)
    if (step.serialNumber) {
      // Track serial number status for provenance queries (matches chaincode's serial:status:${serialNumber})
      const serialStatus = {
        status: step.stepType,
        batchId: step.batchId,
        timestamp: step.timestamp,
        facilityId: step.facilityId,
        facilityName: step.facilityName,
      };
      db.serialNumberStatus.set(step.serialNumber, serialStatus);
    }
  },

  async addQualityTest(q: QualityTest) {
    db.qualityTests.set(q.id, q);
  },

  async addAuthenticationEvent(auth: AuthenticationEvent) {
    db.authenticationEvents.set(auth.id, auth);
    // Track scan count
    const currentCount = db.serialNumberScans.get(auth.serialNumber) || 0;
    db.serialNumberScans.set(auth.serialNumber, currentCount + 1);
  },

  async addRecallEvent(recall: RecallEvent) {
    db.recallEvents.set(recall.id, recall);
  },

  async addProduct(product: ProductInfo) {
    db.products.set(product.productId, product);
  },

  async getAllBatches(): Promise<string[]> {
    const batches = new Set<string>();
    db.manufacturingEvents.forEach((evt) => batches.add(evt.batchId));
    db.distributionSteps.forEach((step) => batches.add(step.batchId));
    db.qualityTests.forEach((test) => batches.add(test.batchId));
    return Array.from(batches);
  },

  async getAllManufacturingEvents(): Promise<ManufacturingEvent[]> {
    return Array.from(db.manufacturingEvents.values()).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },

  async getAllDistributionSteps(): Promise<DistributionStep[]> {
    return Array.from(db.distributionSteps.values()).sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },

  async getProductBySerialNumber(serialNumber: string): Promise<ProductInfo | null> {
    const batchId = db.serialNumberToBatch.get(serialNumber);
    if (!batchId) return null;

    const manufacturingEvent = [...db.manufacturingEvents.values()].find((evt) => evt.batchId === batchId);
    if (!manufacturingEvent) return null;

    const product = db.products.get(manufacturingEvent.productId);
    return product || null;
  },

  async getProvenance(batchId: string, serialNumber?: string): Promise<Provenance> {
    const manufacturingEvents = db.getByBatch(db.manufacturingEvents, batchId).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    
    // Get distribution steps: include both serial-specific AND batch-level steps
    const serialSpecificSteps = serialNumber
      ? db.getBySerialNumber(db.distributionSteps, serialNumber)
      : [];
    const batchLevelSteps = db.getByBatch(db.distributionSteps, batchId);
    
    // Combine and deduplicate (serial-specific steps take priority)
    const allStepsMap = new Map<string, DistributionStep>();
    // First add batch-level steps
    batchLevelSteps.forEach(step => {
      allStepsMap.set(step.id, step);
    });
    // Then add/override with serial-specific steps
    serialSpecificSteps.forEach(step => {
      allStepsMap.set(step.id, step);
    });
    
    const distributionSteps = Array.from(allStepsMap.values()).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const qualityTests = serialNumber
      ? db.getBySerialNumber(db.qualityTests, serialNumber).sort((a, b) => a.timestamp.localeCompare(b.timestamp))
      : db.getByBatch(db.qualityTests, batchId).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const authenticationEvents = serialNumber
      ? db.getBySerialNumber(db.authenticationEvents, serialNumber).sort((a, b) => a.timestamp.localeCompare(b.timestamp))
      : [];
    const recallEvents = db.getByBatch(db.recallEvents, batchId).filter((r) => r.status === 'ACTIVE');

    // Get product info
    const productInfo =
      manufacturingEvents.length > 0
        ? db.products.get(manufacturingEvents[0].productId) || {
            productId: manufacturingEvents[0].productId,
            productName: manufacturingEvents[0].productName,
            activeIngredient: 'Unknown',
            dosageForm: 'Unknown',
            strength: 'Unknown',
            manufacturerId: manufacturingEvents[0].manufacturerId,
            manufacturerName: manufacturingEvents[0].manufacturerName,
            manufacturingLicense: 'Unknown',
            expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            batchNumber: batchId,
            mfgDate: manufacturingEvents[0].timestamp,
          }
        : ({} as ProductInfo);

    // Compliance checks
    const geoFenceOk = distributionSteps.every((step) => isWithinAuthorizedZone(step.facilityLocation, step.stepType));
    const qualityOk = qualityTests.every((q) => q.passed);
    const notExpired = productInfo.expiryDate ? isNotExpired(productInfo.expiryDate) : true;
    const notRecalled = recallEvents.length === 0;
    const tamperFree = authenticationEvents.length === 0 || authenticationEvents.every((a) => !a.verificationResult.tamperDetected);
    const authentic =
      authenticationEvents.length > 0
        ? authenticationEvents[authenticationEvents.length - 1].isValid && !authenticationEvents[authenticationEvents.length - 1].isCounterfeit
        : true;

    const compliance = {
      geoFenceOk,
      qualityOk,
      notExpired,
      notRecalled,
      tamperFree,
      authentic,
    };

    const provenance: Provenance = {
      batchId,
      serialNumber,
      productInfo,
      manufacturingEvents,
      distributionSteps,
      qualityTests,
      authenticationEvents,
      recallEvents,
      compliance,
      authenticityScore: 0, // will be calculated
    };

    provenance.authenticityScore = calculateAuthenticityScore(provenance);

    return provenance;
  },

  async verifySerialNumber(serialNumber: string, scannedLocation?: GeoPoint): Promise<AuthenticationEvent | null> {
    const batchId = db.serialNumberToBatch.get(serialNumber);
    if (!batchId) {
      return {
        id: `auth-${Date.now()}`,
        serialNumber,
        qrCode: serialNumber,
        scannedLocation,
        timestamp: new Date().toISOString(),
        isValid: false,
        isCounterfeit: true,
        verificationResult: {
          productExists: false,
          serialNumberValid: false,
          locationAuthorized: false,
          notExpired: false,
          notRecalled: false,
          tamperDetected: false,
        },
        previousScans: db.serialNumberScans.get(serialNumber) || 0,
      };
    }

    const provenance = await this.getProvenance(batchId, serialNumber);
    const scanCount = db.serialNumberScans.get(serialNumber) || 0;

    const locationAuthorized = scannedLocation ? isWithinAuthorizedZone(scannedLocation, 'PHARMACY') : true;

    const isValid =
      provenance.compliance.authentic &&
      provenance.compliance.notExpired &&
      provenance.compliance.notRecalled &&
      provenance.compliance.tamperFree &&
      locationAuthorized;

    const isCounterfeit = !provenance.compliance.authentic || provenance.authenticityScore < 50;

    const tamperDetected = scanCount > 10; // suspicious if scanned too many times

    return {
      id: `auth-${Date.now()}`,
      serialNumber,
      qrCode: serialNumber,
      scannedLocation,
      timestamp: new Date().toISOString(),
      isValid,
      isCounterfeit,
      verificationResult: {
        productExists: true,
        serialNumberValid: true,
        locationAuthorized,
        notExpired: provenance.compliance.notExpired,
        notRecalled: provenance.compliance.notRecalled,
        tamperDetected,
      },
      previousScans: scanCount,
    };
  },

  // Helper method to get batch ID by serial number (matches chaincode logic)
  async getBatchIdBySerialNumber(serialNumber: string): Promise<string | null> {
    const batchId = db.serialNumberToBatch.get(serialNumber);
    return batchId || null;
  },

  // Helper method to get serial status (matches chaincode serial:status:${serialNumber})
  async getSerialStatus(serialNumber: string): Promise<{ status: string; batchId: string; timestamp: string; facilityId?: string; facilityName?: string } | null> {
    const status = db.serialNumberStatus.get(serialNumber);
    if (status) {
      return status;
    }
    // If no distribution status, check if it was manufactured
    const batchId = db.serialNumberToBatch.get(serialNumber);
    if (batchId) {
      const manufacturingEvent = [...db.manufacturingEvents.values()].find(e => e.batchId === batchId);
      if (manufacturingEvent) {
        return {
          status: 'MANUFACTURED',
          batchId,
          timestamp: manufacturingEvent.timestamp,
        };
      }
    }
    return null;
  },
};

export type MemoryAdapter = typeof adapter;
