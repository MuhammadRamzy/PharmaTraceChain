import { Router } from 'express';
import { adapter } from '../adapters/memoryAdapter.js';

export const router = Router();

router.get('/batches', async (_req, res) => {
  const batches = await adapter.getAllBatches();
  res.json(batches);
});

router.get('/events', async (_req, res) => {
  const events = await adapter.getAllManufacturingEvents();
  res.json(events);
});

router.get('/stats', async (_req, res) => {
  const batches = await adapter.getAllBatches();
  const events = await adapter.getAllManufacturingEvents();
  const distributionSteps = await adapter.getAllDistributionSteps();
  
  // Calculate statistics
  let totalProducts = 0;
  events.forEach(evt => {
    totalProducts += evt.quantity;
  });
  
  res.json({
    totalBatches: batches.length,
    totalManufacturingEvents: events.length,
    totalProductsManufactured: totalProducts,
    totalDistributionSteps: distributionSteps.length,
    recentEvents: events.slice(0, 10),
  });
});

router.get('/distribution', async (_req, res) => {
  try {
    const steps = await adapter.getAllDistributionSteps();
    res.json(steps);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});


