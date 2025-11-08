// Stub adapter wiring for Fabric SDK (to be implemented against live network)
// This file documents the expected interface matching memoryAdapter

import {
  ManufacturingEvent,
  DistributionStep,
  QualityTest,
  AuthenticationEvent,
  RecallEvent,
  Provenance,
  ProductInfo,
} from '../models/types.js';

export const adapter = {
  async addManufacturingEvent(_evt: ManufacturingEvent) {
    throw new Error('Fabric adapter not configured');
  },
  async addDistributionStep(_step: DistributionStep) {
    throw new Error('Fabric adapter not configured');
  },
  async addQualityTest(_q: QualityTest) {
    throw new Error('Fabric adapter not configured');
  },
  async addAuthenticationEvent(_auth: AuthenticationEvent) {
    throw new Error('Fabric adapter not configured');
  },
  async addRecallEvent(_recall: RecallEvent) {
    throw new Error('Fabric adapter not configured');
  },
  async addProduct(_product: ProductInfo) {
    throw new Error('Fabric adapter not configured');
  },
  async getProvenance(_batchId: string, _serialNumber?: string): Promise<Provenance> {
    throw new Error('Fabric adapter not configured');
  },
  async verifySerialNumber(_serialNumber: string, _scannedLocation?: { lat: number; lng: number }): Promise<AuthenticationEvent | null> {
    throw new Error('Fabric adapter not configured');
  },
  async getAllBatches(): Promise<string[]> {
    throw new Error('Fabric adapter not configured');
  },
  async getAllManufacturingEvents(): Promise<ManufacturingEvent[]> {
    throw new Error('Fabric adapter not configured');
  },
};

export type FabricAdapter = typeof adapter;



