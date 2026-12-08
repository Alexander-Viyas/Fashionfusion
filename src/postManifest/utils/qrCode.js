import QRCode from 'qrcode';

export const createParcelQrValue = (parcelId) => `FASHIONFUSION|PARCEL|${parcelId}`;

export const parseParcelQrValue = (value) => {
  const parts = String(value || '').trim().split('|');
  if (parts.length === 3 && parts[0] === 'FASHIONFUSION' && parts[1] === 'PARCEL') {
    return parts[2];
  }
  return null;
};

export const createParcelQrDataUrl = (parcelId) => QRCode.toDataURL(
  createParcelQrValue(parcelId),
  { width: 180, margin: 1, errorCorrectionLevel: 'M' }
);
