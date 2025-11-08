import { Router } from 'express';
import Joi from 'joi';
import { v4 as uuidv4 } from 'uuid';
import { adapter } from '../adapters/memoryAdapter.js';
import { DistributionStep } from '../models/types.js';
import { createTransaction } from '../services/transactionManager.js';

export const router = Router();

const schema = Joi.object({
  batchId: Joi.string().required(),
  serialNumber: Joi.string(),
  stepType: Joi.string().valid('WAREHOUSE', 'DISTRIBUTOR', 'PHARMACY', 'HOSPITAL', 'RETAIL').required(),
  facilityId: Joi.string().required(),
  facilityName: Joi.string().required(),
  facilityLocation: Joi.object({
    lat: Joi.number().required(),
    lng: Joi.number().required(),
  }).required(),
  timestamp: Joi.string().isoDate().required(),
  temperature: Joi.number(),
  humidity: Joi.number(),
  authorizedPerson: Joi.string().required(),
  parameters: Joi.object().pattern(/.*/, [Joi.string(), Joi.number(), Joi.boolean()]),
});

// Get available batches for distribution
router.get('/batches', async (_req, res) => {
  try {
    const batches = await adapter.getAllBatches();
    const events = await adapter.getAllManufacturingEvents();
    
    // Get batch details with serial numbers
    const batchDetails = batches.map(batchId => {
      const event = events.find(e => e.batchId === batchId);
      return {
        batchId,
        productName: event?.productName || 'Unknown',
        quantity: event?.quantity || 0,
        serialNumbers: event?.serialNumbers || [],
        timestamp: event?.timestamp || '',
      };
    });
    
    res.json(batchDetails);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// Input sanitization helper
const sanitizeString = (str: string): string => {
  if (typeof str !== 'string') return '';
  return str.trim().replace(/[<>]/g, ''); // Basic XSS prevention
};

router.post('/', async (req, res) => {
  try {
    // Input validation
    const { error, value } = schema.validate(req.body, { abortEarly: false });
    if (error) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: error.details.map((d) => d.message) 
      });
    }

    // Sanitize string inputs
    const sanitizedValue = {
      ...value,
      batchId: sanitizeString(value.batchId),
      serialNumber: value.serialNumber ? sanitizeString(value.serialNumber) : undefined,
      facilityId: sanitizeString(value.facilityId),
      facilityName: sanitizeString(value.facilityName),
      authorizedPerson: sanitizeString(value.authorizedPerson),
      // Validate coordinates are within reasonable bounds
      facilityLocation: {
        lat: Math.max(-90, Math.min(90, value.facilityLocation.lat)),
        lng: Math.max(-180, Math.min(180, value.facilityLocation.lng)),
      },
      // Validate temperature and humidity if provided
      temperature: value.temperature !== undefined ? 
        Math.max(-50, Math.min(60, value.temperature)) : undefined,
      humidity: value.humidity !== undefined ? 
        Math.max(0, Math.min(100, value.humidity)) : undefined,
    };

    const step: DistributionStep = { id: uuidv4(), ...sanitizedValue };
    
    // Adapter will validate geofencing, detect anomalies, and verify product existence
    await adapter.addDistributionStep(step);

    // Create blockchain transaction
    createTransaction('DistributionStep', step.batchId, 'DistributionRecorded', step.id);

    res.status(201).json(step);
  } catch (err: any) {
    // Handle geofencing violations, anomalies, and counterfeit detection
    if (err.message.includes('GEO-FENCING') || err.message.includes('ANOMALY') || err.message.includes('COUNTERFEIT')) {
      return res.status(400).json({ error: err.message, type: 'VALIDATION_ERROR' });
    }
    console.error('Distribution error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

