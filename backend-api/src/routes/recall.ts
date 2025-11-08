import { Router } from 'express';
import Joi from 'joi';
import { v4 as uuidv4 } from 'uuid';
import { adapter } from '../adapters/memoryAdapter.js';
import { RecallEvent } from '../models/types.js';
import { createTransaction } from '../services/transactionManager.js';

export const router = Router();

const recallSchema = Joi.object({
  batchId: Joi.string().required(),
  serialNumbers: Joi.array().items(Joi.string()),
  reason: Joi.string().required(),
  severity: Joi.string().valid('LOW', 'MEDIUM', 'HIGH', 'CRITICAL').required(),
  initiatedBy: Joi.string().required(),
  affectedRegions: Joi.array().items(Joi.string()),
});

// Create a recall
router.post('/', async (req, res) => {
  const { error, value } = recallSchema.validate(req.body, { abortEarly: false });
  if (error) return res.status(400).json({ error: error.details.map((d) => d.message) });

  const recall: RecallEvent = {
    id: uuidv4(),
    ...value,
    initiatedAt: new Date().toISOString(),
    status: 'ACTIVE',
  };

  await adapter.addRecallEvent(recall);

  // Create blockchain transaction
  createTransaction('RecallEvent', recall.batchId, 'ProductRecalled', recall.id);

  res.status(201).json(recall);
});

// Get active recalls for a batch
router.get('/batch/:batchId', async (req, res) => {
  const { batchId } = req.params;
  const provenance = await adapter.getProvenance(batchId);
  res.json({
    batchId,
    activeRecalls: provenance.recallEvents.filter((r) => r.status === 'ACTIVE'),
    allRecalls: provenance.recallEvents,
  });
});

// Resolve a recall
router.patch('/:recallId/resolve', async (req, res) => {
  // In a real implementation, you'd update the recall status
  // For now, this is a placeholder
  res.json({ message: 'Recall resolution not yet implemented in memory adapter' });
});

