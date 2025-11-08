import { Router } from 'express';
import Joi from 'joi';
import { v4 as uuidv4 } from 'uuid';
import { adapter } from '../adapters/memoryAdapter.js';
import { QualityTest } from '../models/types.js';
import { createTransaction } from '../services/transactionManager.js';

export const router = Router();

const schema = Joi.object({
  batchId: Joi.string().required(),
  serialNumber: Joi.string(),
  labId: Joi.string().required(),
  labName: Joi.string().required(),
  timestamp: Joi.string().isoDate().required(),
  tests: Joi.object({
    activeIngredientContent: Joi.number().min(0).max(100),
    impurities: Joi.number().min(0),
    dissolution: Joi.number().min(0).max(100),
    sterility: Joi.boolean(),
    microbialCount: Joi.number().min(0),
    heavyMetals: Joi.number().min(0),
    authenticityVerified: Joi.boolean(),
  }).required(),
  passed: Joi.boolean().required(),
  certificateUrl: Joi.string().uri(),
  testedBy: Joi.string().required(),
});

router.post('/', async (req, res) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false });
  if (error) return res.status(400).json({ error: error.details.map((d) => d.message) });

  const test: QualityTest = { id: uuidv4(), ...value };
  await adapter.addQualityTest(test);
  
  // Create blockchain transaction
  createTransaction('QualityTest', test.batchId, 'QualityTestRecorded', test.id);
  
  res.status(201).json(test);
});


