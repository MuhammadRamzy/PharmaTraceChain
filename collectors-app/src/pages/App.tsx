import React, { useEffect, useState } from 'react';
import { PHARMACEUTICAL_DRUGS, PharmaceuticalDrug } from '../data/pharmaceuticalDrugs';
import { INDUSTRIAL_THEME, componentStyles } from '../theme';

export default function App() {
  const [step, setStep] = useState<'product' | 'batch' | 'location' | 'quality' | 'review'>('product');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [manualLat, setManualLat] = useState<string>('');
  const [manualLng, setManualLng] = useState<string>('');
  const [useManualLocation, setUseManualLocation] = useState(false);
  
  // Product fields
  const [selectedProduct, setSelectedProduct] = useState<PharmaceuticalDrug | null>(null);
  const [productId, setProductId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [quantity, setQuantity] = useState<number>(100);
  const [facilityId, setFacilityId] = useState('FAC-001');
  const [qualityPassed, setQualityPassed] = useState(true);
  const [checkedBy, setCheckedBy] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info' | null; message: string }>({ type: null, message: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!useManualLocation && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => setStatus({ type: 'info', message: 'Location not available - use manual entry' }),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  }, [useManualLocation]);

  useEffect(() => {
    if (productId) {
      const drug = PHARMACEUTICAL_DRUGS.find(d => d.productId === productId);
      if (drug) {
        setSelectedProduct(drug);
      }
    }
  }, [productId]);

  const generateSerialNumbers = (count: number, batchId: string): string[] => {
    const serials: string[] = [];
    for (let i = 1; i <= count; i++) {
      serials.push(`${batchId}-SN${String(i).padStart(6, '0')}`);
    }
    return serials;
  };

  const validateStep = (): boolean => {
    if (step === 'product' && !productId) {
      setStatus({ type: 'error', message: 'Please select a product' });
      return false;
    }
    if (step === 'batch' && (!batchId.trim() || quantity < 1)) {
      setStatus({ type: 'error', message: 'Please enter batch ID and quantity' });
      return false;
    }
    if (step === 'location') {
      if (useManualLocation) {
        const lat = parseFloat(manualLat);
        const lng = parseFloat(manualLng);
        if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          setStatus({ type: 'error', message: 'Please enter valid coordinates' });
          return false;
        }
      } else if (!coords) {
        setStatus({ type: 'error', message: 'Please wait for GPS or enter manually' });
        return false;
      }
    }
    if (step === 'quality' && !checkedBy.trim()) {
      setStatus({ type: 'error', message: 'Please enter quality checker name' });
      return false;
    }
    return true;
  };

  const nextStep = () => {
    if (validateStep()) {
      setStatus({ type: null, message: '' });
      const steps: Array<'product' | 'batch' | 'location' | 'quality' | 'review'> = ['product', 'batch', 'location', 'quality', 'review'];
      const currentIndex = steps.indexOf(step);
      if (currentIndex < steps.length - 1) {
        setStep(steps[currentIndex + 1]);
      }
    }
  };

  const prevStep = () => {
    const steps: Array<'product' | 'batch' | 'location' | 'quality' | 'review'> = ['product', 'batch', 'location', 'quality', 'review'];
    const currentIndex = steps.indexOf(step);
    if (currentIndex > 0) {
      setStep(steps[currentIndex - 1]);
    }
  };

  const submit = async () => {
    setLoading(true);
    setStatus({ type: 'info', message: 'Submitting to blockchain...' });
    
    let finalCoords: { lat: number; lng: number };
    if (useManualLocation) {
      finalCoords = { lat: parseFloat(manualLat), lng: parseFloat(manualLng) };
    } else {
      finalCoords = coords || { lat: 28.6139, lng: 77.2090 };
    }

    const serialNumbers = generateSerialNumbers(quantity, batchId);
    const mfgDate = new Date().toISOString();
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + (selectedProduct?.shelfLifeMonths || 36));

    try {
      // Register product
      await fetch('/api/manufacturing/product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: selectedProduct!.productId,
          productName: selectedProduct!.productName,
          activeIngredient: selectedProduct!.activeIngredient,
          dosageForm: selectedProduct!.dosageForm,
          strength: selectedProduct!.strength,
          manufacturerId: selectedProduct!.manufacturerId,
          manufacturerName: selectedProduct!.manufacturerName,
          manufacturingLicense: selectedProduct!.manufacturingLicense,
          expiryDate: expiryDate.toISOString(),
          batchNumber: batchId,
          mfgDate: mfgDate,
        }),
      });

      // Record manufacturing event
      const res = await fetch('/api/manufacturing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: batchId,
          productId: selectedProduct!.productId,
          productName: selectedProduct!.productName,
          manufacturerId: selectedProduct!.manufacturerId,
          manufacturerName: selectedProduct!.manufacturerName,
          facilityId: facilityId,
          facilityLocation: finalCoords,
          timestamp: mfgDate,
          quantity: quantity,
          serialNumbers: serialNumbers,
          qualityChecks: {
            passed: qualityPassed,
            checkedBy: checkedBy,
            notes: qualityPassed ? 'All quality checks passed' : 'Quality checks failed',
          },
        }),
      });
      
      if (!res.ok) {
        let errorMessage = 'Failed to submit';
        try {
          const errorData = await res.json();
          errorMessage = errorData.error || errorMessage;
        } catch {
          try {
            errorMessage = await res.text() || errorMessage;
          } catch {
            // Use default error message
          }
        }
        throw new Error(errorMessage);
      }
      
      setStatus({ 
        type: 'success', 
        message: `Manufacturing event recorded successfully!\nBatch: ${batchId}\nQuantity: ${quantity} units\nSerial Numbers: ${serialNumbers.length} generated\n\nView serial numbers and QR codes in the Dashboard.` 
      });
      
      // Store generated serial numbers for display
      (window as any).lastGeneratedSerials = serialNumbers;
      (window as any).lastBatchId = batchId;
      
      // Move to success view
      setStep('review');
    } catch (e: any) {
      setStatus({ type: 'error', message: e.message || 'Failed to submit' });
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { id: 'product', label: 'Product', icon: '💊' },
    { id: 'batch', label: 'Batch', icon: '📦' },
    { id: 'location', label: 'Location', icon: '📍' },
    { id: 'quality', label: 'Quality', icon: '✓' },
    { id: 'review', label: 'Review', icon: '👁️' },
  ];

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
                Manufacturing Portal
              </h1>
              <p style={{ margin: '8px 0 0 0', opacity: 0.8, fontSize: '14px' }}>
                Record pharmaceutical manufacturing events on blockchain
              </p>
            </div>
            <nav style={{ display: 'flex', gap: '24px' }}>
              <a href="/dashboard" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Dashboard</a>
              <a href="/distribution" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Distribution</a>
              <a href="/consumer" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Consumer</a>
              <a href="/logs" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Logs</a>
            </nav>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>
        {/* Progress Steps */}
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          marginBottom: '40px',
          position: 'relative',
        }}>
          {steps.map((s, idx) => {
            const isActive = step === s.id;
            const isCompleted = steps.findIndex(st => st.id === step) > idx;
            return (
              <React.Fragment key={s.id}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '50%',
                    background: isActive ? INDUSTRIAL_THEME.accent : isCompleted ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.surface,
                    color: isActive || isCompleted ? 'white' : INDUSTRIAL_THEME.textSecondary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '20px',
                    fontWeight: '600',
                    border: `2px solid ${isActive ? INDUSTRIAL_THEME.accent : isCompleted ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.border}`,
                    transition: INDUSTRIAL_THEME.transition,
                    zIndex: 2,
                  }}>
                    {isCompleted ? '✓' : s.icon}
                  </div>
                  <div style={{
                    marginTop: '8px',
                    fontSize: '12px',
                    fontWeight: isActive ? '600' : '400',
                    color: isActive ? INDUSTRIAL_THEME.textPrimary : INDUSTRIAL_THEME.textSecondary,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                  }}>
                    {s.label}
                  </div>
                </div>
                {idx < steps.length - 1 && (
                  <div style={{
                    position: 'absolute',
                    top: '24px',
                    left: `${(idx + 1) * (100 / steps.length)}%`,
                    width: `${100 / steps.length - 10}%`,
                    height: '2px',
                    background: isCompleted ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.border,
                    transform: 'translateX(-50%)',
                    zIndex: 1,
                  }} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Main Card */}
        <div style={componentStyles.card}>
          {/* Product Selection Step */}
          {step === 'product' && (
            <div>
              <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                Select Pharmaceutical Product
              </h2>
              <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                Choose from the database of registered pharmaceutical products
              </p>
              
              <div style={{ marginBottom: '24px' }}>
                <label style={componentStyles.label}>Product *</label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  style={{
                    ...componentStyles.input,
                    cursor: 'pointer',
                  }}
                  onFocus={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.accent}
                  onBlur={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.border}
                >
                  <option value="">-- Select Product --</option>
                  {PHARMACEUTICAL_DRUGS.map((drug) => (
                    <option key={drug.productId} value={drug.productId}>
                      {drug.productName} • {drug.activeIngredient} {drug.strength} • {drug.category}
                    </option>
                  ))}
                </select>
              </div>

              {selectedProduct && (
                <div style={{
                  padding: '20px',
                  background: INDUSTRIAL_THEME.surfaceElevated,
                  borderRadius: INDUSTRIAL_THEME.radius.md,
                  border: `1px solid ${INDUSTRIAL_THEME.border}`,
                }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', fontSize: '14px' }}>
                    <div>
                      <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Active Ingredient</div>
                      <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedProduct.activeIngredient}</div>
                    </div>
                    <div>
                      <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Dosage Form</div>
                      <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedProduct.dosageForm}</div>
                    </div>
                    <div>
                      <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Strength</div>
                      <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedProduct.strength}</div>
                    </div>
                    <div>
                      <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Category</div>
                      <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedProduct.category}</div>
                    </div>
                    <div>
                      <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Manufacturer</div>
                      <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedProduct.manufacturerName}</div>
                    </div>
                    <div>
                      <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Shelf Life</div>
                      <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedProduct.shelfLifeMonths} months</div>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Storage Conditions</div>
                      <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedProduct.storageConditions}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Batch Step */}
          {step === 'batch' && (
            <div>
              <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                Batch Information
              </h2>
              <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                Enter batch details and manufacturing quantity
              </p>
              
              <div style={{ marginBottom: '24px' }}>
                <label style={componentStyles.label}>Batch ID *</label>
                <input
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value.toUpperCase())}
                  placeholder="e.g. PARA-500-BATCH-001"
                  style={componentStyles.input}
                  onFocus={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.accent}
                  onBlur={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.border}
                />
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={componentStyles.label}>Quantity (units) *</label>
                <input
                  type="number"
                  min="1"
                  max="1000000"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  style={componentStyles.input}
                  onFocus={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.accent}
                  onBlur={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.border}
                />
                <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary }}>
                  {quantity} unique serial numbers will be generated automatically
                </p>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={componentStyles.label}>Facility ID *</label>
                <input
                  value={facilityId}
                  onChange={(e) => setFacilityId(e.target.value.toUpperCase())}
                  placeholder="e.g. FAC-001"
                  style={componentStyles.input}
                  onFocus={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.accent}
                  onBlur={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.border}
                />
              </div>
            </div>
          )}

          {/* Location Step */}
          {step === 'location' && (
            <div>
              <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                Manufacturing Location
              </h2>
              <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                Verify geofencing compliance for manufacturing facility
              </p>
              
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={useManualLocation}
                    onChange={(e) => {
                      setUseManualLocation(e.target.checked);
                      if (e.target.checked) setCoords(null);
                    }}
                    style={{ cursor: 'pointer' }}
                  />
                  <span style={{ fontSize: '14px', fontWeight: '500' }}>Enter coordinates manually</span>
                </label>
              </div>

              {useManualLocation ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <label style={componentStyles.label}>Latitude *</label>
                    <input
                      type="number"
                      step="any"
                      value={manualLat}
                      onChange={(e) => setManualLat(e.target.value)}
                      placeholder="e.g. 28.6139"
                      style={componentStyles.input}
                      onFocus={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.accent}
                      onBlur={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.border}
                    />
                  </div>
                  <div>
                    <label style={componentStyles.label}>Longitude *</label>
                    <input
                      type="number"
                      step="any"
                      value={manualLng}
                      onChange={(e) => setManualLng(e.target.value)}
                      placeholder="e.g. 77.2090"
                      style={componentStyles.input}
                      onFocus={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.accent}
                      onBlur={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.border}
                    />
                  </div>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div>
                    <label style={componentStyles.label}>Latitude (GPS)</label>
                    <input
                      type="text"
                      value={coords?.lat?.toFixed(6) ?? 'Detecting...'}
                      readOnly
                      style={{ ...componentStyles.input, background: coords ? INDUSTRIAL_THEME.surface : INDUSTRIAL_THEME.surfaceElevated }}
                    />
                  </div>
                  <div>
                    <label style={componentStyles.label}>Longitude (GPS)</label>
                    <input
                      type="text"
                      value={coords?.lng?.toFixed(6) ?? 'Detecting...'}
                      readOnly
                      style={{ ...componentStyles.input, background: coords ? INDUSTRIAL_THEME.surface : INDUSTRIAL_THEME.surfaceElevated }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quality Step */}
          {step === 'quality' && (
            <div>
              <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                Quality Assurance
              </h2>
              <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                Confirm quality checks and assign quality checker
              </p>
              
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                  <input
                    type="checkbox"
                    checked={qualityPassed}
                    onChange={(e) => setQualityPassed(e.target.checked)}
                    style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                  />
                  <div>
                    <div style={{ fontWeight: '600', marginBottom: '4px' }}>All quality checks passed</div>
                    <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary }}>
                      USP/EP standards compliance verified
                    </div>
                  </div>
                </label>
              </div>

              <div>
                <label style={componentStyles.label}>Quality Checker Name *</label>
                <input
                  value={checkedBy}
                  onChange={(e) => setCheckedBy(e.target.value)}
                  placeholder="Enter quality checker name"
                  style={componentStyles.input}
                  onFocus={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.accent}
                  onBlur={(e) => e.target.style.borderColor = INDUSTRIAL_THEME.border}
                />
              </div>
            </div>
          )}

          {/* Review Step */}
          {step === 'review' && (
            <div>
              {status.type === 'success' ? (
                <div>
                  <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                    Manufacturing Event Recorded Successfully!
                  </h2>
                  <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                    Your manufacturing event has been recorded on the blockchain
                  </p>
                  
                  <div style={{ marginBottom: '24px', padding: '20px', background: `${INDUSTRIAL_THEME.success}15`, borderRadius: INDUSTRIAL_THEME.radius.md, border: `1px solid ${INDUSTRIAL_THEME.success}` }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                      <div>
                        <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Batch ID</div>
                        <div style={{ fontSize: '18px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>{batchId}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Quantity</div>
                        <div style={{ fontSize: '18px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>{quantity} units</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Serial Numbers</div>
                        <div style={{ fontSize: '18px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                          {(window as any).lastGeneratedSerials?.length || quantity} generated
                        </div>
                      </div>
                    </div>
                    
                    <div style={{ marginTop: '20px', paddingTop: '20px', borderTop: `1px solid ${INDUSTRIAL_THEME.border}` }}>
                      <div style={{ fontSize: '14px', fontWeight: '600', marginBottom: '12px', color: INDUSTRIAL_THEME.textPrimary }}>
                        Next Steps:
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                        <li>View all serial numbers and QR codes in the <a href="/dashboard" style={{ color: INDUSTRIAL_THEME.accent, textDecoration: 'none' }}>Dashboard</a></li>
                        <li>Download QR codes for each serial number</li>
                        <li>Track distribution through the supply chain</li>
                        <li>Consumers can verify products using QR codes</li>
                      </ul>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <a
                      href="/dashboard"
                      style={{
                        ...componentStyles.button,
                        ...componentStyles.buttonPrimary,
                        textDecoration: 'none',
                        display: 'inline-block',
                      }}
                    >
                      View in Dashboard
                    </a>
                    <button
                      onClick={() => {
                        setStep('product');
                        setProductId('');
                        setBatchId('');
                        setQuantity(100);
                        setCheckedBy('');
                        setQualityPassed(true);
                        setStatus({ type: null, message: '' });
                        (window as any).lastGeneratedSerials = null;
                        (window as any).lastBatchId = null;
                      }}
                      style={{
                        ...componentStyles.button,
                        ...componentStyles.buttonSecondary,
                      }}
                    >
                      Create New Event
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                    Review & Submit
                  </h2>
                  <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                    Review all information before submitting to blockchain
                  </p>
                  
                  <div style={{ display: 'grid', gap: '16px' }}>
                    <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                      <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Product</div>
                      <div style={{ fontWeight: '600' }}>{selectedProduct?.productName}</div>
                    </div>
                    <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                      <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Batch ID</div>
                      <div style={{ fontWeight: '600' }}>{batchId}</div>
                    </div>
                    <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                      <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Quantity</div>
                      <div style={{ fontWeight: '600' }}>{quantity} units</div>
                    </div>
                    <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                      <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Location</div>
                      <div style={{ fontWeight: '600' }}>
                        {useManualLocation 
                          ? `${parseFloat(manualLat).toFixed(6)}, ${parseFloat(manualLng).toFixed(6)}`
                          : coords ? `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}` : 'Not set'
                        }
                      </div>
                    </div>
                    <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                      <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Quality Checker</div>
                      <div style={{ fontWeight: '600' }}>{checkedBy}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Status Message */}
          {status.message && (
            <div style={{
              marginTop: '24px',
              padding: '16px',
              borderRadius: INDUSTRIAL_THEME.radius.md,
              background: status.type === 'success' ? `${INDUSTRIAL_THEME.success}15` : 
                         status.type === 'error' ? `${INDUSTRIAL_THEME.danger}15` : 
                         `${INDUSTRIAL_THEME.info}15`,
              border: `1px solid ${status.type === 'success' ? INDUSTRIAL_THEME.success : 
                              status.type === 'error' ? INDUSTRIAL_THEME.danger : 
                              INDUSTRIAL_THEME.info}`,
              color: status.type === 'success' ? INDUSTRIAL_THEME.success : 
                     status.type === 'error' ? INDUSTRIAL_THEME.danger : 
                     INDUSTRIAL_THEME.info,
              fontSize: '14px',
              whiteSpace: 'pre-wrap',
            }}>
              {status.message}
            </div>
          )}

          {/* Navigation Buttons */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '32px', gap: '12px' }}>
            <button
              onClick={prevStep}
              disabled={step === 'product'}
              style={{
                ...componentStyles.button,
                ...componentStyles.buttonSecondary,
                opacity: step === 'product' ? 0.5 : 1,
                cursor: step === 'product' ? 'not-allowed' : 'pointer',
              }}
            >
              Previous
            </button>
            {step !== 'review' ? (
              <button
                onClick={nextStep}
                style={{
                  ...componentStyles.button,
                  ...componentStyles.buttonPrimary,
                  marginLeft: 'auto',
                }}
                onMouseEnter={(e) => {
                  if (step !== 'product') {
                    e.currentTarget.style.background = INDUSTRIAL_THEME.accentHover;
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = INDUSTRIAL_THEME.accent;
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                Next
              </button>
            ) : (
              <button
                onClick={submit}
                disabled={loading}
                style={{
                  ...componentStyles.button,
                  ...componentStyles.buttonPrimary,
                  marginLeft: 'auto',
                  opacity: loading ? 0.7 : 1,
                  cursor: loading ? 'wait' : 'pointer',
                }}
                onMouseEnter={(e) => {
                  if (!loading) {
                    e.currentTarget.style.background = INDUSTRIAL_THEME.accentHover;
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = INDUSTRIAL_THEME.accent;
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                {loading ? 'Submitting...' : 'Submit to Blockchain'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
