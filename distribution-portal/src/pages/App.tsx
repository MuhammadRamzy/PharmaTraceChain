import React, { useEffect, useState } from 'react';
import { INDUSTRIAL_THEME, componentStyles } from '../theme';

type BatchInfo = {
  batchId: string;
  productName: string;
  quantity: number;
  serialNumbers: string[];
  timestamp: string;
};

type DistributionStep = {
  batchId: string;
  serialNumber?: string;
  stepType: 'WAREHOUSE' | 'DISTRIBUTOR' | 'PHARMACY' | 'HOSPITAL' | 'RETAIL';
  facilityId: string;
  facilityName: string;
  facilityLocation: { lat: number; lng: number };
  timestamp: string;
  temperature?: number;
  humidity?: number;
  authorizedPerson: string;
};

const FACILITY_TYPES = [
  { value: 'WAREHOUSE', label: '📦 Warehouse', icon: '📦' },
  { value: 'DISTRIBUTOR', label: '🚚 Distributor', icon: '🚚' },
  { value: 'PHARMACY', label: '💊 Pharmacy', icon: '💊' },
  { value: 'HOSPITAL', label: '🏥 Hospital', icon: '🏥' },
  { value: 'RETAIL', label: '🏪 Retail Store', icon: '🏪' },
];

const AUTHORIZED_FACILITIES = [
  { id: 'WH-001', name: 'Central Warehouse', location: { lat: 19.0760, lng: 72.8777 } },
  { id: 'WH-002', name: 'Regional Warehouse', location: { lat: 12.9716, lng: 77.5946 } },
  { id: 'DIST-001', name: 'Regional Distributor', location: { lat: 12.9716, lng: 77.5946 } },
  { id: 'PHARM-001', name: 'City Pharmacy', location: { lat: 18.5204, lng: 73.8567 } },
  { id: 'HOSP-001', name: 'City Hospital', location: { lat: 19.0760, lng: 72.8777 } },
];

export default function App() {
  const [step, setStep] = useState<'batch' | 'details' | 'location' | 'conditions' | 'review'>('batch');
  const [batches, setBatches] = useState<BatchInfo[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<BatchInfo | null>(null);
  const [selectedSerial, setSelectedSerial] = useState<string>('');
  const [stepType, setStepType] = useState<'WAREHOUSE' | 'DISTRIBUTOR' | 'PHARMACY' | 'HOSPITAL' | 'RETAIL'>('WAREHOUSE');
  const [facilityId, setFacilityId] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [manualLat, setManualLat] = useState<string>('');
  const [manualLng, setManualLng] = useState<string>('');
  const [useManualLocation, setUseManualLocation] = useState(false);
  const [temperature, setTemperature] = useState<string>('');
  const [humidity, setHumidity] = useState<string>('');
  const [authorizedPerson, setAuthorizedPerson] = useState('');
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info' | null; message: string }>({ type: null, message: '' });
  const [loading, setLoading] = useState(false);
  const [loadingBatches, setLoadingBatches] = useState(true);

  useEffect(() => {
    loadBatches();
    if (!useManualLocation && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => setStatus({ type: 'info', message: 'Location not available - use manual entry' }),
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  }, [useManualLocation]);

  const loadBatches = async () => {
    try {
      setLoadingBatches(true);
      const res = await fetch('/api/distribution/batches');
      if (res.ok) {
        const data = await res.json();
        setBatches(data);
      }
    } catch (e: any) {
      setStatus({ type: 'error', message: 'Failed to load batches' });
    } finally {
      setLoadingBatches(false);
    }
  };

  const validateStep = (): boolean => {
    if (step === 'batch' && !selectedBatch) {
      setStatus({ type: 'error', message: 'Please select a batch' });
      return false;
    }
    if (step === 'details' && (!facilityId.trim() || !facilityName.trim() || !authorizedPerson.trim())) {
      setStatus({ type: 'error', message: 'Please fill all required fields' });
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
    return true;
  };

  const nextStep = () => {
    if (validateStep()) {
      setStatus({ type: null, message: '' });
      const steps: Array<'batch' | 'details' | 'location' | 'conditions' | 'review'> = ['batch', 'details', 'location', 'conditions', 'review'];
      const currentIndex = steps.indexOf(step);
      if (currentIndex < steps.length - 1) {
        setStep(steps[currentIndex + 1]);
      }
    }
  };

  const prevStep = () => {
    const steps: Array<'batch' | 'details' | 'location' | 'conditions' | 'review'> = ['batch', 'details', 'location', 'conditions', 'review'];
    const currentIndex = steps.indexOf(step);
    if (currentIndex > 0) {
      setStep(steps[currentIndex - 1]);
    }
  };

  const submit = async () => {
    setLoading(true);
    setStatus({ type: 'info', message: 'Recording distribution step to blockchain...' });
    
    let finalCoords: { lat: number; lng: number };
    if (useManualLocation) {
      finalCoords = { lat: parseFloat(manualLat), lng: parseFloat(manualLng) };
    } else {
      finalCoords = coords || { lat: 19.0760, lng: 72.8777 };
    }

    try {
      const res = await fetch('/api/distribution', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: selectedBatch!.batchId,
          serialNumber: selectedSerial || undefined,
          stepType: stepType,
          facilityId: facilityId,
          facilityName: facilityName,
          facilityLocation: finalCoords,
          timestamp: new Date().toISOString(),
          temperature: temperature ? parseFloat(temperature) : undefined,
          humidity: humidity ? parseFloat(humidity) : undefined,
          authorizedPerson: authorizedPerson,
        }),
      });

      if (!res.ok) {
        let errorMessage = 'Failed to record distribution step';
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

      const result = await res.json();
      setStatus({ type: 'success', message: `Distribution step recorded successfully! Transaction ID: ${result.id}` });
      
      // Reset form after 2 seconds
      setTimeout(() => {
        setStep('batch');
        setSelectedBatch(null);
        setSelectedSerial('');
        setFacilityId('');
        setFacilityName('');
        setAuthorizedPerson('');
        setTemperature('');
        setHumidity('');
        setStatus({ type: null, message: '' });
        loadBatches();
      }, 2000);
    } catch (e: any) {
      setStatus({ type: 'error', message: e.message || 'Failed to record distribution step' });
    } finally {
      setLoading(false);
    }
  };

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
                Distribution & Transit Portal
              </h1>
              <p style={{ margin: '8px 0 0 0', opacity: 0.8, fontSize: '14px' }}>
                Record supply chain transit steps with geofencing and quality monitoring
              </p>
            </div>
            <nav style={{ display: 'flex', gap: '24px' }}>
              <a href="/dashboard" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Dashboard</a>
              <a href="/collectors" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Manufacturing</a>
              <a href="/consumer" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Consumer</a>
              <a href="/logs" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Blockchain Logs</a>
            </nav>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>
        {/* Progress Indicator */}
        <div style={{ ...componentStyles.card, marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {['batch', 'details', 'location', 'conditions', 'review'].map((s, idx) => (
              <React.Fragment key={s}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                  <div style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    background: step === s ? INDUSTRIAL_THEME.accent : 
                               ['batch', 'details', 'location', 'conditions', 'review'].indexOf(step) > idx ? INDUSTRIAL_THEME.success : 
                               INDUSTRIAL_THEME.border,
                    color: step === s ? 'white' : 
                          ['batch', 'details', 'location', 'conditions', 'review'].indexOf(step) > idx ? 'white' : 
                          INDUSTRIAL_THEME.textSecondary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: '700',
                    fontSize: '14px',
                  }}>
                    {idx + 1}
                  </div>
                  <div style={{ 
                    marginTop: '8px', 
                    fontSize: '12px', 
                    color: step === s ? INDUSTRIAL_THEME.accent : INDUSTRIAL_THEME.textSecondary,
                    fontWeight: step === s ? '600' : '400',
                    textTransform: 'capitalize',
                  }}>
                    {s}
                  </div>
                </div>
                {idx < 4 && (
                  <div style={{
                    flex: 1,
                    height: '2px',
                    background: ['batch', 'details', 'location', 'conditions', 'review'].indexOf(step) > idx ? 
                               INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.border,
                    margin: '0 8px',
                    marginTop: '-20px',
                  }} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Status Message */}
        {status.type && (
          <div style={{
            ...componentStyles.card,
            marginBottom: '24px',
            background: status.type === 'success' ? `${INDUSTRIAL_THEME.success}15` :
                       status.type === 'error' ? `${INDUSTRIAL_THEME.danger}15` :
                       `${INDUSTRIAL_THEME.info}15`,
            border: `2px solid ${status.type === 'success' ? INDUSTRIAL_THEME.success :
                                   status.type === 'error' ? INDUSTRIAL_THEME.danger :
                                   INDUSTRIAL_THEME.info}`,
            color: status.type === 'success' ? INDUSTRIAL_THEME.success :
                   status.type === 'error' ? INDUSTRIAL_THEME.danger :
                   INDUSTRIAL_THEME.info,
          }}>
            {status.type === 'success' && '✓ '}
            {status.type === 'error' && '⚠️ '}
            {status.type === 'info' && 'ℹ️ '}
            {status.message}
          </div>
        )}

        {/* Step 1: Batch Selection */}
        {step === 'batch' && (
          <div style={componentStyles.card}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
              Select Batch
            </h2>
            <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
              Choose the batch or serial number to record distribution step
            </p>
            
            {loadingBatches ? (
              <div style={{ textAlign: 'center', padding: '40px', color: INDUSTRIAL_THEME.textSecondary }}>
                Loading batches...
              </div>
            ) : batches.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: INDUSTRIAL_THEME.textSecondary }}>
                <p>No batches available. Please create a manufacturing event first.</p>
                <a href="/collectors" style={{
                  display: 'inline-block',
                  marginTop: '16px',
                  padding: '12px 24px',
                  background: INDUSTRIAL_THEME.accent,
                  color: 'white',
                  textDecoration: 'none',
                  borderRadius: INDUSTRIAL_THEME.radius.md,
                  fontWeight: '600',
                }}>
                  Go to Manufacturing Portal
                </a>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: '24px' }}>
                  <label style={componentStyles.label}>Select Batch:</label>
                  <div style={{ display: 'grid', gap: '12px' }}>
                    {batches.map((batch) => (
                      <div
                        key={batch.batchId}
                        onClick={() => {
                          setSelectedBatch(batch);
                          setSelectedSerial('');
                        }}
                        style={{
                          padding: '16px',
                          background: selectedBatch?.batchId === batch.batchId ? 
                                     `${INDUSTRIAL_THEME.accent}15` : INDUSTRIAL_THEME.surfaceElevated,
                          border: `2px solid ${selectedBatch?.batchId === batch.batchId ? 
                                   INDUSTRIAL_THEME.accent : INDUSTRIAL_THEME.border}`,
                          borderRadius: INDUSTRIAL_THEME.radius.md,
                          cursor: 'pointer',
                          transition: INDUSTRIAL_THEME.transition,
                        }}
                        onMouseEnter={(e) => {
                          if (selectedBatch?.batchId !== batch.batchId) {
                            e.currentTarget.style.borderColor = INDUSTRIAL_THEME.accent;
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadowMd;
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (selectedBatch?.batchId !== batch.batchId) {
                            e.currentTarget.style.borderColor = INDUSTRIAL_THEME.border;
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = 'none';
                          }
                        }}
                      >
                        <div style={{ fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary, marginBottom: '4px' }}>
                          {batch.productName}
                        </div>
                        <div style={{ fontSize: '13px', color: INDUSTRIAL_THEME.textSecondary }}>
                          Batch: <strong>{batch.batchId}</strong> • Quantity: {batch.quantity} units
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedBatch && selectedBatch.serialNumbers.length > 0 && (
                  <div>
                    <label style={componentStyles.label}>Optional: Select Specific Serial Number:</label>
                    <select
                      value={selectedSerial}
                      onChange={(e) => setSelectedSerial(e.target.value)}
                      style={{
                        ...componentStyles.input,
                        marginBottom: '16px',
                      }}
                    >
                      <option value="">All units in batch</option>
                      {selectedBatch.serialNumbers.slice(0, 100).map((sn) => (
                        <option key={sn} value={sn}>{sn}</option>
                      ))}
                    </select>
                    {selectedBatch.serialNumbers.length > 100 && (
                      <p style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginTop: '-12px' }}>
                        Showing first 100 serial numbers. Leave empty to record for entire batch.
                      </p>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                  <button
                    onClick={nextStep}
                    disabled={!selectedBatch}
                    style={{
                      ...componentStyles.button,
                      ...componentStyles.buttonPrimary,
                      opacity: !selectedBatch ? 0.6 : 1,
                      cursor: !selectedBatch ? 'not-allowed' : 'pointer',
                    }}
                  >
                    Next: Facility Details →
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Step 2: Facility Details */}
        {step === 'details' && (
          <div style={componentStyles.card}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
              Facility Details
            </h2>
            <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
              Enter facility information and authorized personnel
            </p>

            <div style={{ marginBottom: '20px' }}>
              <label style={componentStyles.label}>Step Type:</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
                {FACILITY_TYPES.map((ft) => (
                  <button
                    key={ft.value}
                    onClick={() => setStepType(ft.value as any)}
                    style={{
                      ...componentStyles.button,
                      ...componentStyles.buttonSecondary,
                      background: stepType === ft.value ? `${INDUSTRIAL_THEME.accent}15` : INDUSTRIAL_THEME.surface,
                      borderColor: stepType === ft.value ? INDUSTRIAL_THEME.accent : INDUSTRIAL_THEME.border,
                      fontWeight: stepType === ft.value ? '700' : '400',
                    }}
                  >
                    <span style={{ fontSize: '20px', marginRight: '8px' }}>{ft.icon}</span>
                    {ft.label.split(' ')[1]}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={componentStyles.label}>Facility ID *</label>
              <input
                type="text"
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                placeholder="e.g., WH-001, DIST-001"
                style={componentStyles.input}
              />
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={componentStyles.label}>Facility Name *</label>
              <input
                type="text"
                value={facilityName}
                onChange={(e) => setFacilityName(e.target.value)}
                placeholder="e.g., Central Warehouse"
                style={componentStyles.input}
              />
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={componentStyles.label}>Authorized Person *</label>
              <input
                type="text"
                value={authorizedPerson}
                onChange={(e) => setAuthorizedPerson(e.target.value)}
                placeholder="Name of authorized personnel"
                style={componentStyles.input}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '24px' }}>
              <button onClick={prevStep} style={{ ...componentStyles.button, ...componentStyles.buttonSecondary }}>
                ← Previous
              </button>
              <button onClick={nextStep} style={{ ...componentStyles.button, ...componentStyles.buttonPrimary }}>
                Next: Location →
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Location */}
        {step === 'location' && (
          <div style={componentStyles.card}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
              Facility Location
            </h2>
            <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
              GPS coordinates for geofencing validation
            </p>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ ...componentStyles.label, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={useManualLocation}
                  onChange={(e) => setUseManualLocation(e.target.checked)}
                  style={{ width: '18px', height: '18px' }}
                />
                Use manual coordinates
              </label>
            </div>

            {useManualLocation ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <label style={componentStyles.label}>Latitude</label>
                  <input
                    type="number"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    placeholder="e.g., 19.0760"
                    step="0.0001"
                    style={componentStyles.input}
                  />
                </div>
                <div>
                  <label style={componentStyles.label}>Longitude</label>
                  <input
                    type="number"
                    value={manualLng}
                    onChange={(e) => setManualLng(e.target.value)}
                    placeholder="e.g., 72.8777"
                    step="0.0001"
                    style={componentStyles.input}
                  />
                </div>
              </div>
            ) : (
              <div style={{
                padding: '24px',
                background: INDUSTRIAL_THEME.surfaceElevated,
                borderRadius: INDUSTRIAL_THEME.radius.md,
                border: `1px solid ${INDUSTRIAL_THEME.border}`,
              }}>
                {coords ? (
                  <div>
                    <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>
                      GPS Location Detected:
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                      {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
                    </div>
                  </div>
                ) : (
                  <div style={{ color: INDUSTRIAL_THEME.textSecondary }}>
                    Waiting for GPS location... Please enable location services or use manual entry.
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '24px' }}>
              <button onClick={prevStep} style={{ ...componentStyles.button, ...componentStyles.buttonSecondary }}>
                ← Previous
              </button>
              <button onClick={nextStep} style={{ ...componentStyles.button, ...componentStyles.buttonPrimary }}>
                Next: Storage Conditions →
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Storage Conditions */}
        {step === 'conditions' && (
          <div style={componentStyles.card}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
              Storage Conditions
            </h2>
            <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
              Record temperature and humidity (optional but recommended)
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
              <div>
                <label style={componentStyles.label}>Temperature (°C)</label>
                <input
                  type="number"
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  placeholder="e.g., 25"
                  step="0.1"
                  style={componentStyles.input}
                />
                <p style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginTop: '4px' }}>
                  Safe range: -20°C to 40°C
                </p>
              </div>
              <div>
                <label style={componentStyles.label}>Humidity (%)</label>
                <input
                  type="number"
                  value={humidity}
                  onChange={(e) => setHumidity(e.target.value)}
                  placeholder="e.g., 60"
                  step="0.1"
                  style={componentStyles.input}
                />
                <p style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginTop: '4px' }}>
                  Maximum: 75%
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '24px' }}>
              <button onClick={prevStep} style={{ ...componentStyles.button, ...componentStyles.buttonSecondary }}>
                ← Previous
              </button>
              <button onClick={nextStep} style={{ ...componentStyles.button, ...componentStyles.buttonPrimary }}>
                Next: Review →
              </button>
            </div>
          </div>
        )}

        {/* Step 5: Review */}
        {step === 'review' && (
          <div style={componentStyles.card}>
            <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
              Review & Submit
            </h2>
            <p style={{ margin: '0 0 24px 0', fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
              Review all information before submitting to blockchain
            </p>

            <div style={{ display: 'grid', gap: '16px', marginBottom: '24px' }}>
              <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Batch</div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                  {selectedBatch?.batchId} - {selectedBatch?.productName}
                </div>
                {selectedSerial && (
                  <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginTop: '4px' }}>
                    Serial: {selectedSerial}
                  </div>
                )}
              </div>

              <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Step Type</div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                  {FACILITY_TYPES.find(ft => ft.value === stepType)?.icon} {stepType}
                </div>
              </div>

              <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Facility</div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                  {facilityName} ({facilityId})
                </div>
              </div>

              <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Location</div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                  {useManualLocation ? `${manualLat}, ${manualLng}` : coords ? `${coords.lat.toFixed(6)}, ${coords.lng.toFixed(6)}` : 'Not set'}
                </div>
              </div>

              {(temperature || humidity) && (
                <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                  <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Storage Conditions</div>
                  <div style={{ fontSize: '16px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                    {temperature && `Temperature: ${temperature}°C`}
                    {temperature && humidity && ' • '}
                    {humidity && `Humidity: ${humidity}%`}
                  </div>
                </div>
              )}

              <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>Authorized Person</div>
                <div style={{ fontSize: '16px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                  {authorizedPerson}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '24px' }}>
              <button 
                onClick={prevStep} 
                disabled={loading}
                style={{ ...componentStyles.button, ...componentStyles.buttonSecondary }}
              >
                ← Previous
              </button>
              <button
                onClick={submit}
                disabled={loading}
                style={{
                  ...componentStyles.button,
                  ...componentStyles.buttonPrimary,
                  opacity: loading ? 0.6 : 1,
                  cursor: loading ? 'not-allowed' : 'pointer',
                }}
              >
                {loading ? '⏳ Submitting to Blockchain...' : '✓ Submit to Blockchain'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

