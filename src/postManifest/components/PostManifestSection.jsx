import React, { useState, useEffect, useRef } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  Plus,
  Search,
  Edit3,
  Trash2,
  Copy,
  Camera,
  Barcode,
  Check,
  RotateCcw,
  AlertTriangle,
  Sparkles,
  Layers,
  Building2,
  Phone,
  Settings as SettingsIcon,
  Package,
  ExternalLink,
  CheckCircle2,
  Clock,
  ArrowRight,
  QrCode,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { generateManifestExcel, parseManifestExcel, EXCEL_HEADERS } from '../utils/excelGenerator';
import { lookupPincode, getRegionFromPincode } from '../utils/pincodeLookup';
import { playSuccessChime, playWarningBuzz } from '../utils/audioFeedback';
import { DIMENSION_PRESETS, WEIGHT_PRESETS, DEFAULT_SENDER_SETTINGS } from '../data/referenceData';
import BarcodeScannerModal from './BarcodeScannerModal';
import { parseParcelQrValue } from '../utils/qrCode';
import '../postManifest.css';

const DISPATCH_STATUSES = ['Pending', 'Dispatched', 'In Transit', 'Delivered', 'On Hold', 'Returned'];

export default function PostManifestSection({
  postParcels = [],
  onUpdateParcel,
  onDeleteParcel,
  onDuplicateParcel,
  onClearAll,
  postSettings = DEFAULT_SENDER_SETTINGS,
  onSaveSettings,
  recipients = [],
  onSwitchToLabels,
  onSwitchToHistory,
  selectedParcelId = null,
  onDispatchParcel,
  defaultSubTab = 'making'
}) {
  const [subTab, setSubTab] = useState(defaultSubTab);
  const [editingParcelId, setEditingParcelId] = useState(selectedParcelId);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [scannerMode, setScannerMode] = useState('barcode');
  const [dispatchParcel, setDispatchParcel] = useState(null);
  const [dispatchStatus, setDispatchStatus] = useState('Dispatched');
  const [dispatchNote, setDispatchNote] = useState('');
  const [makingIndex, setMakingIndex] = useState(() => {
    const selectedIndex = postParcels.findIndex(
      parcel => parcel.id === selectedParcelId || parcel.recipientId === selectedParcelId
    );
    return selectedIndex === -1 ? 0 : selectedIndex;
  });

  const fileInputRef = useRef(null);
  const barcodeInputRef = useRef(null);
  const weightInputRef = useRef(null);
  const pincodeInputRef = useRef(null);
  const nameInputRef = useRef(null);
  const mobileInputRef = useRef(null);
  const makingInputRefs = useRef([]);

  // Form State
  const [formData, setFormData] = useState({
    id: null,
    recipientId: null,
    barcode: '',
    weight: postSettings.defaultWeight || 0.5,
    pincode: '',
    receiverName: '',
    receiverMobile: '',
    length: postSettings.defaultLength || 30,
    breadth: postSettings.defaultBreadth || 20,
    height: postSettings.defaultHeight || 5,
    rawAddress: ''
  });

  const [pincodeInfo, setPincodeInfo] = useState(null);
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [isDuplicateBarcode, setIsDuplicateBarcode] = useState(false);

  // If selectedParcelId prop changes from parent
  useEffect(() => {
    if (selectedParcelId) {
      setEditingParcelId(selectedParcelId);
    }
  }, [selectedParcelId]);

  useEffect(() => {
    if (makingIndex >= postParcels.length) {
      setMakingIndex(Math.max(0, postParcels.length - 1));
    }
  }, [makingIndex, postParcels.length]);

  useEffect(() => {
    if (subTab === 'making' && postParcels.length > 0) {
      makingInputRefs.current[0]?.focus();
    }
  }, [subTab, makingIndex, postParcels.length]);

  // When editing parcel changes, populate form
  useEffect(() => {
    if (editingParcelId) {
      const p = postParcels.find(x => x.id === editingParcelId || x.recipientId === editingParcelId);
      if (p) {
        setFormData({
          id: p.id,
          recipientId: p.recipientId || null,
          barcode: p.barcode || '',
          weight: p.weight || postSettings.defaultWeight || 0.5,
          pincode: p.pincode || '',
          receiverName: p.receiverName || '',
          receiverMobile: p.receiverMobile || '',
          length: p.length || postSettings.defaultLength || 30,
          breadth: p.breadth || postSettings.defaultBreadth || 20,
          height: p.height || postSettings.defaultHeight || 5,
          rawAddress: p.rawAddress || ''
        });
        if (p.pincode) {
          checkPincode(p.pincode);
        }
        return;
      }
    }
    // Default / new entry
    resetForm();
  }, [editingParcelId, postParcels]);

  // Duplicate barcode check
  useEffect(() => {
    const clean = (formData.barcode || '').trim().toUpperCase();
    if (!clean) {
      setIsDuplicateBarcode(false);
      return;
    }
    const isDup = postParcels.some(p => p.id !== formData.id && (p.barcode || '').trim().toUpperCase() === clean);
    setIsDuplicateBarcode(isDup);
  }, [formData.barcode, formData.id, postParcels]);

  const resetForm = () => {
    setFormData({
      id: null,
      recipientId: null,
      barcode: '',
      weight: postSettings.defaultWeight || 0.5,
      pincode: '',
      receiverName: '',
      receiverMobile: '',
      length: postSettings.defaultLength || 30,
      breadth: postSettings.defaultBreadth || 20,
      height: postSettings.defaultHeight || 5,
      rawAddress: ''
    });
    setPincodeInfo(null);
  };

  const checkPincode = async (pin) => {
    const clean = (pin || '').trim();
    if (clean.length === 6) {
      setPincodeLoading(true);
      const info = await lookupPincode(clean);
      setPincodeInfo(info);
      setPincodeLoading(false);
    } else {
      setPincodeInfo(null);
    }
  };

  const handleInputChange = (field, value) => {
    let finalVal = value;
    if (field === 'barcode') {
      finalVal = value.toUpperCase();
    } else if (field === 'receiverMobile') {
      finalVal = value.replace(/\D/g, '').slice(0, 10);
    } else if (field === 'pincode') {
      finalVal = value.replace(/\D/g, '').slice(0, 6);
      checkPincode(finalVal);
    }
    setFormData(prev => ({ ...prev, [field]: finalVal }));
  };

  const handlePresetDimensions = (preset) => {
    setFormData(prev => ({
      ...prev,
      length: preset.l,
      breadth: preset.b,
      height: preset.h
    }));
  };

  const handlePresetWeight = (w) => {
    setFormData(prev => ({ ...prev, weight: w }));
  };

  const handleSubmitForm = (e) => {
    if (e) e.preventDefault();

    if (!formData.receiverName.trim()) {
      playWarningBuzz(postSettings.soundEnabled);
      alert('Please enter Receiver Name.');
      nameInputRef.current?.focus();
      return;
    }

    if (!formData.pincode || formData.pincode.length !== 6) {
      playWarningBuzz(postSettings.soundEnabled);
      alert('Please enter a valid 6-digit destination Pincode.');
      pincodeInputRef.current?.focus();
      return;
    }

    const previousParcel = postParcels.find(p => p.id === formData.id);
    const parcel = {
      id: formData.id || 'p_' + Date.now(),
      recipientId: formData.recipientId || null,
      barcode: (formData.barcode || '').trim().toUpperCase(),
      weight: parseFloat(formData.weight) || 0.5,
      pincode: formData.pincode.trim(),
      receiverName: formData.receiverName.trim().toUpperCase(),
      receiverMobile: formData.receiverMobile.trim(),
      length: parseFloat(formData.length) || 0,
      breadth: parseFloat(formData.breadth) || 0,
      height: parseFloat(formData.height) || 0,
      rawAddress: formData.rawAddress || '',
      status: previousParcel?.status || 'Pending',
      dispatchedAt: previousParcel?.dispatchedAt || null,
      dispatchNote: previousParcel?.dispatchNote || '',
      createdAt: new Date().toISOString()
    };

    onUpdateParcel(parcel);
    playSuccessChime(postSettings.soundEnabled);
    setEditingParcelId(null);
    resetForm();
  };

  const handleBarcodeScanned = (scannedCode) => {
    setFormData(prev => ({ ...prev, barcode: scannedCode.toUpperCase() }));
    setTimeout(() => {
      weightInputRef.current?.focus();
      weightInputRef.current?.select();
    }, 100);
  };

  const handleDispatchScanned = (scannedValue) => {
    const parcelId = parseParcelQrValue(scannedValue);
    const parcel = postParcels.find(p => p.id === parcelId || (p.barcode && p.barcode.toUpperCase() === scannedValue.toUpperCase()));
    if (!parcel) {
      alert('This QR code is not linked to a parcel in the current manifest.');
      return;
    }
    setDispatchParcel(parcel);
    setDispatchStatus(DISPATCH_STATUSES.includes(parcel.status) ? parcel.status : 'Pending');
    setDispatchNote(parcel.dispatchNote || '');
  };

  const saveDispatchStatus = () => {
    if (!dispatchParcel) return;
    onDispatchParcel?.(dispatchParcel, dispatchStatus, dispatchNote);
    setDispatchParcel(null);
    setDispatchNote('');
  };

  // Metrics computation
  const totalCount = postParcels.length;
  const totalPhysicalWeight = postParcels.reduce((sum, p) => sum + (parseFloat(p.weight) || 0), 0);
  let totalVolWeight = 0;
  let totalChargeableWeight = 0;

  postParcels.forEach(p => {
    const l = parseFloat(p.length) || 0;
    const b = parseFloat(p.breadth) || 0;
    const h = parseFloat(p.height) || 0;
    const vol = (l * b * h) / 5000;
    const phys = parseFloat(p.weight) || 0;
    totalVolWeight += vol;
    totalChargeableWeight += Math.max(phys, vol);
  });

  const handleDownloadExcel = async () => {
    if (postParcels.length === 0) {
      alert('Please add at least one post parcel before exporting the India Post Excel file.');
      return;
    }
    setDownloading(true);
    try {
      const filename = await generateManifestExcel(postParcels, postSettings);
      playSuccessChime(postSettings.soundEnabled);
      setDownloadSuccess(`Generated "${filename}"!`);
      setTimeout(() => setDownloadSuccess(''), 5000);
    } catch (err) {
      console.error('Failed to export excel:', err);
      alert('Error exporting Excel: ' + err.message);
    } finally {
      setDownloading(false);
    }
  };

  const handleImportExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { parcels: imported, senderInfo } = await parseManifestExcel(file);
      if (imported.length > 0) {
        imported.forEach(p => onUpdateParcel(p));
        if (senderInfo && senderInfo.senderName) {
          onSaveSettings({
            ...postSettings,
            ...senderInfo
          });
        }
        playSuccessChime(postSettings.soundEnabled);
        alert(`Successfully imported ${imported.length} parcels from ${file.name}`);
      } else {
        alert('No parcel rows found in this Excel sheet.');
      }
    } catch (err) {
      alert('Failed to read Excel file: ' + err.message);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCopyBarcode = (barcode, id) => {
    navigator.clipboard?.writeText(barcode);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Filter parcels
  const filteredParcels = postParcels.filter(p => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (p.barcode || '').toLowerCase().includes(q) ||
      (p.receiverName || '').toLowerCase().includes(q) ||
      (p.pincode || '').toLowerCase().includes(q) ||
      (p.receiverMobile || '').toLowerCase().includes(q) ||
      (p.rawAddress || '').toLowerCase().includes(q)
    );
  });
  const makingParcel = postParcels[makingIndex];

  const updateMakingValue = (field, value) => {
    if (makingParcel) {
      onUpdateParcel({
        ...makingParcel,
        [field]: field === 'barcode' ? value.toUpperCase() : value
      });
    }
  };

  const moveMakingFocus = (fieldIndex) => {
    if (fieldIndex < makingInputRefs.current.length) {
      makingInputRefs.current[fieldIndex]?.focus();
      makingInputRefs.current[fieldIndex]?.select();
    } else if (makingIndex < postParcels.length - 1) {
      setMakingIndex(makingIndex + 1);
    }
  };

  // Helper to find label index
  const getLinkedLabelNumber = (recipientId) => {
    if (!recipientId || !recipients) return null;
    const idx = recipients.findIndex(r => r.id === recipientId);
    return idx !== -1 ? idx + 1 : null;
  };

  return (
    <div className="post-manifest-container">
      {/* SUB-NAVIGATION BAR */}
      <div className="post-subnav">
        <div className="post-subnav-links">
          <button
            type="button"
            className={`post-subnav-btn ${subTab === 'making' ? 'active' : ''}`}
            onClick={() => setSubTab('making')}
            title="Enter weight and parcel dimensions, moving through each address"
          >
            <FileSpreadsheet size={15} />
            <span>Excel Making</span>
            <span className="post-subnav-badge">{postParcels.length}</span>
          </button>

          <button
            type="button"
            className={`post-subnav-btn ${subTab === 'settings' ? 'active' : ''}`}
            onClick={() => setSubTab('settings')}
          >
            <SettingsIcon size={15} />
            <span>Sender Profile Settings</span>
          </button>

          <button
            type="button"
            className={`post-subnav-btn ${subTab === 'dispatch' ? 'active' : ''}`}
            onClick={() => setSubTab('dispatch')}
          >
            <QrCode size={15} />
            <span>Dispatch Scanner</span>
          </button>

          <button
            type="button"
            className={`post-subnav-btn ${subTab === 'specs' ? 'active' : ''}`}
            onClick={() => setSubTab('specs')}
          >
            <FileSpreadsheet size={15} />
            <span>48-Column Template Specs</span>
          </button>

          <button
            type="button"
            className="post-subnav-btn"
            onClick={onSwitchToLabels}
            title="Open label editor"
          >
            <Edit3 size={15} />
            <span>Edit Labels</span>
          </button>

          <button
            type="button"
            className="post-subnav-btn"
            onClick={onSwitchToHistory}
            title="Open address history"
          >
            <Clock size={15} />
            <span>History</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div className="sender-pill">
            <Building2 size={13} style={{ color: 'var(--primary)' }} />
            <span>{postSettings.senderCompany || postSettings.senderName || 'SMOKEY CREATURE'}</span>
            <span>•</span>
            <Phone size={11} />
            <span>{postSettings.senderMobile || 'Sender mobile not set'}</span>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onSwitchToLabels}
            title="Go back to Label Cards"
            style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
          >
            ← View Label Cards ({recipients.length})
          </button>
        </div>
      </div>

      {/* METRIC CARDS (Always visible) */}
      <div className="post-stats-grid">
        <div className="post-stat-card">
          <div className="post-stat-icon primary">
            <Package size={20} />
          </div>
          <div className="post-stat-info">
            <span className="post-stat-label">TOTAL PARCELS</span>
            <span className="post-stat-value">{totalCount}</span>
            <span className="post-stat-sub">Speed Post / Parcel</span>
          </div>
        </div>

        <div className="post-stat-card">
          <div className="post-stat-icon amber">
            <Package size={20} />
          </div>
          <div className="post-stat-info">
            <span className="post-stat-label">PHYSICAL WEIGHT</span>
            <span className="post-stat-value">{totalPhysicalWeight.toFixed(2)} kg</span>
            <span className="post-stat-sub">Actual Scale Weight</span>
          </div>
        </div>

        <div className="post-stat-card">
          <div className="post-stat-icon purple">
            <Layers size={20} />
          </div>
          <div className="post-stat-info">
            <span className="post-stat-label">VOLUMETRIC WEIGHT</span>
            <span className="post-stat-value">{totalVolWeight.toFixed(2)} kg</span>
            <span className="post-stat-sub">(L × B × H) / 5000</span>
          </div>
        </div>

        <div className="post-stat-card">
          <div className="post-stat-icon green">
            <CheckCircle2 size={20} />
          </div>
          <div className="post-stat-info">
            <span className="post-stat-label">CHARGEABLE WEIGHT</span>
            <span className="post-stat-value">{totalChargeableWeight.toFixed(2)} kg</span>
            <span className="post-stat-sub">Max(Physical, Vol)</span>
          </div>
        </div>
      </div>

      {/* EXCEL GENERATOR ACTION BAR */}
      <div className="post-action-bar">
        <div className="post-action-title">
          <FileSpreadsheet size={18} style={{ color: '#10b981' }} />
          <span>India Post 48-Column Excel Manifest</span>
          {downloadSuccess && (
            <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 'bold' }}>
              ✓ {downloadSuccess}
            </span>
          )}
        </div>

        <div className="post-action-buttons">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={onClearAll}
            disabled={postParcels.length === 0}
            title="Clear all added Excel parcel details"
          >
            <Trash2 size={14} />
            <span>Clear Excel Details</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => { setSubTab('dispatch'); setScannerMode('dispatch'); setIsScannerOpen(true); }}
            title="Scan a printed parcel QR code and update its dispatch status"
          >
            <Camera size={14} />
            <span>Dispatch Scan</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => fileInputRef.current?.click()}
            title="Import an existing Excel manifest file"
          >
            <Upload size={14} />
            <span>Import Excel (.xlsx)</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            accept=".xlsx, .xls"
            style={{ display: 'none' }}
            onChange={handleImportExcel}
          />

          <button
            type="button"
            className="btn btn-excel-download btn-sm"
            onClick={handleDownloadExcel}
            disabled={downloading || postParcels.length === 0}
            title="Download official India Post bulk Excel sheet"
          >
            <Download size={15} />
            <span>{downloading ? 'Generating...' : `Export Excel (${postParcels.length} Parcels)`}</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB: DISPATCH SCANNER */}
      {subTab === 'dispatch' && (
        <div className="dispatch-page-card">
          <div className="dispatch-page-heading">
            <div>
              <div className="post-form-title"><QrCode size={20} style={{ color: 'var(--primary)' }} /> Parcel Dispatch Scanner</div>
              <p>Scan the QR code printed on a parcel label, then mark it as Pending or Dispatched.</p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => { setScannerMode('dispatch'); setIsScannerOpen(true); }}
              disabled={postParcels.length === 0}
            >
              <Camera size={16} /> Scan Parcel QR
            </button>
          </div>

          <div className="dispatch-summary-grid">
            <div><span>Pending</span><strong>{postParcels.filter(p => (p.status || 'Pending') !== 'Dispatched').length}</strong></div>
            <div><span>Dispatched</span><strong>{postParcels.filter(p => p.status === 'Dispatched').length}</strong></div>
            <div><span>Total Parcels</span><strong>{postParcels.length}</strong></div>
          </div>

          {dispatchParcel ? (
            <div className="dispatch-selected-card">
              <div>
                <span className="post-field-label">SCANNED PARCEL</span>
                <h3>{dispatchParcel.receiverName || 'Unnamed parcel'}</h3>
                <p>{dispatchParcel.barcode || dispatchParcel.id} • PIN {dispatchParcel.pincode || '—'}</p>
              </div>
              <div className="dispatch-choice-row">
                {DISPATCH_STATUSES.map(status => (
                  <button key={status} type="button" className={`dispatch-choice ${status.toLowerCase().replace(/\s+/g, '-')} ${dispatchStatus === status ? 'selected' : ''}`} onClick={() => setDispatchStatus(status)}>
                    {status === 'Dispatched' || status === 'Delivered' ? <CheckCircle2 size={16} /> : <Clock size={16} />} {status}
                  </button>
                ))}
                <button type="button" className="btn btn-primary" onClick={saveDispatchStatus}><Check size={15} /> Save Status</button>
              </div>
            </div>
          ) : (
            <div className="dispatch-empty-state">
              <QrCode size={52} />
              <h3>Ready to scan</h3>
              <p>Use your phone camera, webcam, or upload a parcel-label image. The matching manifest entry will appear here.</p>
            </div>
          )}
        </div>
      )}

      {subTab === 'making' && (
        <div className="post-making-card">
          <div className="post-making-heading">
            <div>
              <div className="post-form-title">
                <FileSpreadsheet size={19} style={{ color: '#10b981' }} />
                <span>Excel Making</span>
              </div>
              <p>Address details come from your labels. Enter the barcode, parcel weight, and dimensions; changes save automatically.</p>
            </div>
            {makingParcel && (
              <label className="post-making-picker-label">
                <span>ADDRESS</span>
                <select
                  className="post-input"
                  value={makingIndex}
                  onChange={(event) => setMakingIndex(Number(event.target.value))}
                >
                  {postParcels.map((parcel, index) => (
                    <option key={parcel.id} value={index}>
                      {index + 1}. {parcel.receiverName || 'Unnamed address'} — {parcel.pincode || 'No pincode'}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {!makingParcel ? (
            <div className="post-empty-state">
              <Package size={40} style={{ opacity: 0.25 }} />
              <h4>No Post addresses yet</h4>
              <p>Mark addresses as <strong>Post</strong> in Edit Labels. They will appear here automatically.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={onSwitchToLabels}>
                Go to Edit Labels →
              </button>
            </div>
          ) : (
            <>
              <div className="post-making-address">
                <div className="post-making-address-title">
                  <div>
                    <span className="post-field-label">ADDRESS {makingIndex + 1} OF {postParcels.length}</span>
                    <h3>{makingParcel.receiverName || 'Name not detected'}</h3>
                    <p>
                      PIN {makingParcel.pincode || 'Not detected'}
                      {makingParcel.receiverMobile ? ` · ${makingParcel.receiverMobile}` : ''}
                    </p>
                  </div>
                  {makingParcel.recipientId && (
                    <span className="post-source-badge">
                      Label #{getLinkedLabelNumber(makingParcel.recipientId) || '—'}
                    </span>
                  )}
                </div>
                {makingParcel.rawAddress && (
                  <div className="raw-address-preview-box">{makingParcel.rawAddress}</div>
                )}
              </div>

              <div className="post-making-inputs">
                <label className="post-field-group">
                  <span className="post-field-label">BARCODE NUMBER</span>
                  <input
                    ref={(element) => { makingInputRefs.current[0] = element; }}
                    type="text"
                    className="post-input font-mono post-making-value"
                    placeholder="e.g. CT213598645IN"
                    value={makingParcel.barcode || ''}
                    onChange={(event) => updateMakingValue('barcode', event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        moveMakingFocus(1);
                      }
                    }}
                    aria-label="Barcode number"
                  />
                </label>
                {[
                  { field: 'weight', label: 'PHYSICAL WEIGHT (KG)', step: '0.001', index: 1 },
                  { field: 'length', label: 'LENGTH (CM)', step: 'any', index: 2 },
                  { field: 'breadth', label: 'BREADTH (CM)', step: 'any', index: 3 },
                  { field: 'height', label: 'HEIGHT (CM)', step: 'any', index: 4 }
                ].map(({ field, label, step, index }) => (
                  <label className="post-field-group" key={field}>
                    <span className="post-field-label">{label}</span>
                    <input
                      ref={(element) => { makingInputRefs.current[index] = element; }}
                      type="number"
                      min="0"
                      step={step}
                      className="post-input font-mono post-making-value"
                      value={makingParcel[field] ?? ''}
                      onChange={(event) => updateMakingValue(field, event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          moveMakingFocus(index + 1);
                        }
                      }}
                      aria-label={label}
                    />
                  </label>
                ))}
              </div>

              <div className="post-making-footer">
                <span className="post-making-volumetric">
                  Volumetric weight: {(
                    (parseFloat(makingParcel.length) || 0) *
                    (parseFloat(makingParcel.breadth) || 0) *
                    (parseFloat(makingParcel.height) || 0) / 5000
                  ).toFixed(3)} kg
                </span>
                <div className="post-making-navigation">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setMakingIndex(Math.max(0, makingIndex - 1))}
                    disabled={makingIndex === 0}
                  >
                    <ChevronLeft size={16} /> Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setMakingIndex(Math.min(postParcels.length - 1, makingIndex + 1))}
                    disabled={makingIndex >= postParcels.length - 1}
                  >
                    Next address <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUB-TAB 1: MANIFEST (FORM + TABLE) */}
      {subTab === 'manifest' && (
        <>
          {/* EXCEL DETAILS INPUT FORM */}
          <div className="post-form-card">
            <div className="post-form-header">
              <div className="post-form-title">
                <Barcode size={18} style={{ color: 'var(--primary)' }} />
                <span>{formData.id ? 'Edit Parcel Excel Details' : 'Add New Parcel to Manifest'}</span>
                {formData.recipientId && (
                  <span className="post-source-badge">
                    Linked to Label #{getLinkedLabelNumber(formData.recipientId)}
                  </span>
                )}
              </div>

              {formData.id && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={resetForm}
                  style={{ fontSize: '0.75rem', padding: '0.25rem 0.6rem' }}
                >
                  <Plus size={13} /> Add New Instead
                </button>
              )}
            </div>

            <form onSubmit={handleSubmitForm}>
              <div className="post-form-grid">
                {/* BARCODE / SPEED POST NO */}
                <div className="col-span-4 post-field-group">
                  <label className="post-field-label">
                    <span>BARCODE / AWB NUMBER</span>
                    {isDuplicateBarcode && <span style={{ color: 'var(--danger)', fontSize: '0.7rem' }}>⚠ Duplicate Barcode!</span>}
                  </label>
                  <div className="post-input-with-action">
                    <input
                      ref={barcodeInputRef}
                      type="text"
                      className={`post-input font-mono ${isDuplicateBarcode ? 'duplicate-error' : ''}`}
                      placeholder="e.g. CT213598645IN"
                      value={formData.barcode}
                      onChange={(e) => handleInputChange('barcode', e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setIsScannerOpen(true)}
                      title="Open Live Camera Scanner"
                      style={{ padding: '0 0.6rem' }}
                    >
                      <Camera size={15} />
                    </button>
                  </div>
                </div>

                {/* PHYSICAL WEIGHT */}
                <div className="col-span-4 post-field-group">
                  <label className="post-field-label">
                    <span>PHYSICAL WEIGHT (KG)</span>
                    <span className="post-field-req">*</span>
                  </label>
                  <input
                    ref={weightInputRef}
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="post-input font-mono"
                    placeholder="0.5"
                    value={formData.weight}
                    onChange={(e) => handleInputChange('weight', e.target.value)}
                    required
                  />
                  <div className="preset-pills-row">
                    {WEIGHT_PRESETS.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="preset-pill"
                        onClick={() => handlePresetWeight(p.val)}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* DESTINATION PINCODE */}
                <div className="col-span-4 post-field-group">
                  <label className="post-field-label">
                    <span>RECEIVER PINCODE (6-DIGIT)</span>
                    <span className="post-field-req">*</span>
                  </label>
                  <input
                    ref={pincodeInputRef}
                    type="text"
                    maxLength={6}
                    className="post-input font-mono"
                    placeholder="e.g. 600071"
                    value={formData.pincode}
                    onChange={(e) => handleInputChange('pincode', e.target.value)}
                    required
                  />
                  {pincodeLoading && <span style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>Checking circle...</span>}
                  {pincodeInfo && (
                    <div className="pincode-info-banner">
                      <span>✓ {pincodeInfo.circle || pincodeInfo.state} {pincodeInfo.district ? `(${pincodeInfo.district})` : ''}</span>
                    </div>
                  )}
                </div>

                {/* RECEIVER NAME */}
                <div className="col-span-6 post-field-group">
                  <label className="post-field-label">
                    <span>RECEIVER NAME</span>
                    <span className="post-field-req">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    type="text"
                    className="post-input"
                    placeholder="Full recipient name"
                    value={formData.receiverName}
                    onChange={(e) => handleInputChange('receiverName', e.target.value)}
                    required
                  />
                </div>

                {/* RECEIVER MOBILE */}
                <div className="col-span-6 post-field-group">
                  <label className="post-field-label">
                    <span>RECEIVER MOBILE NO (10 DIGITS)</span>
                  </label>
                  <input
                    ref={mobileInputRef}
                    type="text"
                    maxLength={10}
                    className="post-input font-mono"
                    placeholder="10-digit receiver number"
                    value={formData.receiverMobile}
                    onChange={(e) => handleInputChange('receiverMobile', e.target.value)}
                  />
                </div>

                {/* DIMENSIONS: LENGTH, BREADTH, HEIGHT */}
                <div className="col-span-12 post-field-group">
                  <label className="post-field-label">
                    <span>DIMENSIONS: LENGTH × BREADTH × HEIGHT (CM)</span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>Used for Volumetric Weight</span>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      className="post-input font-mono"
                      placeholder="Length (cm)"
                      value={formData.length}
                      onChange={(e) => handleInputChange('length', e.target.value)}
                    />
                    <input
                      type="number"
                      step="1"
                      min="1"
                      className="post-input font-mono"
                      placeholder="Breadth (cm)"
                      value={formData.breadth}
                      onChange={(e) => handleInputChange('breadth', e.target.value)}
                    />
                    <input
                      type="number"
                      step="1"
                      min="1"
                      className="post-input font-mono"
                      placeholder="Height (cm)"
                      value={formData.height}
                      onChange={(e) => handleInputChange('height', e.target.value)}
                    />
                  </div>
                  <div className="preset-pills-row">
                    {DIMENSION_PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="preset-pill"
                        onClick={() => handlePresetDimensions(preset)}
                      >
                        {preset.label} ({preset.l}×{preset.b}×{preset.h})
                      </button>
                    ))}
                  </div>
                </div>

                {/* RAW ADDRESS PREVIEW (If linked from label) */}
                {formData.rawAddress && (
                  <div className="col-span-12 post-field-group">
                    <label className="post-field-label">
                      <span>ORIGINAL LABEL RAW ADDRESS</span>
                    </label>
                    <div className="raw-address-preview-box">
                      {formData.rawAddress}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
                {formData.id && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={resetForm}
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ minWidth: '150px' }}
                >
                  <Check size={16} />
                  <span>{formData.id ? 'Update Parcel Details' : 'Save Parcel'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* PARCELS TABLE */}
          <div className="post-table-card">
            <div className="post-table-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Package size={18} style={{ color: 'var(--primary)' }} />
                <h3 style={{ fontSize: '0.95rem', fontWeight: '700', color: 'var(--text-primary)', margin: 0 }}>
                  Manifest Entries ({filteredParcels.length})
                </h3>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="post-search-input-wrap">
                  <Search size={14} className="post-search-icon" />
                  <input
                    type="text"
                    className="post-search-input"
                    placeholder="Search barcode, name, pin..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {postParcels.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={onClearAll}
                    title="Clear all manifest entries"
                  >
                    <Trash2 size={13} /> Clear
                  </button>
                )}
              </div>
            </div>

            {filteredParcels.length === 0 ? (
              <div className="post-empty-state">
                <FileSpreadsheet size={40} style={{ opacity: 0.25 }} />
                <h4>No Post Parcels Found</h4>
                <p>
                  Mark any address card as <strong>"Post"</strong> in the Edit Labels tab, or enter parcel details above to generate your Excel manifest.
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onSwitchToLabels}
                >
                  Go to Edit Labels Tab →
                </button>
              </div>
            ) : (
              <div className="post-table-wrap">
                <table className="post-manifest-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>#</th>
                      <th>Barcode / AWB</th>
                      <th>Receiver Name</th>
                      <th>Mobile</th>
                      <th>Pincode</th>
                      <th>Weight</th>
                      <th>Dims (L×B×H)</th>
                      <th>Source</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredParcels.map((parcel, idx) => {
                      const isEditing = formData.id === parcel.id;
                      const labelNum = getLinkedLabelNumber(parcel.recipientId);
                      return (
                        <tr key={parcel.id} className={isEditing ? 'active-editing' : ''}>
                          <td style={{ fontWeight: '600', color: 'var(--text-tertiary)' }}>
                            {idx + 1}
                          </td>

                          <td>
                            {parcel.barcode ? (
                              <span
                                className="post-barcode-badge"
                                onClick={() => handleCopyBarcode(parcel.barcode, parcel.id)}
                                title="Click to copy barcode"
                                style={{ cursor: 'pointer' }}
                              >
                                {parcel.barcode}
                                {copiedId === parcel.id ? <Check size={12} color="#10b981" /> : <Copy size={12} opacity={0.6} />}
                              </span>
                            ) : (
                              <span className="post-barcode-badge missing-barcode">
                                Needs Barcode
                              </span>
                            )}
                          </td>

                          <td style={{ fontWeight: '600' }}>
                            {parcel.receiverName || '—'}
                          </td>

                          <td className="font-mono">
                            {parcel.receiverMobile || '—'}
                          </td>

                          <td>
                            <span style={{ fontWeight: '600', fontFamily: 'monospace' }}>
                              {parcel.pincode || '—'}
                            </span>
                          </td>

                          <td className="font-mono">
                            {parcel.weight ? `${parcel.weight} kg` : '—'}
                          </td>

                          <td className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            {parcel.length || 0}×{parcel.breadth || 0}×{parcel.height || 0} cm
                          </td>

                          <td>
                            {labelNum ? (
                              <span
                                className="post-source-badge"
                                title="Click to view label"
                                style={{ cursor: 'pointer' }}
                                onClick={onSwitchToLabels}
                              >
                                Label #{labelNum}
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }}>Manual</span>
                            )}
                          </td>

                          <td>
                            <span className={`parcel-status-badge status-${(parcel.status || 'Pending').toLowerCase().replace(/\s+/g, '-')}`}>
                              {parcel.status || 'Pending'}
                            </span>
                          </td>

                          <td style={{ textAlign: 'right' }}>
                            <div className="table-action-btns" style={{ justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-icon-only"
                                onClick={() => {
                                  setEditingParcelId(parcel.id);
                                  window.scrollTo({ top: 120, behavior: 'smooth' });
                                }}
                                title="Edit Excel details for this parcel"
                                style={{ padding: '0.25rem 0.45rem' }}
                              >
                                <Edit3 size={13} />
                              </button>

                              <button
                                type="button"
                                className="btn btn-secondary btn-icon-only"
                                onClick={() => onDuplicateParcel(parcel)}
                                title="Duplicate this parcel entry"
                                style={{ padding: '0.25rem 0.45rem' }}
                              >
                                <Copy size={13} />
                              </button>

                              <button
                                type="button"
                                className="btn btn-danger btn-icon-only"
                                onClick={() => onDeleteParcel(parcel.id)}
                                title="Remove from manifest"
                                style={{ padding: '0.25rem 0.45rem' }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* SUB-TAB 2: SENDER SETTINGS */}
      {subTab === 'settings' && (
        <div className="post-form-card">
          <div className="post-form-header">
            <div className="post-form-title">
              <Building2 size={18} style={{ color: 'var(--primary)' }} />
              <span>India Post Sender Profile & Manifest Defaults</span>
            </div>
          </div>

          <div className="post-form-grid">
            <div className="col-span-6 post-field-group">
              <label className="post-field-label">
                <span>SENDER COMPANY / BRAND NAME</span>
                <span className="post-field-req">*</span>
              </label>
              <input
                type="text"
                className="post-input"
                value={postSettings.senderCompany || ''}
                onChange={(e) => onSaveSettings({ ...postSettings, senderCompany: e.target.value.toUpperCase() })}
                placeholder="e.g. SMOKEY CREATURE"
              />
            </div>

            <div className="col-span-6 post-field-group">
              <label className="post-field-label">
                <span>SENDER AUTHORIZED PERSON NAME</span>
              </label>
              <input
                type="text"
                className="post-input"
                value={postSettings.senderName || ''}
                onChange={(e) => onSaveSettings({ ...postSettings, senderName: e.target.value.toUpperCase() })}
                placeholder="e.g. Aaral"
              />
            </div>

            <div className="col-span-4 post-field-group">
              <label className="post-field-label">
                <span>SENDER MOBILE NO (10 DIGITS)</span>
                <span className="post-field-req">*</span>
              </label>
              <input
                type="text"
                maxLength={10}
                className="post-input font-mono"
                value={postSettings.senderMobile || ''}
                onChange={(e) => onSaveSettings({ ...postSettings, senderMobile: e.target.value.replace(/\D/g, '') })}
                placeholder="10-digit sender number"
              />
            </div>

            <div className="col-span-4 post-field-group">
              <label className="post-field-label">
                <span>SENDER CITY</span>
              </label>
              <input
                type="text"
                className="post-input"
                value={postSettings.senderCity || ''}
                onChange={(e) => onSaveSettings({ ...postSettings, senderCity: e.target.value.toUpperCase() })}
                placeholder="CHENNAI"
              />
            </div>

            <div className="col-span-4 post-field-group">
              <label className="post-field-label">
                <span>SENDER STATE / UT</span>
              </label>
              <input
                type="text"
                className="post-input"
                value={postSettings.senderState || ''}
                onChange={(e) => onSaveSettings({ ...postSettings, senderState: e.target.value.toUpperCase() })}
                placeholder="TAMILNADU"
              />
            </div>

            <div className="col-span-4 post-field-group">
              <label className="post-field-label">
                <span>SENDER PINCODE</span>
                <span className="post-field-req">*</span>
              </label>
              <input
                type="text"
                maxLength={6}
                className="post-input font-mono"
                value={postSettings.senderPincode || ''}
                onChange={(e) => onSaveSettings({ ...postSettings, senderPincode: e.target.value.replace(/\D/g, '') })}
                placeholder="600035"
              />
            </div>

            <div className="col-span-4 post-field-group">
              <label className="post-field-label">
                <span>DEFAULT PARCEL WEIGHT (KG)</span>
              </label>
              <input
                type="number"
                step="0.01"
                className="post-input font-mono"
                value={postSettings.defaultWeight || 0.5}
                onChange={(e) => onSaveSettings({ ...postSettings, defaultWeight: parseFloat(e.target.value) || 0.5 })}
              />
            </div>

            <div className="col-span-4 post-field-group">
              <label className="post-field-label">
                <span>SCANNER SOUND EFFECTS</span>
              </label>
              <div style={{ display: 'flex', alignItems: 'center', height: '38px', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  id="sound-check"
                  checked={postSettings.soundEnabled !== false}
                  onChange={(e) => onSaveSettings({ ...postSettings, soundEnabled: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="sound-check" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
                  Enable audio beeps & success chimes
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: TEMPLATE SPECS */}
      {subTab === 'specs' && (
        <div className="post-form-card">
          <div className="post-form-header">
            <div className="post-form-title">
              <Layers size={18} style={{ color: 'var(--primary)' }} />
              <span>Official India Post 48-Column Mapping Specifications</span>
            </div>
          </div>

          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            The generated Excel manifest strictly follows the 48-column format defined in <code>smokey cerature pl (2).xlsx</code> for 100% upload compliance on the India Post portal.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.5rem' }}>
            {EXCEL_HEADERS.map((header, idx) => (
              <div
                key={idx}
                style={{
                  padding: '0.4rem 0.6rem',
                  backgroundColor: 'var(--bg-input)',
                  borderRadius: '4px',
                  border: '1px solid var(--border-color)',
                  fontSize: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <span style={{ fontWeight: '700', color: 'var(--primary)', fontFamily: 'monospace' }}>
                  {idx + 1}.
                </span>
                <span style={{ color: 'var(--text-primary)', fontWeight: '500' }}>{header}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LIVE CAMERA BARCODE SCANNER MODAL */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => { setIsScannerOpen(false); setScannerMode('barcode'); }}
        onScan={scannerMode === 'dispatch' ? handleDispatchScanned : handleBarcodeScanned}
        soundEnabled={postSettings.soundEnabled}
      />

      {dispatchParcel && (
        <div className="modal-backdrop" onClick={() => setDispatchParcel(null)} style={{ zIndex: 10000 }}>
          <div className="modal-card dispatch-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <div className="scanner-badge-icon"><CheckCircle2 size={20} /></div>
                <div>
                  <h3 className="modal-title">Update Parcel Status</h3>
                  <p className="modal-subtitle">{dispatchParcel.receiverName || 'Parcel'} {dispatchParcel.barcode ? `• ${dispatchParcel.barcode}` : ''}</p>
                </div>
              </div>
              <button className="btn-icon" onClick={() => setDispatchParcel(null)} title="Close">×</button>
            </div>
            <div className="modal-body">
              <label className="post-field-label">DISPATCH STATUS</label>
              <select className="post-input" value={dispatchStatus} onChange={e => setDispatchStatus(e.target.value)}>
                {DISPATCH_STATUSES.map(status => <option key={status}>{status}</option>)}
              </select>
              <label className="post-field-label" style={{ marginTop: '0.8rem' }}>NOTE (OPTIONAL)</label>
              <textarea className="post-input" rows="3" value={dispatchNote} onChange={e => setDispatchNote(e.target.value)} placeholder="Add a dispatch note..." />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDispatchParcel(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={saveDispatchStatus}><Check size={15} /> Save Status</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
