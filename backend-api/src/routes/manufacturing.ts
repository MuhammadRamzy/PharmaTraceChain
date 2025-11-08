import { Router } from 'express';
import Joi from 'joi';
import { v4 as uuidv4 } from 'uuid';
import { adapter } from '../adapters/memoryAdapter.js';
import { ManufacturingEvent, ProductInfo } from '../models/types.js';
import { createTransaction } from '../services/transactionManager.js';

export const router = Router();

const manufacturingSchema = Joi.object({
  batchId: Joi.string().required(),
  productId: Joi.string().required(),
  productName: Joi.string().required(),
  manufacturerId: Joi.string().required(),
  manufacturerName: Joi.string().required(),
  facilityId: Joi.string().required(),
  facilityLocation: Joi.object({
    lat: Joi.number().required(),
    lng: Joi.number().required(),
  }).required(),
  timestamp: Joi.string().isoDate().required(),
  quantity: Joi.number().integer().min(1).required(),
  serialNumbers: Joi.array().items(Joi.string()).min(1).required(),
  qualityChecks: Joi.object({
    passed: Joi.boolean().required(),
    checkedBy: Joi.string().required(),
    notes: Joi.string(),
  }).required(),
  media: Joi.array().items(Joi.string().uri()),
});

const productSchema = Joi.object({
  productId: Joi.string().required(),
  productName: Joi.string().required(),
  activeIngredient: Joi.string().required(),
  dosageForm: Joi.string().valid('TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'OINTMENT', 'DROPS').required(),
  strength: Joi.string().required(),
  manufacturerId: Joi.string().required(),
  manufacturerName: Joi.string().required(),
  manufacturingLicense: Joi.string().required(),
  expiryDate: Joi.string().isoDate().required(),
  batchNumber: Joi.string().required(),
  mfgDate: Joi.string().isoDate().required(),
});

// Register a new product
router.post('/product', async (req, res) => {
  const { error, value } = productSchema.validate(req.body, { abortEarly: false });
  if (error) return res.status(400).json({ error: error.details.map((d) => d.message) });

  const product: ProductInfo = value;
  await adapter.addProduct(product);
  res.status(201).json(product);
});

// Record manufacturing event
router.post('/', async (req, res) => {
  try {
    const { error, value } = manufacturingSchema.validate(req.body, { abortEarly: false });
    if (error) return res.status(400).json({ error: error.details.map((d) => d.message) });

    const evt: ManufacturingEvent = { id: uuidv4(), ...value };
    
    // Adapter will validate geofencing, quality checks, duplicate serials, and format
    await adapter.addManufacturingEvent(evt);

    // Create blockchain transaction
    createTransaction('ManufacturingEvent', evt.batchId, 'ProductManufactured', evt.id);

    res.status(201).json(evt);
  } catch (err: any) {
    // Handle geofencing violations, quality failures, duplicate serials, and format errors
    if (err.message.includes('GEO-FENCING') || err.message.includes('COUNTERFEIT') || err.message.includes('Quality') || err.message.includes('Invalid serial')) {
      return res.status(400).json({ error: err.message, type: 'VALIDATION_ERROR' });
    }
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// Get all manufacturing events
router.get('/', async (_req, res) => {
  const events = await adapter.getAllManufacturingEvents();
  res.json(events);
});

