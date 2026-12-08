export const DEFAULT_SENDER_SETTINGS = {
  senderMobile: '',
  senderName: 'SMOKEY CREATURE',
  senderCompany: 'SMOKEY CREATURE',
  senderCity: 'CHENNAI',
  senderState: 'TAMILNADU',
  senderPincode: '600035',
  senderAdd1: 'AA',
  senderAdd2: 'AA',
  senderAdd3: 'AA',
  defaultLength: 30,
  defaultBreadth: 20,
  defaultHeight: 5,
  defaultWeight: 0.5,
  autoAdvanceOnScan: true,
  soundEnabled: true
};

export const DIMENSION_PRESETS = [
  { label: 'Standard Polybag', l: 30, b: 20, h: 4 },
  { label: 'Small Box', l: 26, b: 22, h: 6 },
  { label: 'Medium Box', l: 33, b: 25, h: 6 },
  { label: 'Large Box', l: 36, b: 29, h: 6 }
];

export const WEIGHT_PRESETS = [
  { label: '250g', val: 0.25 },
  { label: '500g', val: 0.5 },
  { label: '750g', val: 0.75 },
  { label: '1.0kg', val: 1.0 },
  { label: '1.5kg', val: 1.5 },
  { label: '2.0kg', val: 2.0 }
];
