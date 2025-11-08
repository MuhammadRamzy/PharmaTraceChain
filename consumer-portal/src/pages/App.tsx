import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, Marker, TileLayer, Popup } from 'react-leaflet';
import { Html5Qrcode } from 'html5-qrcode';
import 'leaflet/dist/leaflet.css';

type GeoPoint = { lat: number; lng: number };
type ProductInfo = {
  productId: string;
  productName: string;
  activeIngredient: string;
  dosageForm: string;
  strength: string;
  manufacturerId: string;
  manufacturerName: string;
  manufacturingLicense: string;
  expiryDate: string;
  batchNumber: string;
  mfgDate: string;
};
type ManufacturingEvent = {
  id: string;
  batchId: string;
  productName: string;
  manufacturerName: string;
  facilityLocation: GeoPoint;
  timestamp: string;
  quantity: number;
  serialNumbers: string[];
};
type DistributionStep = {
  id: string;
  stepType: string;
  facilityName: string;
  facilityLocation: GeoPoint;
  timestamp: string;
  temperature?: number;
  humidity?: number;
};
type QualityTest = {
  id: string;
  labName: string;
  timestamp: string;
  tests: {
    activeIngredientContent?: number;
    impurities?: number;
    dissolution?: number;
    sterility?: boolean;
    authenticityVerified?: boolean;
  };
  passed: boolean;
};
type AuthenticationEvent = {
  id: string;
  serialNumber: string;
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
};
type Provenance = {
  batchId: string;
  serialNumber?: string;
  productInfo: ProductInfo;
  manufacturingEvents: ManufacturingEvent[];
  distributionSteps: DistributionStep[];
  qualityTests: QualityTest[];
  authenticationEvents: AuthenticationEvent[];
  compliance: {
    geoFenceOk: boolean;
    qualityOk: boolean;
    notExpired: boolean;
    notRecalled: boolean;
    tamperFree: boolean;
    authentic: boolean;
  };
  authenticityScore: number;
};

import { INDUSTRIAL_THEME, componentStyles } from '../theme';

export default function App() {
  const [serialNumber, setSerialNumber] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [prov, setProv] = useState<Provenance | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationResult, setVerificationResult] = useState<AuthenticationEvent | null>(null);
  const [scanHistory, setScanHistory] = useState<AuthenticationEvent[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const qrCodeScannerRef = useRef<Html5Qrcode | null>(null);
  const qrCodeRegionId = 'qr-reader';

  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const sn = url.searchParams.get('sn') || url.searchParams.get('serialNumber');
      if (sn) {
        setSerialNumber(sn);
        verifyProduct(sn);
      }
    } catch {}
  }, []);

  const verifyProduct = async (sn?: string) => {
    const targetSerial = sn || serialNumber || qrCode;
    if (!targetSerial) return;

    setError(null);
    setLoading(true);
    try {
      // First verify the product
      const verifyRes = await fetch('/api/authentication/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serialNumber: targetSerial,
          qrCode: targetSerial,
          scannedLocation: await getCurrentLocation(),
        }),
      });

      if (!verifyRes.ok) {
        throw new Error('Product verification failed');
      }

      const authResult = (await verifyRes.json()) as AuthenticationEvent;
      setVerificationResult(authResult);

      // Get provenance
      const provRes = await fetch(`/api/provenance/serial/${encodeURIComponent(targetSerial)}`);
      if (provRes.ok) {
        const provenance = (await provRes.json()) as Provenance;
        setProv(provenance);
      }

      // Get scan history
      const historyRes = await fetch(`/api/authentication/history/${encodeURIComponent(targetSerial)}`);
      if (historyRes.ok) {
        const history = await historyRes.json();
        setScanHistory(history.authenticationEvents || []);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to verify product');
      setVerificationResult(null);
      setProv(null);
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = (): Promise<GeoPoint | undefined> => {
    return new Promise((resolve) => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(undefined),
          { timeout: 5000 }
        );
      } else {
        resolve(undefined);
      }
    });
  };

  const mapCenter = prov?.distributionSteps?.[0]?.facilityLocation || prov?.manufacturingEvents?.[0]?.facilityLocation || { lat: 20.5937, lng: 78.9629 };

  const getStatusColor = (score: number) => {
    if (score >= 80) return INDUSTRIAL_THEME.success;
    if (score >= 50) return INDUSTRIAL_THEME.warning;
    return INDUSTRIAL_THEME.danger;
  };

  const getStatusText = (score: number) => {
    if (score >= 80) return 'AUTHENTIC';
    if (score >= 50) return 'SUSPICIOUS';
    return 'COUNTERFEIT';
  };

  const startCameraScan = async () => {
    try {
      setScanError(null);
      setIsScanning(true);
      
      // Check if element exists
      const element = document.getElementById(qrCodeRegionId);
      if (!element) {
        throw new Error('QR scanner element not found');
      }
      
      // Check if camera is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera not available. Please use a device with a camera.');
      }
      
      const html5QrCode = new Html5Qrcode(qrCodeRegionId);
      qrCodeScannerRef.current = html5QrCode;

      // Mobile-optimized settings
      const qrboxSize = isMobile ? Math.min(280, window.innerWidth * 0.75) : 250;

      await html5QrCode.start(
        { 
          facingMode: 'environment', // Use back camera on mobile
          aspectRatio: { ideal: 1 } // Square aspect ratio for better QR scanning
        },
        {
          fps: isMobile ? 5 : 10, // Lower FPS on mobile for better performance
          qrbox: { width: qrboxSize, height: qrboxSize },
          aspectRatio: 1.0,
          disableFlip: false, // Allow rotation
          videoConstraints: {
            facingMode: 'environment', // Prefer back camera
            width: { ideal: 1280 },
            height: { ideal: 1280 }
          }
        },
        (decodedText) => {
          // Successfully scanned
          stopCameraScan();
          
          // Parse QR code data (can be JSON or plain serial number)
          let serialNum = decodedText;
          try {
            const qrData = JSON.parse(decodedText);
            if (qrData.t === 'serial' && qrData.sn) {
              serialNum = qrData.sn;
            } else if (qrData.t === 'batch' && qrData.batchId) {
              // Handle batch QR codes if needed
              serialNum = qrData.batchId;
            }
          } catch {
            // Not JSON, use as-is (plain serial number)
            serialNum = decodedText;
          }
          
          setSerialNumber(serialNum);
          verifyProduct(serialNum);
        },
        (errorMessage) => {
          // Ignore scanning errors (they're frequent while scanning)
          // Only show error if it's a critical error
          if (errorMessage && !errorMessage.includes('NotFoundException') && !errorMessage.includes('No QR code found')) {
            // Don't set error for common scanning errors
          }
        }
      );
    } catch (err: any) {
      console.error('QR scan error:', err);
      let errorMsg = 'Failed to start camera. ';
      if (err.name === 'NotAllowedError' || err.message.includes('permission')) {
        errorMsg += 'Please allow camera access in your browser settings.';
      } else if (err.name === 'NotFoundError' || err.message.includes('camera')) {
        errorMsg += 'No camera found on this device.';
      } else if (err.name === 'NotReadableError') {
        errorMsg += 'Camera is already in use by another application.';
      } else {
        errorMsg += err.message || 'Please check camera permissions.';
      }
      setScanError(errorMsg);
      setIsScanning(false);
      if (qrCodeScannerRef.current) {
        qrCodeScannerRef.current.stop().catch(() => {});
        qrCodeScannerRef.current.clear();
        qrCodeScannerRef.current = null;
      }
    }
  };

  const stopCameraScan = () => {
    if (qrCodeScannerRef.current) {
      qrCodeScannerRef.current.stop().catch(() => {});
      qrCodeScannerRef.current.clear();
      qrCodeScannerRef.current = null;
    }
    setIsScanning(false);
  };

  const scanFromFile = async (file: File) => {
    try {
      setScanError(null);
      setLoading(true);
      
      const html5QrCode = new Html5Qrcode('qr-reader-file');
      const decodedText = await html5QrCode.scanFile(file, false);
      
      // Parse QR code data (can be JSON or plain serial number)
      let serialNum = decodedText;
      try {
        const qrData = JSON.parse(decodedText);
        if (qrData.t === 'serial' && qrData.sn) {
          serialNum = qrData.sn;
        } else if (qrData.t === 'batch' && qrData.batchId) {
          serialNum = qrData.batchId;
        }
      } catch {
        // Not JSON, use as-is (plain serial number)
        serialNum = decodedText;
      }
      
      setSerialNumber(serialNum);
      await verifyProduct(serialNum);
      html5QrCode.clear();
    } catch (err: any) {
      setScanError(err.message || 'Failed to scan QR code from image. Make sure the image contains a valid QR code.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      stopCameraScan();
    };
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: INDUSTRIAL_THEME.background }}>
      {/* Header */}
      <div style={{ 
        background: INDUSTRIAL_THEME.primaryDark, 
        color: 'white', 
        padding: '24px 0',
        borderBottom: `3px solid ${INDUSTRIAL_THEME.accent}`,
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '700', letterSpacing: '-0.5px' }}>
                Product Verification Portal
              </h1>
              <p style={{ margin: '8px 0 0 0', opacity: 0.8, fontSize: '14px' }}>
                Verify the authenticity of your pharmaceutical products using QR codes
              </p>
            </div>
            <nav style={{ display: 'flex', gap: '24px' }}>
              <a href="/dashboard" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Dashboard</a>
              <a href="/collectors" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Manufacturing</a>
              <a href="/distribution" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Distribution</a>
              <a href="/logs" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Blockchain Logs</a>
            </nav>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>
        {/* Verification Section */}
        <div style={componentStyles.card}>
          <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
            Scan QR Code or Enter Serial Number
          </h2>
          <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
            Verify product authenticity using blockchain verification
          </p>
          
          {/* QR Code Scanner */}
          <div style={{ 
            marginBottom: 24, 
            padding: 24, 
            background: `linear-gradient(135deg, ${INDUSTRIAL_THEME.primary} 0%, ${INDUSTRIAL_THEME.accent} 100%)`, 
            borderRadius: INDUSTRIAL_THEME.radius.lg, 
            boxShadow: INDUSTRIAL_THEME.shadowMd 
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 32 }}>📷</div>
              <div style={{ flex: 1 }}>
                <strong style={{ display: 'block', marginBottom: 4, color: 'white', fontSize: 18 }}>QR Code Scanner</strong>
                <p style={{ margin: 0, fontSize: 14, color: 'rgba(255,255,255,0.9)' }}>
                  Scan QR code using your camera or upload an image
                </p>
              </div>
            </div>
            
            {scanError && (
              <div style={{ 
                padding: 12, 
                background: 'rgba(220, 53, 69, 0.2)', 
                borderRadius: INDUSTRIAL_THEME.radius.md, 
                marginBottom: 16,
                color: 'white',
                border: '1px solid rgba(220, 53, 69, 0.5)'
              }}>
                ⚠️ {scanError}
              </div>
            )}

            {isScanning && (
              <div style={{ marginBottom: 16, position: 'relative' }}>
                {/* Scanning overlay with instructions */}
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  zIndex: 10,
                  padding: '16px',
                  background: 'rgba(0,0,0,0.7)',
                  color: 'white',
                  borderRadius: `${INDUSTRIAL_THEME.radius.md} ${INDUSTRIAL_THEME.radius.md} 0 0`,
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '4px' }}>
                    📷 Point camera at QR code
                  </div>
                  <div style={{ fontSize: '12px', opacity: 0.9 }}>
                    Position QR code within the frame
                  </div>
                </div>
                
                <div 
                  id={qrCodeRegionId} 
                  style={{ 
                    width: '100%', 
                    maxWidth: '100%',
                    margin: '0 auto', 
                    borderRadius: INDUSTRIAL_THEME.radius.md, 
                    overflow: 'hidden',
                    minHeight: window.innerWidth < 768 ? '400px' : '500px',
                    background: '#000',
                    position: 'relative',
                  }}
                ></div>
                
                {/* Scanning frame overlay */}
                <div style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: '80%',
                  maxWidth: '300px',
                  aspectRatio: '1',
                  border: '3px solid rgba(0, 168, 204, 0.8)',
                  borderRadius: INDUSTRIAL_THEME.radius.md,
                  pointerEvents: 'none',
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
                  zIndex: 5,
                }}>
                  {/* Corner indicators */}
                  <div style={{
                    position: 'absolute',
                    top: -3,
                    left: -3,
                    width: '30px',
                    height: '30px',
                    borderTop: '4px solid',
                    borderLeft: '4px solid',
                    borderColor: INDUSTRIAL_THEME.accent,
                  }}></div>
                  <div style={{
                    position: 'absolute',
                    top: -3,
                    right: -3,
                    width: '30px',
                    height: '30px',
                    borderTop: '4px solid',
                    borderRight: '4px solid',
                    borderColor: INDUSTRIAL_THEME.accent,
                  }}></div>
                  <div style={{
                    position: 'absolute',
                    bottom: -3,
                    left: -3,
                    width: '30px',
                    height: '30px',
                    borderBottom: '4px solid',
                    borderLeft: '4px solid',
                    borderColor: INDUSTRIAL_THEME.accent,
                  }}></div>
                  <div style={{
                    position: 'absolute',
                    bottom: -3,
                    right: -3,
                    width: '30px',
                    height: '30px',
                    borderBottom: '4px solid',
                    borderRight: '4px solid',
                    borderColor: INDUSTRIAL_THEME.accent,
                  }}></div>
                </div>
                
                <button
                  onClick={stopCameraScan}
                  style={{
                    ...componentStyles.button,
                    marginTop: 12,
                    width: '100%',
                    background: INDUSTRIAL_THEME.danger,
                    color: 'white',
                    fontSize: '16px',
                    padding: '14px 24px',
                    fontWeight: '600',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#DC2626';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = INDUSTRIAL_THEME.danger;
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  ⏹ Stop Scanning
                </button>
              </div>
            )}

            {!isScanning && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button
                  onClick={startCameraScan}
                  style={{
                    ...componentStyles.button,
                    width: '100%',
                    background: 'white',
                    color: INDUSTRIAL_THEME.accent,
                    boxShadow: INDUSTRIAL_THEME.shadow,
                    fontSize: '16px',
                    padding: '16px 24px',
                    fontWeight: '600',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadowMd;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadow;
                  }}
                >
                  <span style={{ fontSize: '24px' }}>📷</span>
                  <span>Start Camera Scan</span>
                </button>
                <input
                  type="file"
                  accept="image/*"
                  id="qr-file-input"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      scanFromFile(file);
                    }
                  }}
                />
                <button
                  onClick={() => document.getElementById('qr-file-input')?.click()}
                  style={{
                    ...componentStyles.button,
                    width: '100%',
                    background: 'rgba(255,255,255,0.2)',
                    color: 'white',
                    border: '2px solid white',
                    fontSize: '14px',
                    padding: '12px 24px',
                    fontWeight: '600',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.3)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.2)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <span style={{ fontSize: '20px' }}>📁</span>
                  <span>Upload QR Image</span>
                </button>
              </div>
            )}
          </div>

          {/* Manual Entry */}
          <div style={{ 
            padding: 20, 
            background: INDUSTRIAL_THEME.surfaceElevated, 
            borderRadius: INDUSTRIAL_THEME.radius.md, 
            border: `1px solid ${INDUSTRIAL_THEME.border}`,
            marginBottom: 16 
          }}>
            <label style={componentStyles.label}>
              Or Enter Serial Number Manually:
            </label>
            <div style={{ display: 'flex', gap: 12 }}>
              <input
                placeholder="Enter serial number (e.g., PARA-500-BATCH-001-SN000001)"
                value={serialNumber}
                onChange={(e) => {
                  setSerialNumber(e.target.value);
                  // Try to parse QR code data if it's JSON
                  try {
                    const parsed = JSON.parse(e.target.value);
                    if (parsed.sn || parsed.serialNumber) {
                      setSerialNumber(parsed.sn || parsed.serialNumber);
                    }
                  } catch {}
                }}
                onPaste={(e) => {
                  // Handle pasted QR code data
                  const pasted = e.clipboardData.getData('text');
                  try {
                    const parsed = JSON.parse(pasted);
                    if (parsed.sn || parsed.serialNumber) {
                      setSerialNumber(parsed.sn || parsed.serialNumber);
                      e.preventDefault();
                    }
                  } catch {}
                }}
                onKeyPress={(e) => e.key === 'Enter' && !loading && serialNumber && verifyProduct()}
                style={{
                  ...componentStyles.input,
                  flex: 1,
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = INDUSTRIAL_THEME.accent;
                  e.target.style.boxShadow = `0 0 0 3px ${INDUSTRIAL_THEME.accent}20`;
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = INDUSTRIAL_THEME.border;
                  e.target.style.boxShadow = 'none';
                }}
              />
              <button
                onClick={() => verifyProduct()}
                disabled={!serialNumber || loading}
                style={{
                  ...componentStyles.button,
                  ...componentStyles.buttonPrimary,
                  opacity: loading || !serialNumber ? 0.6 : 1,
                  cursor: loading || !serialNumber ? 'not-allowed' : 'pointer',
                }}
                onMouseEnter={(e) => {
                  if (!loading && serialNumber) {
                    e.currentTarget.style.background = INDUSTRIAL_THEME.accentHover;
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadowMd;
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = INDUSTRIAL_THEME.accent;
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                {loading ? '⏳ Verifying...' : '✓ Verify Product'}
              </button>
            </div>
          </div>
          
          {/* Hidden div for file scanner */}
          <div id="qr-reader-file" style={{ display: 'none' }}></div>
          
          <p style={{ margin: '12px 0 0 0', color: INDUSTRIAL_THEME.textPrimarySecondary, fontSize: 14 }}>
            💡 <strong>Tip:</strong> Use the camera scanner to scan QR codes directly, or upload a QR code image. You can also enter the serial number manually.
          </p>
        </div>

        {/* Error Display */}
        {error && (
          <div style={{
            background: '#FFF3CD',
            border: `2px solid ${INDUSTRIAL_THEME.warning}`,
            borderRadius: 8,
            padding: 16,
            marginBottom: 24,
            color: '#856404',
          }}>
            <strong>⚠️ Warning:</strong> {error}
          </div>
        )}

        {/* Verification Result */}
        {verificationResult && (
          <div style={{
            background: INDUSTRIAL_THEME.surface,
            borderRadius: 12,
            padding: 32,
            marginBottom: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            border: `3px solid ${getStatusColor(prov?.authenticityScore || 0)}`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <div>
                <h2 style={{ margin: 0, color: INDUSTRIAL_THEME.textPrimary }}>Verification Result</h2>
                <p style={{ margin: '8px 0 0 0', color: INDUSTRIAL_THEME.textPrimarySecondary }}>
                  Serial Number: <strong>{verificationResult.serialNumber}</strong>
                </p>
              </div>
              <div style={{
                padding: '20px 32px',
                background: verificationResult.isValid ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger,
                borderRadius: INDUSTRIAL_THEME.radius.lg,
                textAlign: 'center',
                color: 'white',
                minWidth: 200,
              }}>
                <div style={{ fontSize: 14, marginBottom: 8, opacity: 0.9 }}>Status</div>
                <div style={{ fontSize: 32, fontWeight: 'bold' }}>
                  {verificationResult.isValid ? '✓ AUTHENTIC' : '✗ COUNTERFEIT'}
                </div>
                {prov && (
                  <div style={{ fontSize: 14, marginTop: 8, opacity: 0.9 }}>
                    Score: {prov.authenticityScore}/100
                  </div>
                )}
              </div>
            </div>

            {/* Verification Checks */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
              <div style={{ padding: 16, background: INDUSTRIAL_THEME.background, borderRadius: 8 }}>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Product Exists</div>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: verificationResult.verificationResult.productExists ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger }}>
                  {verificationResult.verificationResult.productExists ? '✓ Yes' : '✗ No'}
                </div>
              </div>
              <div style={{ padding: 16, background: INDUSTRIAL_THEME.background, borderRadius: 8 }}>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Not Expired</div>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: verificationResult.verificationResult.notExpired ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger }}>
                  {verificationResult.verificationResult.notExpired ? '✓ Valid' : '✗ Expired'}
                </div>
              </div>
              <div style={{ padding: 16, background: INDUSTRIAL_THEME.background, borderRadius: 8 }}>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Not Recalled</div>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: verificationResult.verificationResult.notRecalled ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger }}>
                  {verificationResult.verificationResult.notRecalled ? '✓ Safe' : '✗ Recalled'}
                </div>
              </div>
              <div style={{ padding: 16, background: INDUSTRIAL_THEME.background, borderRadius: 8 }}>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Serial Valid</div>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: verificationResult.verificationResult.serialNumberValid ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger }}>
                  {verificationResult.verificationResult.serialNumberValid ? '✓ Valid' : '✗ Invalid'}
                </div>
              </div>
              <div style={{ padding: 16, background: INDUSTRIAL_THEME.background, borderRadius: 8 }}>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Location Authorized</div>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: verificationResult.verificationResult.locationAuthorized ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.warning }}>
                  {verificationResult.verificationResult.locationAuthorized ? '✓ Authorized' : '⚠ Unknown'}
                </div>
              </div>
              <div style={{ padding: 16, background: INDUSTRIAL_THEME.background, borderRadius: 8 }}>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Tamper Free</div>
                <div style={{ fontSize: 20, fontWeight: 'bold', color: !verificationResult.verificationResult.tamperDetected ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger }}>
                  {!verificationResult.verificationResult.tamperDetected ? '✓ Safe' : '✗ Tampered'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Product Information */}
        {prov && prov.productInfo && (
          <div style={{
            background: INDUSTRIAL_THEME.surface,
            borderRadius: 12,
            padding: 32,
            marginBottom: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          }}>
            <h2 style={{ margin: '0 0 24px 0', color: INDUSTRIAL_THEME.textPrimary }}>Product Information</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 24 }}>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Product Name</div>
                <div style={{ fontSize: 18, fontWeight: 'bold', color: INDUSTRIAL_THEME.textPrimary }}>{prov.productInfo.productName}</div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Active Ingredient</div>
                <div style={{ fontSize: 18, fontWeight: 'bold', color: INDUSTRIAL_THEME.textPrimary }}>{prov.productInfo.activeIngredient}</div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Dosage Form</div>
                <div style={{ fontSize: 18, fontWeight: 'bold', color: INDUSTRIAL_THEME.textPrimary }}>{prov.productInfo.dosageForm}</div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Strength</div>
                <div style={{ fontSize: 18, fontWeight: 'bold', color: INDUSTRIAL_THEME.textPrimary }}>{prov.productInfo.strength}</div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Manufacturer</div>
                <div style={{ fontSize: 18, fontWeight: 'bold', color: INDUSTRIAL_THEME.textPrimary }}>{prov.productInfo.manufacturerName}</div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Batch Number</div>
                <div style={{ fontSize: 18, fontWeight: 'bold', color: INDUSTRIAL_THEME.textPrimary }}>{prov.productInfo.batchNumber}</div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Manufacturing Date</div>
                <div style={{ fontSize: 18, fontWeight: 'bold', color: INDUSTRIAL_THEME.textPrimary }}>
                  {new Date(prov.productInfo.mfgDate).toLocaleDateString()}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 8 }}>Expiry Date</div>
                <div style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: prov.compliance.notExpired ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger,
                }}>
                  {new Date(prov.productInfo.expiryDate).toLocaleDateString()}
                  {!prov.compliance.notExpired && ' (EXPIRED)'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Supply Chain Journey - Enhanced Timeline */}
        {prov && (prov.manufacturingEvents.length > 0 || prov.distributionSteps.length > 0) && (
          <div style={{
            background: INDUSTRIAL_THEME.surface,
            borderRadius: 12,
            padding: 32,
            marginBottom: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ margin: 0, color: INDUSTRIAL_THEME.textPrimary }}>Complete Supply Chain Journey</h2>
              <div style={{
                padding: '8px 16px',
                background: `${INDUSTRIAL_THEME.success}15`,
                color: INDUSTRIAL_THEME.success,
                borderRadius: INDUSTRIAL_THEME.radius.full,
                fontSize: '12px',
                fontWeight: '600',
              }}>
                {prov.manufacturingEvents.length + prov.distributionSteps.length} Steps Recorded
              </div>
            </div>
            
            {/* Combined Timeline */}
            <div style={{ position: 'relative', paddingLeft: 40 }}>
              {[
                ...prov.manufacturingEvents.map(e => ({ ...e, type: 'manufacturing' as const })),
                ...prov.distributionSteps.map(s => ({ ...s, type: 'distribution' as const }))
              ]
                .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
                .map((item, idx, allItems) => {
                  const isManufacturing = item.type === 'manufacturing';
                  const event = isManufacturing ? item as any : null;
                  const step = !isManufacturing ? item as any : null;
                  const isLast = idx === allItems.length - 1;
                  
                  return (
                    <div key={item.id} style={{ marginBottom: 32, position: 'relative' }}>
                      {/* Timeline Dot */}
                      <div style={{
                        position: 'absolute',
                        left: -12,
                        top: 4,
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: isManufacturing ? INDUSTRIAL_THEME.primary : INDUSTRIAL_THEME.accent,
                        border: '4px solid white',
                        boxShadow: `0 0 0 2px ${isManufacturing ? INDUSTRIAL_THEME.primary : INDUSTRIAL_THEME.accent}`,
                        zIndex: 2,
                      }} />
                      
                      {/* Connecting Line */}
                      {!isLast && (
                        <div style={{
                          position: 'absolute',
                          left: -1,
                          top: 28,
                          width: 2,
                          height: 'calc(100% + 8px)',
                          background: `linear-gradient(to bottom, ${isManufacturing ? INDUSTRIAL_THEME.primary : INDUSTRIAL_THEME.accent}, ${allItems[idx + 1].type === 'manufacturing' ? INDUSTRIAL_THEME.primary : INDUSTRIAL_THEME.accent})`,
                          zIndex: 1,
                        }} />
                      )}
                      
                      {/* Event Card */}
                      <div style={{
                        background: INDUSTRIAL_THEME.background,
                        padding: 20,
                        borderRadius: INDUSTRIAL_THEME.radius.md,
                        border: `2px solid ${isManufacturing ? INDUSTRIAL_THEME.primary : INDUSTRIAL_THEME.accent}`,
                        boxShadow: INDUSTRIAL_THEME.shadowSm,
                        transition: INDUSTRIAL_THEME.transition,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateX(4px)';
                        e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadowMd;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateX(0)';
                        e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadowSm;
                      }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 12 }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                              <span style={{ fontSize: 24 }}>
                                {isManufacturing ? '🏭' : 
                                 step?.stepType === 'WAREHOUSE' ? '📦' :
                                 step?.stepType === 'DISTRIBUTOR' ? '🚚' :
                                 step?.stepType === 'PHARMACY' ? '💊' :
                                 step?.stepType === 'HOSPITAL' ? '🏥' :
                                 step?.stepType === 'RETAIL' ? '🏪' : '📍'}
                              </span>
                              <strong style={{ fontSize: 16, color: INDUSTRIAL_THEME.textPrimary }}>
                                {isManufacturing ? 'Manufacturing' : step?.stepType || 'Distribution'}
                              </strong>
                              {isManufacturing && (
                                <span style={{
                                  padding: '2px 8px',
                                  background: `${INDUSTRIAL_THEME.primary}15`,
                                  color: INDUSTRIAL_THEME.primary,
                                  borderRadius: INDUSTRIAL_THEME.radius.sm,
                                  fontSize: '11px',
                                  fontWeight: '600',
                                }}>
                                  ORIGIN
                                </span>
                              )}
                            </div>
                            {isManufacturing ? (
                              <>
                                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 4 }}>
                                  <strong>Manufacturer:</strong> {event.manufacturerName}
                                </div>
                                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 4 }}>
                                  <strong>Batch:</strong> {event.batchId}
                                </div>
                                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary }}>
                                  <strong>Quantity:</strong> {event.quantity} units
                                </div>
                              </>
                            ) : (
                              <>
                                <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 4 }}>
                                  <strong>Facility:</strong> {step.facilityName}
                                </div>
                                {step.temperature !== undefined && (
                                  <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary, marginBottom: 4 }}>
                                    <strong>Temperature:</strong> {step.temperature}°C
                                    {step.temperature >= -20 && step.temperature <= 40 ? (
                                      <span style={{ color: INDUSTRIAL_THEME.success, marginLeft: 8 }}>✓ Safe</span>
                                    ) : (
                                      <span style={{ color: INDUSTRIAL_THEME.danger, marginLeft: 8 }}>⚠ Out of Range</span>
                                    )}
                                  </div>
                                )}
                                {step.humidity !== undefined && (
                                  <div style={{ fontSize: 14, color: INDUSTRIAL_THEME.textPrimarySecondary }}>
                                    <strong>Humidity:</strong> {step.humidity}%
                                    {step.humidity <= 75 ? (
                                      <span style={{ color: INDUSTRIAL_THEME.success, marginLeft: 8 }}>✓ Safe</span>
                                    ) : (
                                      <span style={{ color: INDUSTRIAL_THEME.danger, marginLeft: 8 }}>⚠ High</span>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 12, color: INDUSTRIAL_THEME.textSecondary, marginBottom: 4 }}>
                              {new Date(item.timestamp).toLocaleDateString()}
                            </div>
                            <div style={{ fontSize: 11, color: INDUSTRIAL_THEME.textTertiary }}>
                              {new Date(item.timestamp).toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                        
                        {/* Location Info */}
                        <div style={{
                          marginTop: 12,
                          padding: '8px 12px',
                          background: INDUSTRIAL_THEME.surfaceElevated,
                          borderRadius: INDUSTRIAL_THEME.radius.sm,
                          fontSize: '12px',
                          color: INDUSTRIAL_THEME.textSecondary,
                        }}>
                          📍 Location: {(isManufacturing ? event.facilityLocation : step.facilityLocation).lat.toFixed(4)}, {(isManufacturing ? event.facilityLocation : step.facilityLocation).lng.toFixed(4)}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Quality Tests */}
        {prov && prov.qualityTests.length > 0 && (
          <div style={{
            background: INDUSTRIAL_THEME.surface,
            borderRadius: 12,
            padding: 32,
            marginBottom: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          }}>
            <h2 style={{ margin: '0 0 24px 0', color: INDUSTRIAL_THEME.textPrimary }}>Quality Test Results</h2>
            <div style={{ display: 'grid', gap: 16 }}>
              {prov.qualityTests.map((test) => (
                <div key={test.id} style={{
                  padding: 20,
                  background: test.passed ? '#E8F5E9' : '#FFEBEE',
                  borderRadius: INDUSTRIAL_THEME.radius.md,
                  border: `2px solid ${test.passed ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger}`,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                    <strong style={{ fontSize: 16 }}>Lab: {test.labName}</strong>
                    <span style={{
                      padding: '4px 12px',
                      background: test.passed ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger,
                      color: 'white',
                      borderRadius: 4,
                      fontSize: 12,
                      fontWeight: 'bold',
                    }}>
                      {test.passed ? 'PASSED' : 'FAILED'}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, fontSize: 14 }}>
                    {test.tests.activeIngredientContent !== undefined && (
                      <div>Active Ingredient: {test.tests.activeIngredientContent}%</div>
                    )}
                    {test.tests.impurities !== undefined && (
                      <div>Impurities: {test.tests.impurities} ppm</div>
                    )}
                    {test.tests.dissolution !== undefined && (
                      <div>Dissolution: {test.tests.dissolution}%</div>
                    )}
                    {test.tests.sterility !== undefined && (
                      <div>Sterility: {test.tests.sterility ? 'Yes' : 'No'}</div>
                    )}
                    {test.tests.authenticityVerified !== undefined && (
                      <div>Authenticity: {test.tests.authenticityVerified ? 'Verified' : 'Not Verified'}</div>
                    )}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 12, color: INDUSTRIAL_THEME.textPrimarySecondary }}>
                    Tested: {new Date(test.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Map */}
        {prov && (prov.manufacturingEvents.length > 0 || prov.distributionSteps.length > 0) && (
          <div style={{
            background: INDUSTRIAL_THEME.surface,
            borderRadius: 12,
            padding: 32,
            marginBottom: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          }}>
            <h2 style={{ margin: '0 0 24px 0', color: INDUSTRIAL_THEME.textPrimary }}>Supply Chain Locations</h2>
            <MapContainer
              center={mapCenter}
              zoom={prov.distributionSteps.length > 1 ? 6 : 8}
              style={{ height: 400, width: '100%', borderRadius: 8, border: `1px solid ${INDUSTRIAL_THEME.border}` }}
            >
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {prov.manufacturingEvents.map((e) => (
                <Marker key={e.id} position={e.facilityLocation}>
                  <Popup>
                    <div>
                      <strong>🏭 Manufacturing</strong><br />
                      {e.manufacturerName}<br />
                      {new Date(e.timestamp).toLocaleDateString()}
                    </div>
                  </Popup>
                </Marker>
              ))}
              {prov.distributionSteps.map((s) => (
                <Marker key={s.id} position={s.facilityLocation}>
                  <Popup>
                    <div>
                      <strong>{s.stepType}</strong><br />
                      {s.facilityName}<br />
                      {new Date(s.timestamp).toLocaleDateString()}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        )}
      </div>
    </div>
  );
}
