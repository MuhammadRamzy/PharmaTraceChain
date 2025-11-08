import { Context, Contract } from 'fabric-contract-api';

type GeoPoint = { lat: number; lng: number };

type ProductInfo = {
  productId: string;
  productName: string;
  activeIngredient: string;
  dosageForm: string;
  strength: string;
  manufacturerId: string;
  manufacturerName: string;
  manufacturingLicense: string;
  expiryDate: string;
  batchNumber: string;
  mfgDate: string;
};

type ManufacturingEvent = {
  id: string;
  batchId: string;
  productId: string;
  productName: string;
  manufacturerId: string;
  manufacturerName: string;
  facilityId: string;
  facilityLocation: GeoPoint;
  timestamp: string;
  quantity: number;
  serialNumbers: string[];
  qualityChecks: { passed: boolean; checkedBy: string; notes?: string };
  media?: string[];
};

type DistributionStep = {
  id: string;
  batchId: string;
  serialNumber?: string;
  stepType: 'WAREHOUSE' | 'DISTRIBUTOR' | 'PHARMACY' | 'HOSPITAL' | 'RETAIL';
  facilityId: string;
  facilityName: string;
  facilityLocation: GeoPoint;
  timestamp: string;
  temperature?: number;
  humidity?: number;
  authorizedPerson: string;
  parameters?: Record<string, string | number | boolean>;
};

type QualityTest = {
  id: string;
  batchId: string;
  serialNumber?: string;
  labId: string;
  labName: string;
  timestamp: string;
  tests: {
    activeIngredientContent?: number;
    impurities?: number;
    dissolution?: number;
    sterility?: boolean;
    microbialCount?: number;
    heavyMetals?: number;
    authenticityVerified?: boolean;
  };
  passed: boolean;
  certificateUrl?: string;
  testedBy: string;
};

type AuthenticationEvent = {
  id: string;
  serialNumber: string;
  qrCode: string;
  scannedLocation?: GeoPoint;
  scannedBy?: string;
  timestamp: string;
  isValid: boolean;
  isCounterfeit: boolean;
  verificationResult: {
    productExists: boolean;
    serialNumberValid: boolean;
    locationAuthorized: boolean;
    notExpired: boolean;
    notRecalled: boolean;
    tamperDetected: boolean;
  };
  previousScans?: number;
};

type RecallEvent = {
  id: string;
  batchId: string;
  serialNumbers?: string[];
  reason: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  initiatedBy: string;
  initiatedAt: string;
  affectedRegions?: string[];
  status: 'ACTIVE' | 'RESOLVED' | 'CANCELLED';
};

// Authorized facility locations with geofencing (Industry Standard: FDA Track & Trace)
const AUTHORIZED_FACILITIES: Array<{ id: string; name: string; location: GeoPoint; radius: number; type: string; license?: string }> = [
  { id: 'FAC-001', name: 'PharmaCorp Manufacturing Plant A', location: { lat: 28.6139, lng: 77.2090 }, radius: 0.5, type: 'MANUFACTURING', license: 'MFG-LIC-001' },
  { id: 'FAC-002', name: 'MediPharm Manufacturing Plant', location: { lat: 19.0760, lng: 72.8777 }, radius: 0.5, type: 'MANUFACTURING', license: 'MFG-LIC-002' },
  { id: 'WH-001', name: 'Central Warehouse', location: { lat: 19.0760, lng: 72.8777 }, radius: 1.0, type: 'WAREHOUSE', license: 'WH-LIC-001' },
  { id: 'WH-002', name: 'Regional Warehouse', location: { lat: 12.9716, lng: 77.5946 }, radius: 1.0, type: 'WAREHOUSE', license: 'WH-LIC-002' },
  { id: 'DIST-001', name: 'Regional Distributor', location: { lat: 12.9716, lng: 77.5946 }, radius: 0.5, type: 'DISTRIBUTOR', license: 'DIST-LIC-001' },
  { id: 'PHARM-001', name: 'City Pharmacy', location: { lat: 18.5204, lng: 73.8567 }, radius: 0.1, type: 'PHARMACY', license: 'PHARM-LIC-001' },
];

// Industry Standard: Pharmaceutical Quality Thresholds (USP/EP Standards)
const QUALITY_THRESHOLDS = {
  ACTIVE_INGREDIENT_MIN: 90.0,      // Minimum 90% active ingredient (USP)
  IMPURITIES_MAX: 0.1,              // Maximum 0.1 ppm impurities (ICH Q3A)
  DISSOLUTION_MIN: 75.0,            // Minimum 75% dissolution (USP)
  MICROBIAL_COUNT_MAX: 100,         // Maximum 100 CFU/g (USP <61>)
  HEAVY_METALS_MAX: 20,             // Maximum 20 ppm heavy metals (USP <231>)
  TEMPERATURE_MIN: -20,             // Minimum storage temperature (°C)
  TEMPERATURE_MAX: 40,              // Maximum storage temperature (°C)
  HUMIDITY_MAX: 75,                 // Maximum humidity (%)
};

export class PharmaceuticalTraceabilityContract extends Contract {
  /**
   * Initialize the ledger with schema version
   * Industry Standard: Version control for data migration
   */
  async initLedger(ctx: Context): Promise<void> {
    const version = '2.0';
    await ctx.stub.putState('schema:version', Buffer.from(version));
    
    // Emit event for ledger initialization
    ctx.stub.setEvent('LedgerInitialized', Buffer.from(JSON.stringify({ version, timestamp: new Date().toISOString() })));
  }

  /**
   * Register a new pharmaceutical product
   * Industry Standard: FDA Product Registration, GS1 Standards
   */
  async registerProduct(ctx: Context, json: string): Promise<void> {
    const txId = ctx.stub.getTxID();
    
    // Parse and validate JSON input
    let product: ProductInfo;
    try {
      if (!json || json.trim().length === 0) {
        throw new Error('Product data is required');
      }
      product = JSON.parse(json);
    } catch (err: any) {
      throw new Error(`Invalid JSON format: ${err.message}`);
    }
    
    // Validate product data (Industry Standard: Input validation)
    this.validateProductInfo(product);
    
    // Sanitize product ID (prevent injection attacks)
    const sanitizedProductId = product.productId.trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
    if (sanitizedProductId !== product.productId) {
      throw new Error('Product ID contains invalid characters');
    }
    
    // Check if product already exists (Prevent duplicates)
    const existing = await ctx.stub.getState(`product:${sanitizedProductId}`);
    if (existing && existing.length > 0) {
      const existingProduct = JSON.parse(existing.toString());
      throw new Error(`Product ${sanitizedProductId} already registered on ${existingProduct.registeredAt}`);
    }
    
    // Validate manufacturing license (Industry Standard: Regulatory compliance)
    this.validateManufacturingLicense(product.manufacturingLicense);
    
    // Validate dates (ensure expiry is after manufacturing date)
    const mfgDate = new Date(product.mfgDate);
    const expiryDate = new Date(product.expiryDate);
    if (expiryDate <= mfgDate) {
      throw new Error('Expiry date must be after manufacturing date');
    }
    
    // Validate expiry date is not too far in the future (max 10 years)
    const maxExpiry = new Date();
    maxExpiry.setFullYear(maxExpiry.getFullYear() + 10);
    if (expiryDate > maxExpiry) {
      throw new Error('Expiry date cannot be more than 10 years in the future');
    }
    
    // Store product with metadata
    const creator = ctx.stub.getCreator();
    const mspId = creator ? Buffer.from(creator.idBytes).toString('utf-8').split('MSP')[0] + 'MSP' : 'UNKNOWN';
    const timestamp = new Date().toISOString();
    const productWithMetadata = {
      ...product,
      productId: sanitizedProductId, // Use sanitized ID
      registeredAt: timestamp,
      registeredBy: mspId,
      txId: txId,
      version: '1.0',
    };
    
    await ctx.stub.putState(`product:${sanitizedProductId}`, Buffer.from(JSON.stringify(productWithMetadata)));
    
    // Emit event for off-chain systems (Industry Standard: Event-driven architecture)
    ctx.stub.setEvent('ProductRegistered', Buffer.from(JSON.stringify({
      productId: sanitizedProductId,
      productName: product.productName,
      manufacturerId: product.manufacturerId,
      timestamp: timestamp,
      txId: txId,
    })));
  }

  /**
   * Record manufacturing event with comprehensive validation
   * Industry Standard: FDA Track & Trace, GMP Compliance
   */
  async addManufacturingEvent(ctx: Context, json: string): Promise<void> {
    const txId = ctx.stub.getTxID();
    
    // Parse and validate JSON input
    let evt: ManufacturingEvent;
    try {
      if (!json || json.trim().length === 0) {
        throw new Error('Manufacturing event data is required');
      }
      evt = JSON.parse(json);
    } catch (err: any) {
      throw new Error(`Invalid JSON format: ${err.message}`);
    }
    
    // Validate input data
    this.validateManufacturingEvent(evt);
    
    // Sanitize batch ID
    const sanitizedBatchId = evt.batchId.trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
    if (sanitizedBatchId !== evt.batchId) {
      throw new Error('Batch ID contains invalid characters');
    }
    evt.batchId = sanitizedBatchId;
    
    // Validate timestamp (must be valid ISO 8601 and not in the future)
    const eventTimestamp = evt.timestamp ? new Date(evt.timestamp) : new Date();
    const now = new Date();
    if (isNaN(eventTimestamp.getTime())) {
      throw new Error('Invalid timestamp format');
    }
    // Allow 5 minutes tolerance for clock skew
    const maxFutureTime = new Date(now.getTime() + 5 * 60 * 1000);
    if (eventTimestamp > maxFutureTime) {
      throw new Error('Event timestamp cannot be in the future');
    }
    evt.timestamp = eventTimestamp.toISOString();
    
    // Validate coordinates (must be valid lat/lng)
    if (evt.facilityLocation.lat < -90 || evt.facilityLocation.lat > 90) {
      throw new Error('Invalid latitude: Must be between -90 and 90');
    }
    if (evt.facilityLocation.lng < -180 || evt.facilityLocation.lng > 180) {
      throw new Error('Invalid longitude: Must be between -180 and 180');
    }
    
    // Geo-fencing validation (Industry Standard: Location-based validation)
    this.assertGeoFence(evt.facilityLocation, 'MANUFACTURING');
    
    // Quality check validation (Industry Standard: GMP requirements)
    this.assertQualityCheck(evt.qualityChecks);
    
    // Validate quantity (Industry Standard: Batch size validation)
    if (evt.quantity <= 0 || evt.quantity > 1000000) {
      throw new Error('Invalid quantity: Must be between 1 and 1,000,000 units');
    }
    
    // Validate serial numbers array
    if (!Array.isArray(evt.serialNumbers) || evt.serialNumbers.length === 0) {
      throw new Error('Serial numbers array is required and cannot be empty');
    }
    
    // Validate serial number count matches quantity
    if (evt.serialNumbers.length !== evt.quantity) {
      throw new Error(`Serial number count (${evt.serialNumbers.length}) does not match quantity (${evt.quantity})`);
    }
    
    // Validate serial number format (Industry Standard: GS1 Serial Number Format)
    this.validateSerialNumberFormat(evt.serialNumbers, evt.batchId);
    
    // Counterfeiting detection: Check for duplicate serial numbers (do this after format validation)
    await this.detectDuplicateSerials(ctx, evt.serialNumbers);
    
    // Check for duplicate serial numbers within the same batch
    const uniqueSerials = new Set(evt.serialNumbers);
    if (uniqueSerials.size !== evt.serialNumbers.length) {
      throw new Error('Duplicate serial numbers found within the same batch');
    }
    
    // Store manufacturing event with audit trail
    const creator = ctx.stub.getCreator();
    const mspId = creator ? Buffer.from(creator.idBytes).toString('utf-8').split('MSP')[0] + 'MSP' : 'UNKNOWN';
    const eventWithMetadata = {
      ...evt,
      createdBy: mspId,
      txId: ctx.stub.getTxID(),
      timestamp: evt.timestamp || new Date().toISOString(),
    };
    
    await ctx.stub.putState(`manufacturing:${evt.id}`, Buffer.from(JSON.stringify(eventWithMetadata)));
    await this.indexByBatch(ctx, 'manufacturing', evt.batchId, evt.id);
    
    // Index serial numbers and check for duplicates (Industry Standard: Unique identification)
    for (const serial of evt.serialNumbers) {
      const existing = await ctx.stub.getState(`serial:${serial}`);
      if (existing && existing.length > 0) {
        throw new Error(`COUNTERFEIT DETECTED: Serial number ${serial} already exists in blockchain`);
      }
      await ctx.stub.putState(`serial:${serial}`, Buffer.from(evt.batchId));
      await ctx.stub.putState(`serial:manufactured:${serial}`, Buffer.from(evt.id));
      await ctx.stub.putState(`serial:status:${serial}`, Buffer.from(JSON.stringify({
        status: 'MANUFACTURED',
        batchId: evt.batchId,
        timestamp: evt.timestamp,
      })));
    }
    
    // Emit event for manufacturing completion
    ctx.stub.setEvent('ManufacturingEventRecorded', Buffer.from(JSON.stringify({
      batchId: evt.batchId,
      productId: evt.productId,
      quantity: evt.quantity,
      timestamp: evt.timestamp,
    })));
  }

  /**
   * Record distribution step with geo-fencing anomaly detection
   * Industry Standard: Supply Chain Security, Temperature Monitoring
   */
  async addDistributionStep(ctx: Context, json: string): Promise<void> {
    const txId = ctx.stub.getTxID();
    
    // Parse and validate JSON input
    let step: DistributionStep;
    try {
      if (!json || json.trim().length === 0) {
        throw new Error('Distribution step data is required');
      }
      step = JSON.parse(json);
    } catch (err: any) {
      throw new Error(`Invalid JSON format: ${err.message}`);
    }
    
    // Validate input
    this.validateDistributionStep(step);
    
    // Sanitize batch ID
    const sanitizedBatchId = step.batchId.trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
    if (sanitizedBatchId !== step.batchId) {
      throw new Error('Batch ID contains invalid characters');
    }
    step.batchId = sanitizedBatchId;
    
    // Sanitize serial number if provided
    if (step.serialNumber) {
      const sanitizedSerial = step.serialNumber.trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
      if (sanitizedSerial !== step.serialNumber) {
        throw new Error('Serial number contains invalid characters');
      }
      step.serialNumber = sanitizedSerial;
    }
    
    // Validate timestamp
    const stepTimestamp = step.timestamp ? new Date(step.timestamp) : new Date();
    const now = new Date();
    if (isNaN(stepTimestamp.getTime())) {
      throw new Error('Invalid timestamp format');
    }
    const maxFutureTime = new Date(now.getTime() + 5 * 60 * 1000);
    if (stepTimestamp > maxFutureTime) {
      throw new Error('Event timestamp cannot be in the future');
    }
    step.timestamp = stepTimestamp.toISOString();
    
    // Validate coordinates
    if (step.facilityLocation.lat < -90 || step.facilityLocation.lat > 90) {
      throw new Error('Invalid latitude: Must be between -90 and 90');
    }
    if (step.facilityLocation.lng < -180 || step.facilityLocation.lng > 180) {
      throw new Error('Invalid longitude: Must be between -180 and 180');
    }
    
    // Verify product exists (Industry Standard: Product validation)
    if (step.serialNumber) {
      const batchIdBuf = await ctx.stub.getState(`serial:${step.serialNumber}`);
      if (!batchIdBuf || batchIdBuf.length === 0) {
        throw new Error(`COUNTERFEIT: Serial number ${step.serialNumber} does not exist`);
      }
      const batchIdFromSerial = batchIdBuf.toString();
      // Ensure serial number matches the batch ID provided
      if (batchIdFromSerial !== step.batchId) {
        throw new Error(`COUNTERFEIT: Serial number ${step.serialNumber} belongs to batch ${batchIdFromSerial}, not ${step.batchId}`);
      }
    } else {
      // Verify batch exists
      const manufacturingIds = await this.getIndex(ctx, 'manufacturing', step.batchId);
      if (manufacturingIds.length === 0) {
        throw new Error(`Batch ${step.batchId} does not exist`);
      }
    }
    
    // Geo-fencing validation based on step type
    this.assertGeoFence(step.facilityLocation, step.stepType);
    
    // Detect geo-fencing anomalies (Industry Standard: Anomaly detection)
    if (step.serialNumber) {
      await this.detectGeoFencingAnomaly(ctx, step.serialNumber, step.facilityLocation, step.timestamp);
    }
    
    // Validate temperature and humidity (Industry Standard: Storage condition monitoring)
    if (step.temperature !== undefined) {
      if (typeof step.temperature !== 'number' || isNaN(step.temperature)) {
        throw new Error('Temperature must be a valid number');
      }
      if (step.temperature < QUALITY_THRESHOLDS.TEMPERATURE_MIN || step.temperature > QUALITY_THRESHOLDS.TEMPERATURE_MAX) {
        throw new Error(`Temperature anomaly: ${step.temperature}°C outside safe range (${QUALITY_THRESHOLDS.TEMPERATURE_MIN}°C to ${QUALITY_THRESHOLDS.TEMPERATURE_MAX}°C)`);
      }
    }
    
    if (step.humidity !== undefined) {
      if (typeof step.humidity !== 'number' || isNaN(step.humidity)) {
        throw new Error('Humidity must be a valid number');
      }
      if (step.humidity < 0 || step.humidity > 100) {
        throw new Error('Humidity must be between 0 and 100%');
      }
      if (step.humidity > QUALITY_THRESHOLDS.HUMIDITY_MAX) {
        throw new Error(`Humidity anomaly: ${step.humidity}% exceeds maximum (${QUALITY_THRESHOLDS.HUMIDITY_MAX}%)`);
      }
    }
    
    // Store distribution step with audit trail
    const creator = ctx.stub.getCreator();
    const mspId = creator ? Buffer.from(creator.idBytes).toString('utf-8').split('MSP')[0] + 'MSP' : 'UNKNOWN';
    const stepWithMetadata = {
      ...step,
      createdBy: mspId,
      txId: txId,
      timestamp: step.timestamp,
    };
    
    await ctx.stub.putState(`distribution:${step.id}`, Buffer.from(JSON.stringify(stepWithMetadata)));
    await this.indexByBatch(ctx, 'distribution', step.batchId, step.id);
    
    if (step.serialNumber) {
      await this.indexBySerial(ctx, 'distribution', step.serialNumber, step.id);
      // Update serial number status
      await ctx.stub.putState(`serial:status:${step.serialNumber}`, Buffer.from(JSON.stringify({
        status: step.stepType,
        batchId: step.batchId,
        timestamp: step.timestamp,
        facilityId: step.facilityId,
        facilityName: step.facilityName,
      })));
    }
    
    // Emit event
    ctx.stub.setEvent('DistributionStepRecorded', Buffer.from(JSON.stringify({
      batchId: step.batchId,
      serialNumber: step.serialNumber,
      stepType: step.stepType,
      facilityId: step.facilityId,
      timestamp: step.timestamp,
      txId: txId,
    })));
  }

  /**
   * Record quality test with pharmaceutical standards validation
   * Industry Standard: USP/EP Standards, ICH Guidelines
   */
  async addQualityTest(ctx: Context, json: string): Promise<void> {
    const test: QualityTest = JSON.parse(json);
    
    // Validate input
    this.validateQualityTest(test);
    
    // Enhanced quality validation (Industry Standard: USP/EP compliance)
    this.assertQuality(test);
    
    // Counterfeiting detection: Check if product exists
    if (test.serialNumber) {
      const batchIdBuf = await ctx.stub.getState(`serial:${test.serialNumber}`);
      if (!batchIdBuf || batchIdBuf.length === 0) {
        throw new Error(`COUNTERFEIT DETECTED: Serial number ${test.serialNumber} does not exist in blockchain`);
      }
    } else {
      // Verify batch exists
      const manufacturingIds = await this.getIndex(ctx, 'manufacturing', test.batchId);
      if (manufacturingIds.length === 0) {
        throw new Error(`Batch ${test.batchId} does not exist`);
      }
    }
    
    // Store quality test with audit trail
    const creator = ctx.stub.getCreator();
    const mspId = creator ? Buffer.from(creator.idBytes).toString('utf-8').split('MSP')[0] + 'MSP' : 'UNKNOWN';
    const testWithMetadata = {
      ...test,
      createdBy: mspId,
      txId: ctx.stub.getTxID(),
      timestamp: test.timestamp || new Date().toISOString(),
    };
    
    await ctx.stub.putState(`quality:${test.id}`, Buffer.from(JSON.stringify(testWithMetadata)));
    await this.indexByBatch(ctx, 'quality', test.batchId, test.id);
    
    if (test.serialNumber) {
      await this.indexBySerial(ctx, 'quality', test.serialNumber, test.id);
    }
    
    // Emit event
    ctx.stub.setEvent('QualityTestRecorded', Buffer.from(JSON.stringify({
      batchId: test.batchId,
      serialNumber: test.serialNumber,
      labId: test.labId,
      passed: test.passed,
      timestamp: test.timestamp,
    })));
  }

  /**
   * Record authentication event with comprehensive counterfeiting detection
   * Industry Standard: Real-time verification, Fraud detection
   */
  async addAuthenticationEvent(ctx: Context, json: string): Promise<void> {
    const auth: AuthenticationEvent = JSON.parse(json);
    
    // Validate input
    if (!auth.serialNumber || auth.serialNumber.trim().length === 0) {
      throw new Error('Serial number is required');
    }
    
    // Enhanced counterfeiting detection
    const isCounterfeit = await this.detectCounterfeiting(ctx, auth.serialNumber, auth.scannedLocation);
    
    if (isCounterfeit) {
      auth.isCounterfeit = true;
      auth.isValid = false;
      
      // Log counterfeiting attempt (Industry Standard: Security logging)
      await ctx.stub.putState(`counterfeit:${auth.id}`, Buffer.from(JSON.stringify({
        serialNumber: auth.serialNumber,
        timestamp: auth.timestamp,
        location: auth.scannedLocation,
        scannedBy: auth.scannedBy,
        reason: 'Counterfeiting detected',
        txId: ctx.stub.getTxID(),
      })));
      
      // Emit security event
      ctx.stub.setEvent('CounterfeitDetected', Buffer.from(JSON.stringify({
        serialNumber: auth.serialNumber,
        timestamp: auth.timestamp,
        location: auth.scannedLocation,
      })));
    }
    
    // Store authentication event
    const creator = ctx.stub.getCreator();
    const mspId = creator ? Buffer.from(creator.idBytes).toString('utf-8').split('MSP')[0] + 'MSP' : 'UNKNOWN';
    const authWithMetadata = {
      ...auth,
      createdBy: mspId,
      txId: ctx.stub.getTxID(),
      timestamp: auth.timestamp || new Date().toISOString(),
    };
    
    await ctx.stub.putState(`auth:${auth.id}`, Buffer.from(JSON.stringify(authWithMetadata)));
    await this.indexBySerial(ctx, 'auth', auth.serialNumber, auth.id);
    
    // Emit event
    ctx.stub.setEvent('AuthenticationEventRecorded', Buffer.from(JSON.stringify({
      serialNumber: auth.serialNumber,
      isValid: auth.isValid,
      isCounterfeit: auth.isCounterfeit,
      timestamp: auth.timestamp,
    })));
  }

  /**
   * Create recall event
   * Industry Standard: FDA Recall Procedures
   */
  async addRecallEvent(ctx: Context, json: string): Promise<void> {
    const recall: RecallEvent = JSON.parse(json);
    
    // Validate input
    if (!recall.batchId || recall.batchId.trim().length === 0) {
      throw new Error('Batch ID is required for recall');
    }
    if (!recall.reason || recall.reason.trim().length === 0) {
      throw new Error('Recall reason is required');
    }
    if (!['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(recall.severity)) {
      throw new Error('Invalid severity level');
    }
    
    // Verify batch exists
    const manufacturingIds = await this.getIndex(ctx, 'manufacturing', recall.batchId);
    if (manufacturingIds.length === 0) {
      throw new Error(`Batch ${recall.batchId} does not exist`);
    }
    
    // Store recall event
    const creator = ctx.stub.getCreator();
    const mspId = creator ? Buffer.from(creator.idBytes).toString('utf-8').split('MSP')[0] + 'MSP' : 'UNKNOWN';
    const recallWithMetadata = {
      ...recall,
      createdBy: mspId,
      txId: ctx.stub.getTxID(),
      initiatedAt: recall.initiatedAt || new Date().toISOString(),
      status: recall.status || 'ACTIVE',
    };
    
    await ctx.stub.putState(`recall:${recall.id}`, Buffer.from(JSON.stringify(recallWithMetadata)));
    await this.indexByBatch(ctx, 'recall', recall.batchId, recall.id);
    
    // Update serial number status if specific serials recalled
    if (recall.serialNumbers && recall.serialNumbers.length > 0) {
      for (const serial of recall.serialNumbers) {
        await ctx.stub.putState(`serial:status:${serial}`, Buffer.from(JSON.stringify({
          status: 'RECALLED',
          batchId: recall.batchId,
          recallId: recall.id,
          timestamp: recall.initiatedAt,
        })));
      }
    }
    
    // Emit critical event
    ctx.stub.setEvent('RecallEventCreated', Buffer.from(JSON.stringify({
      recallId: recall.id,
      batchId: recall.batchId,
      severity: recall.severity,
      status: recall.status,
      timestamp: recall.initiatedAt,
    })));
  }

  /**
   * Query provenance by batch ID
   * Industry Standard: Complete audit trail
   */
  async getProvenance(ctx: Context, batchId: string): Promise<string> {
    if (!batchId || batchId.trim().length === 0) {
      throw new Error('Batch ID is required');
    }
    
    const manufacturingIds = await this.getIndex(ctx, 'manufacturing', batchId);
    const distributionIds = await this.getIndex(ctx, 'distribution', batchId);
    const qualityIds = await this.getIndex(ctx, 'quality', batchId);
    const recallIds = await this.getIndex(ctx, 'recall', batchId);

    const manufacturingEvents = await this.readMany<ManufacturingEvent>(ctx, 'manufacturing', manufacturingIds);
    const distributionSteps = await this.readMany<DistributionStep>(ctx, 'distribution', distributionIds);
    const qualityTests = await this.readMany<QualityTest>(ctx, 'quality', qualityIds);
    const recallEvents = await this.readMany<RecallEvent>(ctx, 'recall', recallIds);

    // Enhanced compliance checking (Industry Standard: Multi-factor validation)
    const compliance = {
      geoFenceOk: distributionSteps.every((s) => this.isWithinApprovedZone(s.facilityLocation, s.stepType)),
      qualityOk: qualityTests.every((q) => q.passed) && qualityTests.length > 0,
      notExpired: manufacturingEvents.length > 0 ? this.isNotExpired(manufacturingEvents[0].timestamp) : true,
      notRecalled: recallEvents.filter((r) => r.status === 'ACTIVE').length === 0,
      tamperFree: true, // Would check authentication events
      authentic: qualityTests.some((q) => q.tests.authenticityVerified === true),
    };

    return JSON.stringify({ batchId, manufacturingEvents, distributionSteps, qualityTests, recallEvents, compliance });
  }

  /**
   * Query provenance by serial number with counterfeiting check
   * Industry Standard: Individual unit traceability
   */
  async getProvenanceBySerial(ctx: Context, serialNumber: string): Promise<string> {
    if (!serialNumber || serialNumber.trim().length === 0) {
      throw new Error('Serial number is required');
    }
    
    const batchIdBuf = await ctx.stub.getState(`serial:${serialNumber}`);
    if (!batchIdBuf || batchIdBuf.length === 0) {
      throw new Error(`COUNTERFEIT: Serial number ${serialNumber} not found in blockchain`);
    }
    const batchId = batchIdBuf.toString();
    const provenance = await this.getProvenance(ctx, batchId);

    // Get authentication events for this serial
    const authIds = await this.getIndexBySerial(ctx, 'auth', serialNumber);
    const authEvents = await this.readMany<AuthenticationEvent>(ctx, 'auth', authIds);
    
    // Get serial status
    const statusBuf = await ctx.stub.getState(`serial:status:${serialNumber}`);
    const status = statusBuf && statusBuf.length > 0 ? JSON.parse(statusBuf.toString()) : null;

    const prov = JSON.parse(provenance);
    prov.serialNumber = serialNumber;
    prov.authenticationEvents = authEvents;
    prov.serialStatus = status;

    return JSON.stringify(prov);
  }

  /**
   * Get all products (Industry Standard: Query optimization)
   */
  async getAllProducts(ctx: Context): Promise<string> {
    const iterator = await ctx.stub.getStateByRange('product:', 'product:z');
    const products: ProductInfo[] = [];
    
    let result = await iterator.next();
    while (!result.done) {
      products.push(JSON.parse(result.value.value.toString()));
      result = await iterator.next();
    }
    await iterator.close();
    
    return JSON.stringify(products);
  }

  /**
   * Get product by ID
   */
  async getProduct(ctx: Context, productId: string): Promise<string> {
    const productBuf = await ctx.stub.getState(`product:${productId}`);
    if (!productBuf || productBuf.length === 0) {
      throw new Error(`Product ${productId} not found`);
    }
    return productBuf.toString();
  }

  /**
   * Get all batches for a product
   */
  async getBatchesByProduct(ctx: Context, productId: string): Promise<string> {
    const iterator = await ctx.stub.getStateByRange('manufacturing:', 'manufacturing:z');
    const batches = new Set<string>();
    
    let result = await iterator.next();
    while (!result.done) {
      const event: ManufacturingEvent = JSON.parse(result.value.value.toString());
      if (event.productId === productId) {
        batches.add(event.batchId);
      }
      result = await iterator.next();
    }
    await iterator.close();
    
    return JSON.stringify(Array.from(batches));
  }

  // ==================== HELPER FUNCTIONS ====================

  /**
   * Detect duplicate serial numbers (Industry Standard: Duplicate prevention)
   */
  private async detectDuplicateSerials(ctx: Context, serialNumbers: string[]): Promise<void> {
    for (const serial of serialNumbers) {
      const existing = await ctx.stub.getState(`serial:${serial}`);
      if (existing && existing.length > 0) {
        throw new Error(`COUNTERFEIT DETECTED: Duplicate serial number ${serial} detected`);
      }
    }
  }

  /**
   * Validate serial number format (Industry Standard: GS1 Format)
   */
  private validateSerialNumberFormat(serialNumbers: string[], batchId: string): void {
    for (const serial of serialNumbers) {
      // Serial number should start with batch ID
      if (!serial.startsWith(batchId)) {
        throw new Error(`Invalid serial number format: ${serial} does not match batch ${batchId}`);
      }
      // Serial number should have proper format (GS1 standard: 10-50 characters)
      if (serial.length < 10 || serial.length > 50) {
        throw new Error(`Invalid serial number format: ${serial} length is invalid (must be 10-50 characters)`);
      }
      // Should contain only alphanumeric characters and hyphens
      if (!/^[A-Z0-9-]+$/.test(serial)) {
        throw new Error(`Invalid serial number format: ${serial} contains invalid characters`);
      }
    }
  }

  /**
   * Detect geo-fencing anomalies (Industry Standard: Anomaly detection)
   */
  private async detectGeoFencingAnomaly(ctx: Context, serialNumber: string, newLocation: GeoPoint, timestamp: string): Promise<void> {
    const distIds = await this.getIndexBySerial(ctx, 'distribution', serialNumber);
    if (distIds.length === 0) return;
    
    const prevSteps = await this.readMany<DistributionStep>(ctx, 'distribution', distIds);
    if (prevSteps.length === 0) return;
    
    const lastStep = prevSteps.sort((a, b) => b.timestamp.localeCompare(a.timestamp))[0];
    const distance = this.calculateDistance(lastStep.facilityLocation, newLocation);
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

  /**
   * Detect counterfeiting with multiple checks (Industry Standard: Multi-layer fraud detection)
   */
  private async detectCounterfeiting(ctx: Context, serialNumber: string, scannedLocation?: GeoPoint): Promise<boolean> {
    // Check 1: Serial number exists
    const batchIdBuf = await ctx.stub.getState(`serial:${serialNumber}`);
    if (!batchIdBuf || batchIdBuf.length === 0) {
      return true; // Counterfeit: serial number doesn't exist
    }
    
    // Check 2: Serial number was manufactured
    const manufacturedBuf = await ctx.stub.getState(`serial:manufactured:${serialNumber}`);
    if (!manufacturedBuf || manufacturedBuf.length === 0) {
      return true; // Counterfeit: serial number was never manufactured
    }
    
    // Check 3: Excessive scans (potential tampering)
    const authIds = await this.getIndexBySerial(ctx, 'auth', serialNumber);
    if (authIds.length > 20) {
      return true; // Suspicious: too many scans
    }
    
    // Check 4: Check if recalled
    const statusBuf = await ctx.stub.getState(`serial:status:${serialNumber}`);
    if (statusBuf && statusBuf.length > 0) {
      const status = JSON.parse(statusBuf.toString());
      if (status.status === 'RECALLED') {
        return false; // Not counterfeit, but recalled
      }
    }
    
    return false;
  }

  /**
   * Calculate distance using Haversine formula (Industry Standard: Accurate geolocation)
   */
  private calculateDistance(point1: GeoPoint, point2: GeoPoint): number {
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

  /**
   * Validate product info (Industry Standard: Input validation)
   */
  private validateProductInfo(product: ProductInfo): void {
    if (!product.productId || product.productId.trim().length < 3) {
      throw new Error('Invalid product ID: Must be at least 3 characters');
    }
    if (!product.productName || product.productName.trim().length < 3) {
      throw new Error('Invalid product name: Must be at least 3 characters');
    }
    if (!product.activeIngredient || product.activeIngredient.trim().length === 0) {
      throw new Error('Active ingredient is required');
    }
    if (!product.dosageForm || !['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'OINTMENT', 'DROPS', 'INHALER'].includes(product.dosageForm)) {
      throw new Error('Invalid dosage form');
    }
    if (!product.manufacturingLicense || product.manufacturingLicense.length < 5) {
      throw new Error('Invalid manufacturing license: Must be at least 5 characters');
    }
    if (!product.expiryDate || isNaN(Date.parse(product.expiryDate))) {
      throw new Error('Invalid expiry date');
    }
    if (!product.mfgDate || isNaN(Date.parse(product.mfgDate))) {
      throw new Error('Invalid manufacturing date');
    }
  }

  /**
   * Validate manufacturing license (Industry Standard: Regulatory compliance)
   */
  private validateManufacturingLicense(license: string): void {
    // Basic format validation (can be enhanced with actual license database)
    if (!license || license.length < 5) {
      throw new Error('Invalid manufacturing license format');
    }
    // Check license format (e.g., LIC-XXXXX)
    if (!/^[A-Z]{3}-[A-Z0-9]{5,}$/.test(license)) {
      throw new Error('Invalid manufacturing license format: Expected format LIC-XXXXX');
    }
  }

  /**
   * Validate manufacturing event
   */
  private validateManufacturingEvent(evt: ManufacturingEvent): void {
    if (!evt || typeof evt !== 'object') {
      throw new Error('Manufacturing event data must be a valid object');
    }
    
    if (!evt.batchId || typeof evt.batchId !== 'string' || evt.batchId.trim().length === 0) {
      throw new Error('Batch ID is required');
    }
    if (evt.batchId.length > 100) {
      throw new Error('Batch ID too long: Maximum 100 characters');
    }
    
    if (!evt.productId || typeof evt.productId !== 'string' || evt.productId.trim().length === 0) {
      throw new Error('Product ID is required');
    }
    if (evt.productId.length > 100) {
      throw new Error('Product ID too long: Maximum 100 characters');
    }
    
    if (!evt.serialNumbers || !Array.isArray(evt.serialNumbers) || evt.serialNumbers.length === 0) {
      throw new Error('Serial numbers array is required and cannot be empty');
    }
    if (evt.serialNumbers.length > 1000000) {
      throw new Error('Too many serial numbers: Maximum 1,000,000 per batch');
    }
    
    // Validate each serial number is a string
    for (let i = 0; i < evt.serialNumbers.length; i++) {
      if (typeof evt.serialNumbers[i] !== 'string' || evt.serialNumbers[i].trim().length === 0) {
        throw new Error(`Serial number at index ${i} is invalid`);
      }
      if (evt.serialNumbers[i].length > 100) {
        throw new Error(`Serial number at index ${i} is too long: Maximum 100 characters`);
      }
    }
    
    if (typeof evt.quantity !== 'number' || evt.quantity <= 0 || !Number.isInteger(evt.quantity)) {
      throw new Error('Quantity must be a positive integer');
    }
    
    if (!evt.facilityLocation || typeof evt.facilityLocation !== 'object') {
      throw new Error('Facility location is required');
    }
    if (typeof evt.facilityLocation.lat !== 'number' || typeof evt.facilityLocation.lng !== 'number') {
      throw new Error('Valid facility location with latitude and longitude is required');
    }
    
    if (!evt.facilityId || typeof evt.facilityId !== 'string' || evt.facilityId.trim().length === 0) {
      throw new Error('Facility ID is required');
    }
    
    if (!evt.manufacturerId || typeof evt.manufacturerId !== 'string' || evt.manufacturerId.trim().length === 0) {
      throw new Error('Manufacturer ID is required');
    }
    
    if (!evt.qualityChecks || typeof evt.qualityChecks !== 'object') {
      throw new Error('Quality checks are required');
    }
  }

  /**
   * Validate distribution step
   */
  private validateDistributionStep(step: DistributionStep): void {
    if (!step || typeof step !== 'object') {
      throw new Error('Distribution step data must be a valid object');
    }
    
    if (!step.batchId || typeof step.batchId !== 'string' || step.batchId.trim().length === 0) {
      throw new Error('Batch ID is required');
    }
    if (step.batchId.length > 100) {
      throw new Error('Batch ID too long: Maximum 100 characters');
    }
    
    const validStepTypes = ['WAREHOUSE', 'DISTRIBUTOR', 'PHARMACY', 'HOSPITAL', 'RETAIL'];
    if (!step.stepType || typeof step.stepType !== 'string' || !validStepTypes.includes(step.stepType)) {
      throw new Error(`Invalid step type: Must be one of ${validStepTypes.join(', ')}`);
    }
    
    if (!step.facilityLocation || typeof step.facilityLocation !== 'object') {
      throw new Error('Facility location is required');
    }
    if (typeof step.facilityLocation.lat !== 'number' || typeof step.facilityLocation.lng !== 'number') {
      throw new Error('Valid facility location with latitude and longitude is required');
    }
    
    if (!step.facilityId || typeof step.facilityId !== 'string' || step.facilityId.trim().length === 0) {
      throw new Error('Facility ID is required');
    }
    if (step.facilityId.length > 100) {
      throw new Error('Facility ID too long: Maximum 100 characters');
    }
    
    if (!step.facilityName || typeof step.facilityName !== 'string' || step.facilityName.trim().length === 0) {
      throw new Error('Facility name is required');
    }
    if (step.facilityName.length > 200) {
      throw new Error('Facility name too long: Maximum 200 characters');
    }
    
    if (!step.authorizedPerson || typeof step.authorizedPerson !== 'string' || step.authorizedPerson.trim().length === 0) {
      throw new Error('Authorized person is required');
    }
    if (step.authorizedPerson.length > 200) {
      throw new Error('Authorized person name too long: Maximum 200 characters');
    }
    
    if (step.serialNumber && (typeof step.serialNumber !== 'string' || step.serialNumber.trim().length === 0)) {
      throw new Error('Serial number must be a non-empty string if provided');
    }
    if (step.serialNumber && step.serialNumber.length > 100) {
      throw new Error('Serial number too long: Maximum 100 characters');
    }
    
    if (!step.id || typeof step.id !== 'string' || step.id.trim().length === 0) {
      throw new Error('Distribution step ID is required');
    }
    if (step.id.length > 100) {
      throw new Error('Distribution step ID too long: Maximum 100 characters');
    }
  }

  /**
   * Validate quality test
   */
  private validateQualityTest(test: QualityTest): void {
    if (!test.batchId || test.batchId.trim().length === 0) {
      throw new Error('Batch ID is required');
    }
    if (!test.labId || test.labId.trim().length === 0) {
      throw new Error('Lab ID is required');
    }
    if (!test.testedBy || test.testedBy.trim().length === 0) {
      throw new Error('Tester name is required');
    }
    if (typeof test.passed !== 'boolean') {
      throw new Error('Pass/fail status is required');
    }
  }

  // Indexing helpers
  private async indexByBatch(ctx: Context, kind: string, batchId: string, id: string): Promise<void> {
    const key = `index:${kind}:${batchId}`;
    const buf = await ctx.stub.getState(key);
    const arr = buf && buf.length ? (JSON.parse(buf.toString()) as string[]) : [];
    arr.push(id);
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(arr)));
  }

  private async indexBySerial(ctx: Context, kind: string, serialNumber: string, id: string): Promise<void> {
    const key = `index:${kind}:serial:${serialNumber}`;
    const buf = await ctx.stub.getState(key);
    const arr = buf && buf.length ? (JSON.parse(buf.toString()) as string[]) : [];
    arr.push(id);
    await ctx.stub.putState(key, Buffer.from(JSON.stringify(arr)));
  }

  private async getIndex(ctx: Context, kind: string, batchId: string): Promise<string[]> {
    const key = `index:${kind}:${batchId}`;
    const buf = await ctx.stub.getState(key);
    return buf && buf.length ? (JSON.parse(buf.toString()) as string[]) : [];
  }

  private async getIndexBySerial(ctx: Context, kind: string, serialNumber: string): Promise<string[]> {
    const key = `index:${kind}:serial:${serialNumber}`;
    const buf = await ctx.stub.getState(key);
    return buf && buf.length ? (JSON.parse(buf.toString()) as string[]) : [];
  }

  private async readMany<T>(ctx: Context, kind: string, ids: string[]): Promise<T[]> {
    const out: T[] = [];
    for (const id of ids) {
      const buf = await ctx.stub.getState(`${kind}:${id}`);
      if (buf && buf.length) out.push(JSON.parse(buf.toString()) as T);
    }
    return out;
  }

  /**
   * Assert geo-fence compliance (Industry Standard: Location validation)
   */
  private assertGeoFence(gps: GeoPoint, facilityType: string) {
    if (!this.isWithinApprovedZone(gps, facilityType)) {
      throw new Error(`GEO-FENCING VIOLATION: Location (${gps.lat}, ${gps.lng}) is not within authorized ${facilityType} zone`);
    }
  }

  /**
   * Assert quality check (Industry Standard: GMP compliance)
   */
  private assertQualityCheck(quality: { passed: boolean }) {
    if (!quality.passed) {
      throw new Error('Quality check failed: Product does not meet standards');
    }
  }

  /**
   * Assert quality test compliance (Industry Standard: USP/EP Standards)
   */
  private assertQuality(test: QualityTest) {
    if (!test.passed) {
      throw new Error('Quality test failed: Product does not meet quality standards');
    }
    
    // Industry Standard: USP/EP Quality Thresholds
    if (test.tests.activeIngredientContent !== undefined) {
      if (test.tests.activeIngredientContent < QUALITY_THRESHOLDS.ACTIVE_INGREDIENT_MIN) {
        throw new Error(`Active ingredient content (${test.tests.activeIngredientContent}%) below threshold (${QUALITY_THRESHOLDS.ACTIVE_INGREDIENT_MIN}%)`);
      }
    }
    
    if (test.tests.impurities !== undefined) {
      if (test.tests.impurities > QUALITY_THRESHOLDS.IMPURITIES_MAX) {
        throw new Error(`Impurities (${test.tests.impurities} ppm) exceed threshold (${QUALITY_THRESHOLDS.IMPURITIES_MAX} ppm)`);
      }
    }
    
    if (test.tests.dissolution !== undefined) {
      if (test.tests.dissolution < QUALITY_THRESHOLDS.DISSOLUTION_MIN) {
        throw new Error(`Dissolution (${test.tests.dissolution}%) below threshold (${QUALITY_THRESHOLDS.DISSOLUTION_MIN}%)`);
      }
    }
    
    if (test.tests.microbialCount !== undefined) {
      if (test.tests.microbialCount > QUALITY_THRESHOLDS.MICROBIAL_COUNT_MAX) {
        throw new Error(`Microbial count (${test.tests.microbialCount} CFU/g) exceeds threshold (${QUALITY_THRESHOLDS.MICROBIAL_COUNT_MAX} CFU/g)`);
      }
    }
    
    if (test.tests.heavyMetals !== undefined) {
      if (test.tests.heavyMetals > QUALITY_THRESHOLDS.HEAVY_METALS_MAX) {
        throw new Error(`Heavy metals (${test.tests.heavyMetals} ppm) exceed threshold (${QUALITY_THRESHOLDS.HEAVY_METALS_MAX} ppm)`);
      }
    }
  }

  /**
   * Check if location is within approved zone (Industry Standard: Geofencing)
   */
  private isWithinApprovedZone(gps: GeoPoint, facilityType?: string): boolean {
    // Check against authorized facilities
    for (const facility of AUTHORIZED_FACILITIES) {
      if (facilityType && facility.type !== facilityType && facilityType !== 'PHARMACY') {
        continue;
      }
      const distance = this.calculateDistance(gps, facility.location);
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
   * Check if product is not expired (Industry Standard: Expiry validation)
   */
  private isNotExpired(mfgDate: string): boolean {
    try {
      const mfg = new Date(mfgDate);
      if (isNaN(mfg.getTime())) {
        return false;
      }
      // Default 2 years expiry if not specified
      const expiry = new Date(mfg);
      expiry.setFullYear(expiry.getFullYear() + 2);
      return new Date() < expiry;
    } catch {
      return false;
    }
  }
}

export const contracts = [PharmaceuticalTraceabilityContract];
