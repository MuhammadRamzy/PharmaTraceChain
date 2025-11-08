export type GeoPoint = {
  lat: number;
  lng: number;
};

export type ProductInfo = {
  productId: string;
  productName: string;
  activeIngredient: string;
  dosageForm: string; // e.g., 'TABLET', 'CAPSULE', 'SYRUP', 'INJECTION'
  strength: string; // e.g., '500mg', '10ml'
  manufacturerId: string;
  manufacturerName: string;
  manufacturingLicense: string;
  expiryDate: string; // ISO date
  batchNumber: string;
  mfgDate: string; // ISO date
};

export type ManufacturingEvent = {
  id: string;
  batchId: string;
  productId: string;
  productName: string;
  manufacturerId: string;
  manufacturerName: string;
  facilityId: string;
  facilityLocation: GeoPoint;
  timestamp: string; // ISO
  quantity: number; // number of units manufactured
  serialNumbers: string[]; // unique serial numbers for each unit
  qualityChecks: {
    passed: boolean;
    checkedBy: string;
    notes?: string;
  };
  media?: string[]; // image URLs
};

export type DistributionStep = {
  id: string;
  batchId: string;
  serialNumber?: string; // for individual unit tracking
  stepType: 'WAREHOUSE' | 'DISTRIBUTOR' | 'PHARMACY' | 'HOSPITAL' | 'RETAIL';
  facilityId: string;
  facilityName: string;
  facilityLocation: GeoPoint;
  timestamp: string;
  temperature?: number; // storage temperature in Celsius
  humidity?: number; // storage humidity percentage
  authorizedPerson: string;
  parameters?: Record<string, string | number | boolean>;
};

export type QualityTest = {
  id: string;
  batchId: string;
  serialNumber?: string;
  labId: string;
  labName: string;
  timestamp: string;
  tests: {
    activeIngredientContent?: number; // percentage
    impurities?: number; // ppm
    dissolution?: number; // percentage
    sterility?: boolean;
    microbialCount?: number; // CFU/g
    heavyMetals?: number; // ppm
    authenticityVerified?: boolean; // DNA/chemical fingerprint
  };
  passed: boolean;
  certificateUrl?: string;
  testedBy: string;
};

export type AuthenticationEvent = {
  id: string;
  serialNumber: string;
  qrCode: string;
  scannedLocation?: GeoPoint;
  scannedBy?: string; // user ID or device ID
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
  previousScans?: number; // number of times scanned before
};

export type RecallEvent = {
  id: string;
  batchId: string;
  serialNumbers?: string[]; // specific units if partial recall
  reason: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  initiatedBy: string;
  initiatedAt: string;
  affectedRegions?: string[];
  status: 'ACTIVE' | 'RESOLVED' | 'CANCELLED';
};

export type Provenance = {
  batchId: string;
  serialNumber?: string; // for individual unit tracking
  productInfo: ProductInfo;
  manufacturingEvents: ManufacturingEvent[];
  distributionSteps: DistributionStep[];
  qualityTests: QualityTest[];
  authenticationEvents: AuthenticationEvent[];
  recallEvents: RecallEvent[];
  compliance: {
    geoFenceOk: boolean;
    qualityOk: boolean;
    notExpired: boolean;
    notRecalled: boolean;
    tamperFree: boolean;
    authentic: boolean;
  };
  authenticityScore: number; // 0-100, higher is more authentic
};



