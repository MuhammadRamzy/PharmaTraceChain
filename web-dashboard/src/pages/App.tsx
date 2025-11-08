import React, { useEffect, useState } from 'react';
import { INDUSTRIAL_THEME, componentStyles } from '../theme';

type ManufacturingEvent = {
  id: string;
  batchId: string;
  productId: string;
  productName: string;
  manufacturerId: string;
  manufacturerName: string;
  facilityId: string;
  facilityLocation: { lat: number; lng: number };
  timestamp: string;
  quantity: number;
  serialNumbers: string[];
  qualityChecks: {
    passed: boolean;
    checkedBy: string;
    notes?: string;
  };
};

type DistributionStep = {
  id: string;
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

type Provenance = {
  batchId: string;
  serialNumber?: string;
  productInfo: any;
  manufacturingEvents: ManufacturingEvent[];
  distributionSteps: DistributionStep[];
  qualityTests: any[];
  authenticationEvents: any[];
  recallEvents: any[];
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

export default function App() {
  const [events, setEvents] = useState<ManufacturingEvent[]>([]);
  const [distributionSteps, setDistributionSteps] = useState<DistributionStep[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<ManufacturingEvent | null>(null);
  const [provenance, setProvenance] = useState<Provenance | null>(null);
  const [stats, setStats] = useState<any>({ totalBatches: 0, totalManufacturingEvents: 0, totalProductsManufactured: 0, totalDistributionSteps: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'manufacturing' | 'distribution' | 'overview'>('overview');

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [eventsRes, statsRes, distributionRes] = await Promise.all([
        fetch('/api/dashboard/events'),
        fetch('/api/dashboard/stats'),
        fetch('/api/dashboard/distribution'),
      ]);
      
      if (!eventsRes.ok) {
        throw new Error(`Failed to fetch events: ${eventsRes.status}`);
      }
      if (!statsRes.ok) {
        throw new Error(`Failed to fetch stats: ${statsRes.status}`);
      }
      
      const eventsData = await eventsRes.json();
      const statsData = await statsRes.json();
      const distributionData = distributionRes.ok ? await distributionRes.json() : [];
      
      // Ensure events is an array
      setEvents(Array.isArray(eventsData) ? eventsData : []);
      setDistributionSteps(Array.isArray(distributionData) ? distributionData : []);
      setStats(statsData || { totalBatches: 0, totalManufacturingEvents: 0, totalProductsManufactured: 0, totalDistributionSteps: 0 });
      setLoading(false);
    } catch (e: any) {
      console.error('Failed to load data:', e);
      setError(e.message || 'Failed to load dashboard data');
      setEvents([]);
      setDistributionSteps([]);
      setStats({ totalBatches: 0, totalManufacturingEvents: 0, totalProductsManufactured: 0, totalDistributionSteps: 0 });
      setLoading(false);
    }
  };

  const loadProvenance = async (batchId: string) => {
    try {
      const res = await fetch(`/api/provenance/batch/${encodeURIComponent(batchId)}`);
      if (res.ok) {
        const data = await res.json();
        setProvenance(data);
      }
    } catch (e: any) {
      console.error('Failed to load provenance:', e);
    }
  };

  useEffect(() => {
    console.log('Dashboard App mounted');
    loadData();
    const interval = setInterval(loadData, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      loadProvenance(selectedEvent.batchId);
    }
  }, [selectedEvent]);

  const getQRCodeUrl = (serialNumber: string) => {
    return `/api/qrcode/serial/${encodeURIComponent(serialNumber)}.png`;
  };

  const downloadQRCode = (serialNumber: string) => {
    const link = document.createElement('a');
    link.href = getQRCodeUrl(serialNumber);
    link.download = `QR-${serialNumber}.png`;
    link.click();
  };

  // Ensure theme is loaded
  if (!INDUSTRIAL_THEME || !componentStyles) {
    return (
      <div style={{ padding: '24px', textAlign: 'center' }}>
        <p>Loading theme...</p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: INDUSTRIAL_THEME.background }}>
      {/* Header */}
      <div style={{ 
        background: INDUSTRIAL_THEME.primaryDark, 
        color: 'white', 
        padding: '24px 0',
        borderBottom: `3px solid ${INDUSTRIAL_THEME.accent}`,
      }}>
        <div style={{ maxWidth: 1400, margin: '0 auto', padding: '0 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '700', letterSpacing: '-0.5px' }}>
                Pharmaceutical Dashboard
              </h1>
              <p style={{ margin: '8px 0 0 0', opacity: 0.8, fontSize: '14px' }}>
                Monitor manufacturing events, serial numbers, and supply chain traceability
              </p>
            </div>
            <nav style={{ display: 'flex', gap: '24px' }}>
              <a href="/collectors" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Manufacturing</a>
              <a href="/distribution" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Distribution</a>
              <a href="/consumer" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Consumer</a>
              <a href="/logs" style={{ color: 'white', textDecoration: 'none', fontSize: '14px', fontWeight: '500' }}>Blockchain Logs</a>
            </nav>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1400, margin: '0 auto', padding: '32px 24px' }}>
        {/* Error Message */}
        {error && (
          <div style={{
            padding: '16px',
            background: `${INDUSTRIAL_THEME.danger}15`,
            border: `1px solid ${INDUSTRIAL_THEME.danger}`,
            borderRadius: INDUSTRIAL_THEME.radius.md,
            color: INDUSTRIAL_THEME.danger,
            marginBottom: '24px',
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Statistics Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '32px' }}>
            <div style={componentStyles.card}>
              <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Total Batches
              </div>
              <div style={{ fontSize: '32px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                {stats.totalBatches || 0}
              </div>
            </div>
            <div style={componentStyles.card}>
              <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Manufacturing Events
              </div>
              <div style={{ fontSize: '32px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                {stats.totalManufacturingEvents || 0}
              </div>
            </div>
            <div style={componentStyles.card}>
              <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Products Manufactured
              </div>
              <div style={{ fontSize: '32px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                {stats.totalProductsManufactured || 0}
              </div>
            </div>
            <div style={componentStyles.card}>
              <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Distribution Steps
              </div>
              <div style={{ fontSize: '32px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                {stats.totalDistributionSteps || 0}
              </div>
            </div>
          </div>

        {/* Tabs for Overview, Manufacturing, Distribution */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', gap: '8px', borderBottom: `2px solid ${INDUSTRIAL_THEME.border}` }}>
            <button
              onClick={() => setActiveTab('overview')}
              style={{
                padding: '12px 24px',
                background: 'transparent',
                border: 'none',
                borderBottom: `3px solid ${activeTab === 'overview' ? INDUSTRIAL_THEME.accent : 'transparent'}`,
                color: activeTab === 'overview' ? INDUSTRIAL_THEME.accent : INDUSTRIAL_THEME.textSecondary,
                fontWeight: activeTab === 'overview' ? '700' : '500',
                cursor: 'pointer',
                fontSize: '14px',
                transition: INDUSTRIAL_THEME.transition,
              }}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('manufacturing')}
              style={{
                padding: '12px 24px',
                background: 'transparent',
                border: 'none',
                borderBottom: `3px solid ${activeTab === 'manufacturing' ? INDUSTRIAL_THEME.accent : 'transparent'}`,
                color: activeTab === 'manufacturing' ? INDUSTRIAL_THEME.accent : INDUSTRIAL_THEME.textSecondary,
                fontWeight: activeTab === 'manufacturing' ? '700' : '500',
                cursor: 'pointer',
                fontSize: '14px',
                transition: INDUSTRIAL_THEME.transition,
              }}
            >
              Manufacturing ({events.length})
            </button>
            <button
              onClick={() => setActiveTab('distribution')}
              style={{
                padding: '12px 24px',
                background: 'transparent',
                border: 'none',
                borderBottom: `3px solid ${activeTab === 'distribution' ? INDUSTRIAL_THEME.accent : 'transparent'}`,
                color: activeTab === 'distribution' ? INDUSTRIAL_THEME.accent : INDUSTRIAL_THEME.textSecondary,
                fontWeight: activeTab === 'distribution' ? '700' : '500',
                cursor: 'pointer',
                fontSize: '14px',
                transition: INDUSTRIAL_THEME.transition,
              }}
            >
              Distribution ({distributionSteps.length})
            </button>
          </div>
        </div>

        {/* Overview Tab - Combined Timeline */}
        {activeTab === 'overview' && (
          <div style={componentStyles.card}>
            <h2 style={{ margin: '0 0 24px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
              Complete Supply Chain Overview
            </h2>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '40px', color: INDUSTRIAL_THEME.textSecondary }}>
                Loading...
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '16px' }}>
                {/* Combined timeline of manufacturing and distribution */}
                {[
                  ...events.map(e => ({ ...e, type: 'manufacturing' as const })),
                  ...distributionSteps.map(s => ({ ...s, type: 'distribution' as const }))
                ]
                  .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                  .slice(0, 20)
                  .map((item) => {
                    const isManufacturing = item.type === 'manufacturing';
                    const event = isManufacturing ? item as ManufacturingEvent : null;
                    const step = !isManufacturing ? item as DistributionStep : null;
                    
                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: '16px',
                          background: INDUSTRIAL_THEME.surfaceElevated,
                          border: `2px solid ${isManufacturing ? INDUSTRIAL_THEME.primary : INDUSTRIAL_THEME.accent}`,
                          borderRadius: INDUSTRIAL_THEME.radius.md,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                              <span style={{ fontSize: '20px' }}>
                                {isManufacturing ? '🏭' : 
                                 step?.stepType === 'WAREHOUSE' ? '📦' :
                                 step?.stepType === 'DISTRIBUTOR' ? '🚚' :
                                 step?.stepType === 'PHARMACY' ? '💊' :
                                 step?.stepType === 'HOSPITAL' ? '🏥' :
                                 step?.stepType === 'RETAIL' ? '🏪' : '📍'}
                              </span>
                              <strong style={{ fontSize: '16px', color: INDUSTRIAL_THEME.textPrimary }}>
                                {isManufacturing ? 'Manufacturing' : step?.stepType || 'Distribution'}
                              </strong>
                            </div>
                            {isManufacturing ? (
                              <>
                                <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                                  <strong>Product:</strong> {event?.productName}
                                </div>
                                <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                                  <strong>Batch:</strong> {event?.batchId}
                                </div>
                                <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                                  <strong>Quantity:</strong> {event?.quantity} units
                                </div>
                              </>
                            ) : (
                              <>
                                <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                                  <strong>Facility:</strong> {step?.facilityName} ({step?.facilityId})
                                </div>
                                <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                                  <strong>Batch:</strong> {step?.batchId}
                                  {step?.serialNumber && <span> • Serial: {step.serialNumber}</span>}
                                </div>
                                {(step?.temperature !== undefined || step?.humidity !== undefined) && (
                                  <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                                    {step.temperature !== undefined && <span>Temp: {step.temperature}°C</span>}
                                    {step.temperature !== undefined && step.humidity !== undefined && ' • '}
                                    {step.humidity !== undefined && <span>Humidity: {step.humidity}%</span>}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary }}>
                              {new Date(item.timestamp).toLocaleDateString()}
                            </div>
                            <div style={{ fontSize: '11px', color: INDUSTRIAL_THEME.textTertiary }}>
                              {new Date(item.timestamp).toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* Manufacturing Events List */}
        {activeTab === 'manufacturing' && (
        <div style={componentStyles.card}>
          <h2 style={{ margin: '0 0 24px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
            Manufacturing Events
          </h2>
          
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: INDUSTRIAL_THEME.textSecondary }}>
              Loading...
            </div>
          ) : events.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: INDUSTRIAL_THEME.textSecondary }}>
              <p style={{ margin: '0 0 16px 0' }}>No manufacturing events recorded yet.</p>
              <a href="/collectors" style={{ 
                display: 'inline-block',
                padding: '12px 24px',
                background: INDUSTRIAL_THEME.accent,
                color: 'white',
                textDecoration: 'none',
                borderRadius: INDUSTRIAL_THEME.radius.md,
                fontWeight: '600',
              }}>
                Create Manufacturing Event
              </a>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '16px' }}>
              {events.map((event) => (
                <div
                  key={event.id}
                  onClick={() => setSelectedEvent(event)}
                  style={{
                    padding: '20px',
                    background: selectedEvent?.id === event.id ? INDUSTRIAL_THEME.surfaceElevated : INDUSTRIAL_THEME.surface,
                    border: `2px solid ${selectedEvent?.id === event.id ? INDUSTRIAL_THEME.accent : INDUSTRIAL_THEME.border}`,
                    borderRadius: INDUSTRIAL_THEME.radius.md,
                    cursor: 'pointer',
                    transition: INDUSTRIAL_THEME.transition,
                  }}
                  onMouseEnter={(e) => {
                    if (selectedEvent?.id !== event.id) {
                      e.currentTarget.style.borderColor = INDUSTRIAL_THEME.accent;
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadowMd;
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedEvent?.id !== event.id) {
                      e.currentTarget.style.borderColor = INDUSTRIAL_THEME.border;
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '12px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '18px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary, marginBottom: '8px' }}>
                        {event.productName}
                      </div>
                      <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                        Batch: <strong>{event.batchId}</strong>
                      </div>
                      <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                        Manufacturer: {event.manufacturerName}
                      </div>
                    </div>
                    <div style={{
                      padding: '6px 12px',
                      background: (event.qualityChecks?.passed) ? `${INDUSTRIAL_THEME.success}15` : `${INDUSTRIAL_THEME.danger}15`,
                      color: (event.qualityChecks?.passed) ? INDUSTRIAL_THEME.success : INDUSTRIAL_THEME.danger,
                      borderRadius: INDUSTRIAL_THEME.radius.full,
                      fontSize: '12px',
                      fontWeight: '600',
                    }}>
                      {(event.qualityChecks?.passed) ? '✓ Quality Passed' : '✗ Quality Failed'}
                    </div>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginTop: '16px', fontSize: '13px', color: INDUSTRIAL_THEME.textSecondary }}>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Quantity</div>
                      <div style={{ fontSize: '16px', fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{event.quantity} units</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Serial Numbers</div>
                      <div style={{ fontSize: '16px', fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{event.serialNumbers?.length || 0}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Manufactured</div>
                      <div style={{ fontSize: '16px', fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>
                        {new Date(event.timestamp).toLocaleDateString()}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>Quality Checker</div>
                      <div style={{ fontSize: '16px', fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{event.qualityChecks?.checkedBy || 'N/A'}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Distribution Steps List */}
        {activeTab === 'distribution' && (
        <div style={componentStyles.card}>
          <h2 style={{ margin: '0 0 24px 0', fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
            Distribution & Transit Steps
          </h2>
          
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: INDUSTRIAL_THEME.textSecondary }}>
              Loading...
            </div>
          ) : distributionSteps.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: INDUSTRIAL_THEME.textSecondary }}>
              <p style={{ margin: '0 0 16px 0' }}>No distribution steps recorded yet.</p>
              <a href="/distribution" style={{ 
                display: 'inline-block',
                padding: '12px 24px',
                background: INDUSTRIAL_THEME.accent,
                color: 'white',
                textDecoration: 'none',
                borderRadius: INDUSTRIAL_THEME.radius.md,
                fontWeight: '600',
              }}>
                Record Distribution Step
              </a>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '16px' }}>
              {distributionSteps.map((step) => (
                <div
                  key={step.id}
                  style={{
                    padding: '20px',
                    background: INDUSTRIAL_THEME.surface,
                    border: `2px solid ${INDUSTRIAL_THEME.border}`,
                    borderRadius: INDUSTRIAL_THEME.radius.md,
                    transition: INDUSTRIAL_THEME.transition,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = INDUSTRIAL_THEME.accent;
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = INDUSTRIAL_THEME.shadowMd;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = INDUSTRIAL_THEME.border;
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '12px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <span style={{ fontSize: '24px' }}>
                          {step.stepType === 'WAREHOUSE' && '📦'}
                          {step.stepType === 'DISTRIBUTOR' && '🚚'}
                          {step.stepType === 'PHARMACY' && '💊'}
                          {step.stepType === 'HOSPITAL' && '🏥'}
                          {step.stepType === 'RETAIL' && '🏪'}
                        </span>
                        <div style={{ fontSize: '18px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                          {step.stepType}
                        </div>
                      </div>
                      <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                        <strong>Facility:</strong> {step.facilityName} ({step.facilityId})
                      </div>
                      <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                        <strong>Batch:</strong> {step.batchId}
                        {step.serialNumber && (
                          <span> • <strong>Serial:</strong> {step.serialNumber}</span>
                        )}
                      </div>
                      <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                        <strong>Authorized By:</strong> {step.authorizedPerson}
                      </div>
                      <div style={{ fontSize: '14px', color: INDUSTRIAL_THEME.textSecondary }}>
                        <strong>Location:</strong> {step.facilityLocation.lat.toFixed(4)}, {step.facilityLocation.lng.toFixed(4)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '4px' }}>
                        {new Date(step.timestamp).toLocaleDateString()}
                      </div>
                      <div style={{ fontSize: '11px', color: INDUSTRIAL_THEME.textTertiary }}>
                        {new Date(step.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                  
                  {(step.temperature !== undefined || step.humidity !== undefined) && (
                    <div style={{
                      marginTop: '12px',
                      padding: '12px',
                      background: INDUSTRIAL_THEME.surfaceElevated,
                      borderRadius: INDUSTRIAL_THEME.radius.sm,
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                      gap: '12px',
                      fontSize: '13px',
                    }}>
                      {step.temperature !== undefined && (
                        <div>
                          <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '11px', marginBottom: '4px' }}>Temperature</div>
                          <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>
                            {step.temperature}°C
                            {step.temperature >= -20 && step.temperature <= 40 ? (
                              <span style={{ color: INDUSTRIAL_THEME.success, marginLeft: '8px' }}>✓ Safe</span>
                            ) : (
                              <span style={{ color: INDUSTRIAL_THEME.danger, marginLeft: '8px' }}>⚠ Out of Range</span>
                            )}
                          </div>
                        </div>
                      )}
                      {step.humidity !== undefined && (
                        <div>
                          <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '11px', marginBottom: '4px' }}>Humidity</div>
                          <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>
                            {step.humidity}%
                            {step.humidity <= 75 ? (
                              <span style={{ color: INDUSTRIAL_THEME.success, marginLeft: '8px' }}>✓ Safe</span>
                            ) : (
                              <span style={{ color: INDUSTRIAL_THEME.danger, marginLeft: '8px' }}>⚠ High</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Selected Event Details with QR Codes */}
        {selectedEvent && activeTab === 'manufacturing' && (
          <div style={{ ...componentStyles.card, marginTop: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                Batch Details: {selectedEvent.batchId}
              </h2>
              <button
                onClick={() => setSelectedEvent(null)}
                style={{
                  ...componentStyles.button,
                  ...componentStyles.buttonSecondary,
                  padding: '8px 16px',
                }}
              >
                Close
              </button>
            </div>

            {/* Product Information */}
            <div style={{ marginBottom: '24px', padding: '20px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>
                Product Information
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', fontSize: '14px' }}>
                <div>
                  <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Product Name</div>
                  <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedEvent.productName}</div>
                </div>
                <div>
                  <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Product ID</div>
                  <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedEvent.productId}</div>
                </div>
                <div>
                  <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Manufacturer</div>
                  <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedEvent.manufacturerName}</div>
                </div>
                <div>
                  <div style={{ color: INDUSTRIAL_THEME.textSecondary, fontSize: '12px', marginBottom: '4px' }}>Facility</div>
                  <div style={{ fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>{selectedEvent.facilityId}</div>
                </div>
              </div>
            </div>

            {/* Serial Numbers and QR Codes */}
            <div style={{ marginBottom: '24px' }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>
                Serial Numbers & QR Codes ({selectedEvent.serialNumbers?.length || 0})
              </h3>
              {selectedEvent.serialNumbers && selectedEvent.serialNumbers.length > 0 ? (
              <div style={{ 
                maxHeight: '400px', 
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                gap: '16px',
              }}>
                {selectedEvent.serialNumbers.slice(0, 50).map((serialNumber) => (
                  <div
                    key={serialNumber}
                    style={{
                      padding: '16px',
                      background: INDUSTRIAL_THEME.surfaceElevated,
                      borderRadius: INDUSTRIAL_THEME.radius.md,
                      border: `1px solid ${INDUSTRIAL_THEME.border}`,
                      textAlign: 'center',
                    }}
                  >
                    <img
                      src={getQRCodeUrl(serialNumber)}
                      alt={`QR Code for ${serialNumber}`}
                      style={{
                        width: '100%',
                        maxWidth: '150px',
                        height: 'auto',
                        marginBottom: '12px',
                        border: `1px solid ${INDUSTRIAL_THEME.border}`,
                        borderRadius: INDUSTRIAL_THEME.radius.sm,
                      }}
                    />
                    <div style={{ fontSize: '11px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px', wordBreak: 'break-all' }}>
                      {serialNumber}
                    </div>
                    <button
                      onClick={() => downloadQRCode(serialNumber)}
                      style={{
                        ...componentStyles.button,
                        ...componentStyles.buttonPrimary,
                        padding: '6px 12px',
                        fontSize: '12px',
                        width: '100%',
                      }}
                    >
                      Download QR
                    </button>
                  </div>
                ))}
                {(selectedEvent.serialNumbers.length > 50) && (
                  <div style={{ 
                    padding: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: INDUSTRIAL_THEME.textSecondary,
                    fontSize: '14px',
                  }}>
                    +{selectedEvent.serialNumbers.length - 50} more serial numbers
                  </div>
                )}
              </div>
              ) : (
                <div style={{ padding: '24px', textAlign: 'center', color: INDUSTRIAL_THEME.textSecondary }}>
                  No serial numbers available for this batch.
                </div>
              )}
            </div>

            {/* Provenance Information */}
            {provenance && (
              <div>
                <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: '600', color: INDUSTRIAL_THEME.textPrimary }}>
                  Supply Chain Traceability
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                  <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                    <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Distribution Steps</div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                      {provenance.distributionSteps.length}
                    </div>
                  </div>
                  <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                    <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Quality Tests</div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                      {provenance.qualityTests.length}
                    </div>
                  </div>
                  <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                    <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Verifications</div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: INDUSTRIAL_THEME.textPrimary }}>
                      {provenance.authenticationEvents.length}
                    </div>
                  </div>
                  <div style={{ padding: '16px', background: INDUSTRIAL_THEME.surfaceElevated, borderRadius: INDUSTRIAL_THEME.radius.md }}>
                    <div style={{ fontSize: '12px', color: INDUSTRIAL_THEME.textSecondary, marginBottom: '8px' }}>Authenticity Score</div>
                    <div style={{ fontSize: '24px', fontWeight: '700', color: provenance.authenticityScore >= 80 ? INDUSTRIAL_THEME.success : provenance.authenticityScore >= 50 ? INDUSTRIAL_THEME.warning : INDUSTRIAL_THEME.danger }}>
                      {provenance.authenticityScore}/100
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
