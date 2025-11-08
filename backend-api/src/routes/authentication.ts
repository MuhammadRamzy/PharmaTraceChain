import { Router } from 'express';
import Joi from 'joi';
import { v4 as uuidv4 } from 'uuid';
import { adapter } from '../adapters/memoryAdapter.js';
import { AuthenticationEvent } from '../models/types.js';
import { createTransaction } from '../services/transactionManager.js';

export const router = Router();

const verifySchema = Joi.object({
  serialNumber: Joi.string().required(),
  qrCode: Joi.string().required(),
  scannedLocation: Joi.object({
    lat: Joi.number(),
    lng: Joi.number(),
  }),
  scannedBy: Joi.string(),
});

// Verify/authenticate a product by QR code or serial number
router.post('/verify', async (req, res) => {
  try {
    const { error, value } = verifySchema.validate(req.body, { abortEarly: false });
    if (error) return res.status(400).json({ error: error.details.map((d) => d.message) });

    let { serialNumber, qrCode, scannedLocation, scannedBy } = value;

    // Parse QR code if it's JSON format
    if (qrCode && !serialNumber) {
      try {
        const qrData = typeof qrCode === 'string' ? JSON.parse(qrCode) : qrCode;
        if (qrData.t === 'serial' && qrData.sn) {
          serialNumber = qrData.sn;
        } else if (qrData.t === 'batch' && qrData.batchId) {
          // For batch QR codes, we'd need to handle differently
          return res.status(400).json({ error: 'Batch QR codes not supported for authentication. Use serial number QR code.' });
        }
      } catch {
        // Not JSON, use qrCode as serial number
        serialNumber = qrCode;
      }
    }

    // Use serialNumber from QR code if provided, otherwise use qrCode
    const serial = serialNumber || qrCode;

  const authResult = await adapter.verifySerialNumber(serial, scannedLocation);

  if (authResult) {
    const authEvent: AuthenticationEvent = {
      ...authResult,
      id: uuidv4(),
      qrCode: qrCode || serial,
      scannedBy: scannedBy || 'anonymous',
    };

    await adapter.addAuthenticationEvent(authEvent);

    // Create blockchain transaction
    createTransaction('AuthenticationEvent', authEvent.serialNumber, authEvent.isValid ? 'ProductVerified' : 'ProductVerificationFailed', authEvent.id);

    res.json({
      ...authEvent,
      message: authEvent.isValid
        ? 'Product is authentic and verified'
        : authEvent.isCounterfeit
        ? 'WARNING: Product may be counterfeit!'
        : 'Product verification failed',
    });
  } else {
    res.status(404).json({ error: 'Product not found' });
  }
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// Get authentication history for a serial number
router.get('/history/:serialNumber', async (req, res) => {
  const { serialNumber } = req.params;
  const batchId = (adapter as any).serialNumberToBatch?.get(serialNumber);
  
  if (!batchId) {
    return res.status(404).json({ error: 'Serial number not found' });
  }

  const provenance = await adapter.getProvenance(batchId, serialNumber);
  res.json({
    serialNumber,
    authenticationEvents: provenance.authenticationEvents,
    authenticityScore: provenance.authenticityScore,
    compliance: provenance.compliance,
  });
});

