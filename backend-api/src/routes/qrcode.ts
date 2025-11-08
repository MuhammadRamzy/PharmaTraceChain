import { Router } from 'express';
import QRCode from 'qrcode';
import { adapter } from '../adapters/memoryAdapter.js';

export const router = Router();

// Generate QR code for a batch
router.get('/batch/:batchId.png', async (req, res) => {
  try {
    const { batchId } = req.params;
    const dataUrl = await QRCode.toDataURL(JSON.stringify({ t: 'batch', batchId }), {
      errorCorrectionLevel: 'H', // High error correction for durability
      type: 'image/png',
      width: 300,
    });
    const img = Buffer.from(dataUrl.split(',')[1], 'base64');
    res.setHeader('Content-Type', 'image/png');
    res.send(img);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to generate QR code' });
  }
});

// Generate QR code for a serial number (anti-counterfeiting)
router.get('/serial/:serialNumber.png', async (req, res) => {
  try {
    const { serialNumber } = req.params;
    // Include timestamp and hash for security
    const qrData = {
      t: 'serial',
      sn: serialNumber,
      ts: Date.now(),
      // In production, add cryptographic hash
    };
    const dataUrl = await QRCode.toDataURL(JSON.stringify(qrData), {
      errorCorrectionLevel: 'H', // High error correction for durability
      type: 'image/png',
      width: 300,
    });
    const img = Buffer.from(dataUrl.split(',')[1], 'base64');
    res.setHeader('Content-Type', 'image/png');
    res.send(img);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to generate QR code' });
  }
});

// Verify QR code data
router.post('/verify', async (req, res) => {
  const { qrData, scannedLocation } = req.body;
  
  try {
    const data = typeof qrData === 'string' ? JSON.parse(qrData) : qrData;
    
    if (data.t === 'serial' && data.sn) {
      const authResult = await adapter.verifySerialNumber(data.sn, scannedLocation);
      res.json(authResult);
    } else if (data.t === 'batch' && data.batchId) {
      const provenance = await adapter.getProvenance(data.batchId);
      res.json(provenance);
    } else {
      res.status(400).json({ error: 'Invalid QR code data' });
    }
  } catch (error) {
    res.status(400).json({ error: 'Invalid QR code format' });
  }
});



