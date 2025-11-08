import { Router } from 'express';
import { adapter } from '../adapters/memoryAdapter.js';

export const router = Router();

// Get provenance by batch ID
router.get('/batch/:batchId', async (req, res) => {
  const { batchId } = req.params;
  const prov = await adapter.getProvenance(batchId);
  res.json(prov);
});

// Get provenance by serial number (matches chaincode.getProvenanceBySerial)
router.get('/serial/:serialNumber', async (req, res) => {
  try {
    const { serialNumber } = req.params;
    
    if (!serialNumber || serialNumber.trim().length === 0) {
      return res.status(400).json({ error: 'Serial number is required' });
    }
    
    // Get batch ID from serial number (matches chaincode logic)
    const batchId = await adapter.getBatchIdBySerialNumber(serialNumber);
    if (!batchId) {
      return res.status(404).json({ 
        error: `COUNTERFEIT: Serial number ${serialNumber} not found in blockchain` 
      });
    }
    
    // Get provenance with serial number (matches chaincode)
    const prov = await adapter.getProvenance(batchId, serialNumber);
    
    // Get serial status (matches chaincode serial:status:${serialNumber})
    const serialStatus = await adapter.getSerialStatus(serialNumber);
    
    // Return provenance with serial status (matches chaincode response)
    res.json({
      ...prov,
      serialStatus,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// Legacy route for backward compatibility
router.get('/:batchId', async (req, res) => {
  const { batchId } = req.params;
  const prov = await adapter.getProvenance(batchId);
  res.json(prov);
});



