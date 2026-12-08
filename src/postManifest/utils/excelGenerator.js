import ExcelJS from 'exceljs';
import referenceWorkbookUrl from '../assets/india-post-template.xlsx?url';

export const EXCEL_HEADERS = [
  'SERIAL NUMBER',
  'BARCODE NO',
  'PHYSICAL WEIGHT',
  'REG',
  'OTP',
  'RECEIVER CITY',
  'RECEIVER PINCODE',
  'RECEIVER NAME',
  'RECEIVER ADD LINE 1',
  'RECEIVER ADD LINE 2',
  'RECEIVER ADD LINE 3',
  'ACK',
  'SENDER MOBILE NO',
  'RECEIVER MOBILE NO',
  'PREPAYMENT CODE',
  'VALUE OF PREPAYMENT',
  'CODR/COD',
  'VALUE FOR CODR/COD',
  'INSURANCE TYPE',
  'VALUE OF INSURANCE',
  'SHAPE OF ARTICLE',
  'LENGTH ', // Note: trailing space in official template
  'BREADTH/DIAMETER',
  'HEIGHT',
  'PRIORITY FLAG',
  'DELIVERY INSTRUCTION',
  'DELIVERY SLOT',
  'INSTRUCTION RTS',
  'SENDER NAME',
  'SENDER COMPANY NAME',
  'SENDER CITY',
  'SENDER STATE/UT',
  'SENDER PINCODE',
  'SENDER EMAILID',
  'SENDER ALT CONTACT',
  'SENDER KYC',
  'SENDER TAX',
  'RECEIVER COMPANY NAME',
  'RECEIVER STATE/UT',
  'RECEIVER EMAILID',
  'RECEIVER ALT CONTACT',
  'RECEIVER KYC',
  'RECEIVER TAX REF',
  'ALT ADDRESS FLAG',
  'BULK REFERENCE',
  'SENDER ADD LINE 1',
  'SENDER ADD LINE 2',
  'SENDER ADD LINE 3'
];

/**
 * Generate and download India Post Manifest Excel file (Exact 48 columns)
 */
export async function generateManifestExcel(parcels, settings = {}) {
  const response = await fetch(referenceWorkbookUrl);
  if (!response.ok) {
    throw new Error(`Failed to load the Excel reference workbook (${response.status}).`);
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await response.arrayBuffer());
  const sheet1 = workbook.getWorksheet('Sheet1');
  if (!sheet1) throw new Error('The Excel reference workbook has no Sheet1 worksheet.');

  const initialRowCount = sheet1.rowCount;
  const templateRow = sheet1.getRow(2);
  const templateRowHeight = templateRow.height;
  const templateStyles = Array.from({ length: EXCEL_HEADERS.length }, (_, index) =>
    JSON.parse(JSON.stringify(templateRow.getCell(index + 1).style))
  );

  for (let rowNumber = 2; rowNumber <= initialRowCount; rowNumber++) {
    const row = sheet1.getRow(rowNumber);
    for (let column = 1; column <= EXCEL_HEADERS.length; column++) {
      row.getCell(column).value = null;
    }
  }

  // Add parcel rows
  parcels.forEach((p, index) => {
    const serialNo = index + 1;
    const barcode = (p.barcode || '').trim().toUpperCase();
    const weight = parseFloat(p.weight) || 0;
    const pincode = parseInt(p.pincode, 10) || 0;
    const receiverName = (p.receiverName || '').trim().toUpperCase();
    const receiverMobileDigits = (p.receiverMobile || '').toString().replace(/\D/g, '');
    const receiverMobile = receiverMobileDigits ? Number(receiverMobileDigits) : null;
    const length = parseFloat(p.length) || 0;
    const breadth = parseFloat(p.breadth) || 0;
    const height = parseFloat(p.height) || 0;

    const senderMobileDigits = (settings.senderMobile || '').toString().replace(/\D/g, '');
    const senderMobile = senderMobileDigits ? Number(senderMobileDigits) : null;
    const senderName = (settings.senderName || 'SMOKEY CREATURE').trim().toUpperCase();
    const senderCompany = (settings.senderCompany || 'SMOKEY CREATURE').trim().toUpperCase();
    const senderCity = (settings.senderCity || 'CHENNAI').trim().toUpperCase();
    const senderState = (settings.senderState || 'TAMILNADU').trim().toUpperCase();
    const senderPincode = parseInt(settings.senderPincode, 10) || 600035;

    const rowData = [
      serialNo, barcode, weight, false, false, null, pincode, receiverName,
      'AA', 'AA', 'AA', false, senderMobile, receiverMobile, null, null,
      null, null, null, null, null, length, breadth, height, true, 'ND',
      null, null, senderName, senderCompany, senderCity, senderState,
      senderPincode, null, null, null, null, null, null, null, null,
      null, null, false, null, 'AA', 'AA', 'AA'
    ];

    const rowNumber = index + 2;
    const row = rowNumber <= initialRowCount ? sheet1.getRow(rowNumber) : sheet1.addRow([]);
    if (rowNumber > initialRowCount) {
      row.height = templateRowHeight;
      templateStyles.forEach((style, styleIndex) => {
        row.getCell(styleIndex + 1).style = JSON.parse(JSON.stringify(style));
      });
    }
    rowData.forEach((value, valueIndex) => {
      row.getCell(valueIndex + 1).value = value;
    });
  });

  // Generate buffer and trigger browser download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });

  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const senderSafe = (settings.senderCompany || 'smokey_creature').toLowerCase().replace(/[^a-z0-9]/g, '_');
  const filename = `${senderSafe}_pl_${dateStr}.xlsx`;

  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);

  return filename;
}

/**
 * Parse an existing Excel file (like smokey cerature pl (2).xlsx) to load into app
 */
export async function parseManifestExcel(file) {
  const workbook = new ExcelJS.Workbook();
  const arrayBuffer = await file.arrayBuffer();
  await workbook.xlsx.load(arrayBuffer);

  const sheet1 = workbook.getWorksheet('Sheet1') || workbook.worksheets[0];
  if (!sheet1) throw new Error('No valid worksheet found in Excel file');

  const parcels = [];
  let senderInfo = {};

  sheet1.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header

    const barcode = row.getCell(2).text || row.getCell(2).value || '';
    if (!barcode) return;

    const weight = parseFloat(row.getCell(3).value) || 0;
    const pincode = (row.getCell(7).value || '').toString().replace('.0', '');
    const receiverName = row.getCell(8).text || row.getCell(8).value || '';
    const receiverMobile = (row.getCell(14).value || '').toString().replace('.0', '').replace(/E\d+/, '');
    const length = parseFloat(row.getCell(22).value) || 0;
    const breadth = parseFloat(row.getCell(23).value) || 0;
    const height = parseFloat(row.getCell(24).value) || 0;

    // Grab sender info from first parcel row if available
    if (rowNumber === 2) {
      senderInfo = {
        senderMobile: (row.getCell(13).value || '').toString().replace('.0', ''),
        senderName: row.getCell(29).text || row.getCell(29).value || '',
        senderCompany: row.getCell(30).text || row.getCell(30).value || '',
        senderCity: row.getCell(31).text || row.getCell(31).value || '',
        senderState: row.getCell(32).text || row.getCell(32).value || '',
        senderPincode: (row.getCell(33).value || '').toString().replace('.0', '')
      };
    }

    parcels.push({
      id: 'p_' + Date.now() + '_' + rowNumber,
      barcode: String(barcode).trim(),
      weight: weight,
      pincode: pincode,
      receiverName: String(receiverName).trim(),
      receiverMobile: String(receiverMobile).trim(),
      length: length,
      breadth: breadth,
      height: height,
      createdAt: new Date().toISOString()
    });
  });

  return { parcels, senderInfo };
}
