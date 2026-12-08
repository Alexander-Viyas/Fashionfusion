// Fast Indian Postal Circle prefix lookup + optional online lookup
const PIN_REGIONS = {
  '11': { state: 'DELHI', circle: 'Northern' },
  '12': { state: 'HARYANA', circle: 'Northern' },
  '13': { state: 'HARYANA', circle: 'Northern' },
  '14': { state: 'PUNJAB', circle: 'Northern' },
  '15': { state: 'PUNJAB', circle: 'Northern' },
  '16': { state: 'CHANDIGARH / PUNJAB', circle: 'Northern' },
  '17': { state: 'HIMACHAL PRADESH', circle: 'Northern' },
  '18': { state: 'JAMMU & KASHMIR', circle: 'Northern' },
  '19': { state: 'JAMMU & KASHMIR', circle: 'Northern' },
  '20': { state: 'UTTAR PRADESH', circle: 'Northern' },
  '21': { state: 'UTTAR PRADESH', circle: 'Northern' },
  '22': { state: 'UTTAR PRADESH', circle: 'Northern' },
  '23': { state: 'UTTAR PRADESH', circle: 'Northern' },
  '24': { state: 'UTTARAKHAND / UP', circle: 'Northern' },
  '25': { state: 'UTTAR PRADESH', circle: 'Northern' },
  '26': { state: 'UTTARAKHAND / UP', circle: 'Northern' },
  '27': { state: 'UTTAR PRADESH', circle: 'Northern' },
  '28': { state: 'UTTAR PRADESH', circle: 'Northern' },
  '30': { state: 'RAJASTHAN', circle: 'Western' },
  '31': { state: 'RAJASTHAN', circle: 'Western' },
  '32': { state: 'RAJASTHAN', circle: 'Western' },
  '33': { state: 'RAJASTHAN', circle: 'Western' },
  '34': { state: 'RAJASTHAN', circle: 'Western' },
  '36': { state: 'GUJARAT', circle: 'Western' },
  '37': { state: 'GUJARAT', circle: 'Western' },
  '38': { state: 'GUJARAT', circle: 'Western' },
  '39': { state: 'GUJARAT', circle: 'Western' },
  '40': { state: 'MAHARASHTRA / GOA', circle: 'Western' },
  '41': { state: 'MAHARASHTRA', circle: 'Western' },
  '42': { state: 'MAHARASHTRA', circle: 'Western' },
  '43': { state: 'MAHARASHTRA', circle: 'Western' },
  '44': { state: 'MAHARASHTRA', circle: 'Western' },
  '45': { state: 'MADHYA PRADESH', circle: 'Central' },
  '46': { state: 'MADHYA PRADESH', circle: 'Central' },
  '47': { state: 'MADHYA PRADESH', circle: 'Central' },
  '48': { state: 'MADHYA PRADESH', circle: 'Central' },
  '49': { state: 'CHHATTISGARH', circle: 'Central' },
  '50': { state: 'TELANGANA', circle: 'Southern' },
  '51': { state: 'ANDHRA PRADESH', circle: 'Southern' },
  '52': { state: 'ANDHRA PRADESH', circle: 'Southern' },
  '53': { state: 'ANDHRA PRADESH', circle: 'Southern' },
  '56': { state: 'KARNATAKA', circle: 'Southern' },
  '57': { state: 'KARNATAKA', circle: 'Southern' },
  '58': { state: 'KARNATAKA', circle: 'Southern' },
  '59': { state: 'KARNATAKA', circle: 'Southern' },
  '60': { state: 'TAMIL NADU', circle: 'Southern' },
  '61': { state: 'TAMIL NADU', circle: 'Southern' },
  '62': { state: 'TAMIL NADU', circle: 'Southern' },
  '63': { state: 'TAMIL NADU', circle: 'Southern' },
  '64': { state: 'TAMIL NADU', circle: 'Southern' },
  '67': { state: 'KERALA', circle: 'Southern' },
  '68': { state: 'KERALA', circle: 'Southern' },
  '69': { state: 'KERALA', circle: 'Southern' },
  '70': { state: 'WEST BENGAL', circle: 'Eastern' },
  '71': { state: 'WEST BENGAL', circle: 'Eastern' },
  '72': { state: 'WEST BENGAL', circle: 'Eastern' },
  '73': { state: 'WEST BENGAL', circle: 'Eastern' },
  '74': { state: 'WEST BENGAL', circle: 'Eastern' },
  '75': { state: 'ODISHA', circle: 'Eastern' },
  '76': { state: 'ODISHA', circle: 'Eastern' },
  '77': { state: 'ODISHA', circle: 'Eastern' },
  '78': { state: 'ASSAM', circle: 'North Eastern' },
  '79': { state: 'NORTH EASTERN', circle: 'North Eastern' },
  '80': { state: 'BIHAR', circle: 'Eastern' },
  '81': { state: 'BIHAR / JHARKHAND', circle: 'Eastern' },
  '82': { state: 'JHARKHAND', circle: 'Eastern' },
  '83': { state: 'JHARKHAND', circle: 'Eastern' },
  '84': { state: 'BIHAR', circle: 'Eastern' },
  '85': { state: 'BIHAR', circle: 'Eastern' }
};

export function getRegionFromPincode(pincode) {
  if (!pincode || pincode.length < 2) return null;
  const prefix = pincode.substring(0, 2);
  return PIN_REGIONS[prefix] || null;
}

const pincodeCache = {};

export async function lookupPincode(pincode) {
  const cleanPin = (pincode || '').toString().trim();
  if (cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
    return null;
  }

  if (pincodeCache[cleanPin]) {
    return pincodeCache[cleanPin];
  }

  const fallback = getRegionFromPincode(cleanPin);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    const res = await fetch(`https://api.postalpincode.in/pincode/${cleanPin}`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data[0]?.Status === 'Success' && data[0].PostOffice?.length > 0) {
        const po = data[0].PostOffice[0];
        const result = {
          district: po.District || '',
          state: (po.State || '').toUpperCase(),
          circle: po.Circle || fallback?.circle || '',
          postOffices: data[0].PostOffice.map(p => p.Name).slice(0, 4)
        };
        pincodeCache[cleanPin] = result;
        return result;
      }
    }
  } catch (e) {
    // offline or blocked, use fallback
  }

  if (fallback) {
    const result = {
      district: '',
      state: fallback.state,
      circle: fallback.circle,
      postOffices: []
    };
    pincodeCache[cleanPin] = result;
    return result;
  }

  return null;
}
