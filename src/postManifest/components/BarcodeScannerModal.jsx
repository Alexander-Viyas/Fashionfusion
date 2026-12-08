import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Camera, X, RefreshCw, Upload, AlertCircle, CheckCircle2, Zap } from 'lucide-react';
import { playBeep } from '../utils/audioFeedback';

export default function BarcodeScannerModal({ isOpen, onClose, onScan, soundEnabled = true }) {
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [scannedResult, setScannedResult] = useState(null);

  const html5QrCodeRef = useRef(null);
  const scannerContainerId = 'barcode-scanner-view-modal';
  const fileInputRef = useRef(null);

  // Initialize and get cameras when modal opens
  useEffect(() => {
    if (!isOpen) {
      stopScanner();
      setScannedResult(null);
      setErrorMsg('');
      return;
    }

    let isMounted = true;

    Html5Qrcode.getCameras()
      .then(devices => {
        if (!isMounted) return;
        if (devices && devices.length > 0) {
          setCameras(devices);
          // Prefer back / environment camera if available
          const backCam = devices.find(d => /back|rear|environment/i.test(d.label));
          const camId = backCam ? backCam.id : devices[0].id;
          setSelectedCameraId(camId);
          startCamera(camId);
        } else {
          setErrorMsg('No camera detected on this device. You can scan from an image file below.');
        }
      })
      .catch(err => {
        if (!isMounted) return;
        console.warn('Camera detection error:', err);
        setErrorMsg('Camera access was denied or is unavailable. Please grant camera permission or upload a photo of the barcode.');
      });

    return () => {
      isMounted = false;
      stopScanner();
    };
  }, [isOpen]);

  const startCamera = async (cameraId) => {
    setErrorMsg('');
    await stopScanner();

    try {
      const html5QrCode = new Html5Qrcode(scannerContainerId, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX
        ],
        verbose: false
      });
      html5QrCodeRef.current = html5QrCode;

      const config = {
        fps: 15,
        qrbox: { width: 320, height: 180 },
        aspectRatio: 1.777778
      };

      await html5QrCode.start(
        cameraId ? { deviceId: { exact: cameraId } } : { facingMode: 'environment' },
        config,
        (decodedText) => {
          handleSuccessfulScan(decodedText);
        },
        () => {
          // Normal frame search loop
        }
      );

      setScanning(true);
    } catch (err) {
      console.error('Failed to start scanner:', err);
      setErrorMsg(err.message || 'Failed to start camera. Please verify permissions.');
      setScanning(false);
    }
  };

  const stopScanner = async () => {
    if (html5QrCodeRef.current && scanning) {
      try {
        await html5QrCodeRef.current.stop();
        html5QrCodeRef.current.clear();
      } catch (e) {
        // already stopped
      }
    }
    setScanning(false);
  };

  const handleSuccessfulScan = (text) => {
    if (!text) return;
    const cleanText = text.trim();
    playBeep(soundEnabled);
    setScannedResult(cleanText);

    setTimeout(() => {
      onScan(cleanText);
      onClose();
    }, 350);
  };

  const handleSwitchCamera = (e) => {
    const newId = e.target.value;
    setSelectedCameraId(newId);
    startCamera(newId);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg('');
    try {
      const html5QrCode = new Html5Qrcode(scannerContainerId);
      const result = await html5QrCode.scanFile(file, true);
      handleSuccessfulScan(result);
    } catch (err) {
      setErrorMsg('Could not detect a clear barcode in this photo. Try another picture with good lighting.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 9999 }}>
      <div className="modal-card scanner-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-wrap">
            <div className="scanner-badge-icon">
              <Camera size={20} />
            </div>
            <div>
              <h3 className="modal-title">Live Barcode Scanner</h3>
              <p className="modal-subtitle">Align India Post barcode (Code 128 / CT...IN) in viewfinder</p>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} title="Close scanner">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {errorMsg && (
            <div className="alert-box alert-error">
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {scannedResult && (
            <div className="alert-box alert-success">
              <CheckCircle2 size={18} />
              <span>Scanned: <strong>{scannedResult}</strong></span>
            </div>
          )}

          <div className="scanner-viewport-container">
            <div id={scannerContainerId} className="scanner-viewport"></div>

            <div className="scanner-reticle-overlay">
              <div className="reticle-box">
                <div className="reticle-corner corner-tl"></div>
                <div className="reticle-corner corner-tr"></div>
                <div className="reticle-corner corner-bl"></div>
                <div className="reticle-corner corner-br"></div>
                <div className="laser-scan-line"></div>
              </div>
            </div>
          </div>

          <div className="scanner-controls-row">
            {cameras.length > 1 && (
              <div className="select-cam-wrap">
                <RefreshCw size={15} className="cam-icon" />
                <select
                  className="cam-select"
                  value={selectedCameraId}
                  onChange={handleSwitchCamera}
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              <span>Scan from Image File</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleFileUpload}
            />
          </div>

          <div className="scanner-tips">
            <small>
              💡 <strong>Tip:</strong> Hold barcode steady 10-15cm away from camera. USB handheld laser scanners also work directly by scanning into the barcode box!
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
