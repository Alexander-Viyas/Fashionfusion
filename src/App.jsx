import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import { 
  Plus, 
  Trash2, 
  Download, 
  RefreshCw, 
  Sliders, 
  FileText, 
  HelpCircle,
  Sparkles,
  Clipboard,
  CheckCircle2,
  Settings,
  Type,
  Ruler,
  Maximize2,
  Printer,
  Clock,
  Search,
  RotateCcw,
  Calendar,
  X,
  Filter,
  Truck,
  Mail,
  Package,
  FileSpreadsheet,
  QrCode
} from 'lucide-react';
import PostManifestSection from './postManifest/components/PostManifestSection';
import { extractAddressDetails } from './postManifest/utils/addressExtractor';
import { DEFAULT_SENDER_SETTINGS } from './postManifest/data/referenceData';
import { createParcelQrDataUrl } from './postManifest/utils/qrCode';

const DEFAULT_FROM = `From,
Aaral
8940436789
No 12 pandian street
Cit Nagar east
Nandanam
Chennai _600035`;

const DEFAULT_POST_FROM = `From,
Aaral (Post)
8940436789
No 12 pandian street
Cit Nagar east
Nandanam
Chennai _600035`;

const DEFAULT_RECIPIENT_INPUT = `To,
Name - Girish

Door no- 65

Full address with Landmark-
no.65 V.O.C street, Nandhavana
Mettur, Avadi Chennai -600071
Landmark : Sri Krishna temple

Pincode- 600071

Two phone number: 7401373919
6381278473

---

To
Balaji
No.45/9 Vadivelu main Street
Perambur Chennai-11
9283762392

---

To
HEMANT CHOPDA
CO MAHAVEER CHAND
SANTOS KUMAR JWELLERS
HALWAI LINE NEAR PUNJAB
JWELLERS RAIPUR CG PIN
492001
9926934070

---

To,
Nagarajan M
No 269 C kalyanapuram 2nd
street Vyasarpadi chennai-600039
Ph(8608170160/8610026020)
+91 86081 70160`;

const WA_HEADER_REGEX = /^\s*(\(?)\s*(?:\[\d{1,4}[/.-]\d{1,4}(?:[/.-]\d{2,4})?,\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AP]M|[ap]m)?\]|\d{1,4}[/.-]\d{1,4}(?:[/.-]\d{2,4})?,\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AP]M|[ap]m)?\s*-\s*)\s*[^:\n]+:\s*/i;

const isWhatsAppHeader = (line) => {
  return WA_HEADER_REGEX.test(line);
};

const stripWhatsAppHeader = (line) => {
  if (!line) return '';
  const match = line.match(WA_HEADER_REGEX);
  if (!match) return line;

  const hasLeadingParen = match[1] === '(' || match[0].includes('(');
  let cleaned = line.replace(WA_HEADER_REGEX, '');
  if (hasLeadingParen && cleaned.endsWith(')')) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned.trim();
};

export default function App() {
  // --- State ---
  const [fromAddress, setFromAddress] = useState(() => {
    const saved = localStorage.getItem('label_from_address_v2');
    return saved !== null ? saved : DEFAULT_FROM;
  });

  const [postFromAddress, setPostFromAddress] = useState(() => {
    const saved = localStorage.getItem('label_post_from_address');
    return saved !== null ? saved : DEFAULT_POST_FROM;
  });

  const [contractorId, setContractorId] = useState(() => {
    const saved = localStorage.getItem('label_contractor_id');
    return saved !== null ? saved : 'Contractor ID: 123456';
  });

  const [recipients, setRecipients] = useState(() => {
    try {
      const saved = localStorage.getItem('label_recipients_v2');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing label_recipients_v2:', e);
      return [];
    }
  });

  const [bulkInput, setBulkInput] = useState(() => {
    try {
      return localStorage.getItem('label_bulk_input') || '';
    } catch (e) {
      return '';
    }
  });
  const [activeTab, setActiveTab] = useState('cards'); // 'cards' | 'print' | 'post-manifest' | 'settings' | 'history'
  const [selectedPostParcelId, setSelectedPostParcelId] = useState(null);

  // --- India Post Bulk Manifest State ---
  const [postSettings, setPostSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('ff_post_manifest_settings');
      return saved ? JSON.parse(saved) : DEFAULT_SENDER_SETTINGS;
    } catch (e) {
      return DEFAULT_SENDER_SETTINGS;
    }
  });

  const [postParcels, setPostParcels] = useState(() => {
    try {
      const saved = localStorage.getItem('ff_post_manifest_parcels');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // --- Address History ---
  const [addressHistory, setAddressHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('label_address_history');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error('Error parsing label_address_history:', e);
      return [];
    }
  });
  const [historySearch, setHistorySearch] = useState('');
  const [historySearchActive, setHistorySearchActive] = useState('');
  const [historyDateFrom, setHistoryDateFrom] = useState('');
  const [historyDateTo, setHistoryDateTo] = useState('');
  const [parseSuccessMsg, setParseSuccessMsg] = useState('');

  // settings state
  const [toFontSize, setToFontSize] = useState(() => {
    const saved = localStorage.getItem('label_to_font_size');
    return saved ? parseInt(saved, 10) : 12;
  });

  const [fromFontSize, setFromFontSize] = useState(() => {
    const saved = localStorage.getItem('label_from_font_size');
    return saved ? parseInt(saved, 10) : 10;
  });

  const [dividerStyle, setDividerStyle] = useState(() => {
    const saved = localStorage.getItem('label_divider_style');
    return saved !== null ? saved : 'solid';
  });

  const [showBarcode, setShowBarcode] = useState(() => {
    const saved = localStorage.getItem('label_show_barcode');
    return saved !== null ? saved === 'true' : true;
  });

  const [labelMargin, setLabelMargin] = useState(() => {
    const saved = localStorage.getItem('label_margin');
    return saved ? parseFloat(saved) : 0.3;
  });

  // border settings
  const [borderStyle, setBorderStyle] = useState(() => {
    const saved = localStorage.getItem('label_border_style');
    return saved !== null ? saved : 'solid';
  });

  const [borderWidth, setBorderWidth] = useState(() => {
    const saved = localStorage.getItem('label_border_width');
    return saved ? parseFloat(saved) : 1.5;
  });

  const [borderColor, setBorderColor] = useState(() => {
    const saved = localStorage.getItem('label_border_color');
    return saved !== null ? saved : '#000000';
  });

  const [logoUrl, setLogoUrl] = useState(() => {
    return localStorage.getItem('label_logo_url') || null;
  });

  const [showLogo, setShowLogo] = useState(() => {
    const saved = localStorage.getItem('label_show_logo');
    return saved !== null ? saved === 'true' : false;
  });

  const [logoSize, setLogoSize] = useState(() => {
    const saved = localStorage.getItem('label_logo_size');
    return saved ? parseFloat(saved) : 0.4;
  });

  const [previewScale, setPreviewScale] = useState(1.0);
  const [parcelQrImages, setParcelQrImages] = useState({});

  useEffect(() => {
    let cancelled = false;
    const generateCodes = async () => {
      const entries = await Promise.all(recipients.map(async (rec) => {
        const linkedParcel = postParcels.find(p => p.recipientId === rec.id);
        const parcelId = linkedParcel?.id || rec.id;
        return [rec.id, await createParcelQrDataUrl(parcelId)];
      }));
      if (!cancelled) setParcelQrImages(Object.fromEntries(entries));
    };
    generateCodes().catch(error => console.error('Unable to generate parcel QR codes:', error));
    return () => { cancelled = true; };
  }, [recipients, postParcels]);

  // --- Effects ---
  useEffect(() => {
    localStorage.setItem('label_from_address_v2', fromAddress);
  }, [fromAddress]);

  useEffect(() => {
    localStorage.setItem('label_post_from_address', postFromAddress);
  }, [postFromAddress]);

  useEffect(() => {
    localStorage.setItem('label_contractor_id', contractorId);
  }, [contractorId]);

  useEffect(() => {
    try {
      localStorage.setItem('label_recipients_v2', JSON.stringify(recipients));
    } catch (e) {
      console.error('Error saving label_recipients_v2:', e);
    }

    // Auto-save manually edited/added valid recipient addresses to History
    if (recipients.length > 0) {
      const validAddresses = recipients
        .map(r => r.text.trim())
        .filter(text => {
          if (!text) return false;
          if (text === 'To,' || text === 'To,\n' || text.length < 15) return false;
          return true;
        });

      if (validAddresses.length > 0) {
        setAddressHistory(prevHistory => {
          let updated = false;
          const newEntries = [...prevHistory];
          const now = new Date().toISOString();

          validAddresses.forEach(addr => {
            const exists = prevHistory.some(h => h.text.toLowerCase() === addr.toLowerCase());
            if (!exists) {
              newEntries.unshift({
                id: Math.random().toString(36).substring(2, 9),
                text: addr,
                addedAt: now
              });
              updated = true;
            }
          });

          return updated ? newEntries : prevHistory;
        });
      }
    }
  }, [recipients]);

  useEffect(() => {
    try {
      localStorage.setItem('label_bulk_input', bulkInput);
    } catch (e) {
      console.error('Error saving label_bulk_input:', e);
    }
  }, [bulkInput]);

  useEffect(() => {
    localStorage.setItem('label_to_font_size', toFontSize.toString());
  }, [toFontSize]);

  useEffect(() => {
    localStorage.setItem('label_from_font_size', fromFontSize.toString());
  }, [fromFontSize]);

  useEffect(() => {
    localStorage.setItem('label_divider_style', dividerStyle);
  }, [dividerStyle]);

  useEffect(() => {
    localStorage.setItem('label_show_barcode', showBarcode.toString());
  }, [showBarcode]);

  useEffect(() => {
    localStorage.setItem('label_margin', labelMargin.toString());
  }, [labelMargin]);

  useEffect(() => {
    localStorage.setItem('label_border_style', borderStyle);
  }, [borderStyle]);

  useEffect(() => {
    localStorage.setItem('label_border_width', borderWidth.toString());
  }, [borderWidth]);

  useEffect(() => {
    localStorage.setItem('label_border_color', borderColor);
  }, [borderColor]);

  useEffect(() => {
    if (logoUrl) {
      localStorage.setItem('label_logo_url', logoUrl);
    } else {
      localStorage.removeItem('label_logo_url');
    }
  }, [logoUrl]);

  useEffect(() => {
    localStorage.setItem('label_show_logo', showLogo.toString());
  }, [showLogo]);

  useEffect(() => {
    localStorage.setItem('label_logo_size', logoSize.toString());
  }, [logoSize]);

  useEffect(() => {
    try {
      localStorage.setItem('label_address_history', JSON.stringify(addressHistory));
    } catch (e) {
      console.error('Error saving label_address_history:', e);
    }
  }, [addressHistory]);

  // --- History Helpers ---
  const addToHistory = (addressTexts) => {
    const now = new Date().toISOString();
    const newEntries = addressTexts.map(text => ({
      id: Math.random().toString(36).substring(2, 9),
      text: text.trim(),
      addedAt: now
    }));
    setAddressHistory(prev => [...newEntries, ...prev]);
  };

  const removeFromHistory = (histId) => {
    setAddressHistory(prev => prev.filter(h => h.id !== histId));
  };

  const clearAllHistory = () => {
    if (window.confirm('Are you sure you want to clear your entire address history?')) {
      setAddressHistory([]);
      localStorage.removeItem('label_address_history');
    }
  };

  const reAddFromHistory = (historyEntry) => {
    const newCard = {
      id: Math.random().toString(36).substring(2, 9),
      text: historyEntry.text,
      type: 'PC'
    };
    setRecipients(prev => [...prev, newCard]);
  };

  // --- Direct Print Handler ---
  const printLabels = () => {
    if (recipients.length === 0) {
      alert('Please add at least one recipient label before printing.');
      return;
    }
    window.print();
  };

  // Save Post Manifest state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ff_post_manifest_parcels', JSON.stringify(postParcels));
    } catch (e) {
      console.error('Error saving ff_post_manifest_parcels:', e);
    }
  }, [postParcels]);

  useEffect(() => {
    try {
      localStorage.setItem('ff_post_manifest_settings', JSON.stringify(postSettings));
    } catch (e) {
      console.error('Error saving ff_post_manifest_settings:', e);
    }
  }, [postSettings]);

  // Keep every Post-labeled address represented in the manifest.
  useEffect(() => {
    const postRecipients = recipients.filter(r => r.type === 'Post');
    if (postRecipients.length === 0) return;

    setPostParcels(prev => {
      const existingRecipientIds = new Set(prev.map(parcel => parcel.recipientId).filter(Boolean));
      const missingRecipients = postRecipients.filter(r => !existingRecipientIds.has(r.id));
      if (missingRecipients.length === 0) return prev;

      const newParcels = missingRecipients.map(r => {
        const extracted = extractAddressDetails(r.text);
        return {
          id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
          recipientId: r.id,
          barcode: '',
          status: 'Pending',
          dispatchedAt: null,
          dispatchNote: '',
          weight: postSettings.defaultWeight || 0.5,
          pincode: extracted.pincode || '',
          receiverName: extracted.receiverName || '',
          receiverMobile: extracted.receiverMobile || '',
          length: postSettings.defaultLength || 30,
          breadth: postSettings.defaultBreadth || 20,
          height: postSettings.defaultHeight || 5,
          rawAddress: r.text,
          createdAt: new Date().toISOString()
        };
      });
      return [...prev, ...newParcels];
    });
  }, [recipients, postSettings.defaultWeight, postSettings.defaultLength, postSettings.defaultBreadth, postSettings.defaultHeight]);

  // Sync a recipient label to postParcels
  const syncRecipientToPostManifest = (rec) => {
    if (!rec || !rec.text) return;
    const extracted = extractAddressDetails(rec.text);
    setPostParcels(prev => {
      const existingIdx = prev.findIndex(p => p.recipientId === rec.id);
      if (existingIdx !== -1) {
        const existing = prev[existingIdx];
        const updated = {
          ...existing,
          rawAddress: rec.text,
          receiverName: existing.receiverName || extracted.receiverName,
          receiverMobile: existing.receiverMobile || extracted.receiverMobile,
          pincode: existing.pincode || extracted.pincode
        };
        const next = [...prev];
        next[existingIdx] = updated;
        return next;
      } else {
        const newParcel = {
          id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
          recipientId: rec.id,
          barcode: '',
          status: 'Pending',
          dispatchedAt: null,
          dispatchNote: '',
          weight: postSettings.defaultWeight || 0.5,
          pincode: extracted.pincode || '',
          receiverName: extracted.receiverName || '',
          receiverMobile: extracted.receiverMobile || '',
          length: postSettings.defaultLength || 30,
          breadth: postSettings.defaultBreadth || 20,
          height: postSettings.defaultHeight || 5,
          rawAddress: rec.text,
          createdAt: new Date().toISOString()
        };
        return [...prev, newParcel];
      }
    });
  };

  // --- Handlers ---
  const handleRecipientChange = (id, text) => {
    setRecipients(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, text };
      }
      return item;
    }));

    // If this recipient is in postParcels, update its raw address and sync extracted info
    setPostParcels(prev => {
      const idx = prev.findIndex(p => p.recipientId === id);
      if (idx !== -1) {
        const existing = prev[idx];
        const extracted = extractAddressDetails(text);
        const next = [...prev];
        next[idx] = {
          ...existing,
          rawAddress: text,
          receiverName: existing.receiverName ? existing.receiverName : extracted.receiverName,
          pincode: existing.pincode ? existing.pincode : extracted.pincode,
          receiverMobile: existing.receiverMobile ? existing.receiverMobile : extracted.receiverMobile
        };
        return next;
      }
      return prev;
    });
  };

  const handleRecipientTypeChange = (id, type) => {
    setRecipients(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, type };
      }
      return item;
    }));

    if (type === 'Post') {
      const rec = recipients.find(r => r.id === id);
      if (rec) {
        syncRecipientToPostManifest(rec);
      }
    }
  };

  const setAllRecipientsType = (type) => {
    setRecipients(prev => {
      const updated = prev.map(item => ({ ...item, type }));
      if (type === 'Post') {
        updated.forEach(rec => syncRecipientToPostManifest(rec));
      }
      return updated;
    });
  };

  const deleteRecipient = (id) => {
    setRecipients(prev => prev.filter(item => item.id !== id));
    setPostParcels(prev => prev.filter(p => p.recipientId !== id));
  };

  const handleUpdatePostParcel = (parcelData) => {
    setPostParcels(prev => {
      const idx = prev.findIndex(p => p.id === parcelData.id);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = parcelData;
        return next;
      }
      return [parcelData, ...prev];
    });
  };

  const handleDeletePostParcel = (id) => {
    setPostParcels(prev => prev.filter(p => p.id !== id));
    if (selectedPostParcelId === id) {
      setSelectedPostParcelId(null);
    }
  };

  const handleDuplicatePostParcel = (parcel) => {
    const clone = {
      ...parcel,
      id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      recipientId: null, // detached clone
      barcode: '',
      createdAt: new Date().toISOString()
    };
    setPostParcels(prev => [clone, ...prev]);
  };

  const handleClearAllPostParcels = () => {
    if (window.confirm('Are you sure you want to clear all parcels from the India Post Manifest?')) {
      localStorage.removeItem('ff_post_manifest_parcels');
      setPostParcels([]);
      setSelectedPostParcelId(null);
    }
  };

  const handleDispatchParcel = (parcel, status, note = '') => {
    if (!parcel) return;
    handleUpdatePostParcel({
      ...parcel,
      status,
      dispatchNote: note.trim(),
      dispatchedAt: status === 'Dispatched' ? new Date().toISOString() : parcel.dispatchedAt || null
    });
  };

  const handleSavePostSettings = (newSettings) => {
    setPostSettings(newSettings);
    localStorage.setItem('ff_post_manifest_settings', JSON.stringify(newSettings));
  };

  const addEmptyRecipient = () => {
    const newCard = {
      id: Math.random().toString(36).substring(2, 9),
      text: 'To,\n',
      type: 'PC'
    };
    setRecipients(prev => [...prev, newCard]);
  };

  const clearAllRecipients = () => {
    if (window.confirm('Are you sure you want to clear all recipient labels?')) {
      setRecipients([]);
      localStorage.removeItem('label_recipients_v2');
    }
  };

  // --- Adaptive Block Parser ---
  const handleParse = () => {
    if (!bulkInput.trim()) return;

    let blocks = [];
    const rawLines = bulkInput.split(/\r?\n/);

    // Check if input contains WhatsApp message headers
    const hasWAHeaders = rawLines.some(line => isWhatsAppHeader(line));

    if (hasWAHeaders) {
      let currentBlock = [];
      rawLines.forEach((line) => {
        if (isWhatsAppHeader(line)) {
          if (currentBlock.length > 0) {
            const blockText = currentBlock.join('\n').trim();
            if (blockText) blocks.push(blockText);
            currentBlock = [];
          }
          const cleanedLine = stripWhatsAppHeader(line);
          if (cleanedLine) {
            currentBlock.push(cleanedLine);
          }
        } else {
          // Normal line inside a block
          const trimmed = line.trim();
          if (trimmed || currentBlock.length > 0) { // Keep empty lines inside block, but only if block has started
            currentBlock.push(line);
          }
        }
      });
      if (currentBlock.length > 0) {
        const blockText = currentBlock.join('\n').trim();
        if (blockText) blocks.push(blockText);
      }
    } 
    // Case A: Separator line '---' is used
    else if (bulkInput.includes('---')) {
      blocks = bulkInput.split(/(?:\r?\n\s*---\s*\r?\n)/)
        .map(b => b.split(/\r?\n/).map(stripWhatsAppHeader).join('\n').trim())
        .filter(Boolean);
    } 
    // Case B: Contains multiple lines starting with "To"
    else if ((bulkInput.match(/^to\b/im) || []).length > 1) {
      let currentBlock = [];
      rawLines.forEach((line) => {
        const trimmed = line.trim();
        if (/^to\b/i.test(trimmed) && currentBlock.length > 0) {
          blocks.push(currentBlock.join('\n').trim());
          currentBlock = [];
        }
        currentBlock.push(stripWhatsAppHeader(line));
      });
      if (currentBlock.length > 0) {
        blocks.push(currentBlock.join('\n').trim());
      }
    } 
    // Case C: Fallback to standard double blank line split
    else {
      blocks = bulkInput.split(/(?:\r?\n\s*\r?\n)/)
        .map(b => b.split(/\r?\n/).map(stripWhatsAppHeader).join('\n').trim())
        .filter(Boolean);
    }

    // Clean any empty lines at start/end of each block
    blocks = blocks.map(b => b.trim()).filter(Boolean);

    const parsedCards = blocks.map(block => ({
      id: Math.random().toString(36).substring(2, 9),
      text: block,
      type: 'PC'
    }));

    if (parsedCards.length > 0) {
      setRecipients(prev => [...prev, ...parsedCards]);
      addToHistory(parsedCards.map(c => c.text));
      setBulkInput('');
      setParseSuccessMsg(`Successfully imported ${parsedCards.length} label(s) matching your pasted format!`);
      setTimeout(() => setParseSuccessMsg(''), 4000);
    }
  };

  const loadExample = () => {
    setBulkInput(DEFAULT_RECIPIENT_INPUT);
  };

  // --- jsPDF Generation ---
  const generatePDF = () => {
    if (recipients.length === 0) {
      alert('Please add at least one recipient label before generating.');
      return;
    }

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'in',
      format: [4, 6]
    });

    recipients.forEach((rec, index) => {
      const isPost = rec.type === 'Post';
      const effectiveFrom = isPost ? postFromAddress : fromAddress;

      // Add page for subsequent labels
      if (index > 0) {
        doc.addPage([4, 6]);
      }

      const printWidth = 4.0 - (2 * labelMargin);

      // Helper: parse hex color to RGB for jsPDF
      const hexToRgb = (hex) => {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return { r, g, b };
      };
      const borderRgb = hexToRgb(borderColor);
      const borderWidthIn = borderWidth / 72; // convert pt to inches

      // 1. Draw outer label border (full 4"x6" rect)
      if (borderStyle !== 'none') {
        doc.setDrawColor(borderRgb.r, borderRgb.g, borderRgb.b);
        doc.setLineWidth(borderWidthIn);
        if (borderStyle === 'dashed') {
          doc.setLineDashPattern([0.15, 0.1], 0);
        } else if (borderStyle === 'dotted') {
          doc.setLineDashPattern([0.03, 0.06], 0);
        } else {
          doc.setLineDashPattern([], 0);
        }
        doc.rect(borderWidthIn / 2, borderWidthIn / 2, 4.0 - borderWidthIn, 6.0 - borderWidthIn);
      }

      // 2. Draw horizontal divider line at Y = 3.0 inches (exact midpoint)
      doc.setDrawColor(borderRgb.r, borderRgb.g, borderRgb.b);
      doc.setLineWidth(borderWidthIn * 0.8);
      
      if (dividerStyle === 'solid') {
        doc.setLineDashPattern([], 0);
        doc.line(0, 3.0, 4.0, 3.0);
      } else if (dividerStyle === 'dashed') {
        doc.setLineDashPattern([0.1, 0.08], 0);
        doc.line(0, 3.0, 4.0, 3.0);
      } else if (dividerStyle === 'dotted') {
        doc.setLineDashPattern([0.02, 0.04], 0);
        doc.line(0, 3.0, 4.0, 3.0);
      }

      // 2. Draw TO address in top half (0 to 3 inches)
      const toHeaderY = labelMargin + 0.15;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(toFontSize + 2);
      doc.setTextColor(0, 0, 0);
      doc.text('TO:', labelMargin, toHeaderY);

      // Render Contractor ID on right top of TO section if Post option is selected
      if (isPost && contractorId && contractorId.trim()) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(toFontSize);
        doc.text(contractorId.trim(), 4.0 - labelMargin, toHeaderY, { align: 'right' });
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(toFontSize);
      const wrappedToLines = doc.splitTextToSize(rec.text || '', printWidth);
      const toLineHeight = (toFontSize * 1.25) / 72; // height in inches

      let currentToY = toHeaderY + toLineHeight + 0.05;
      wrappedToLines.forEach(line => {
        // Only render if it fits inside the top 3 inches (allowing for margin)
        if (currentToY < 3.0 - labelMargin) {
          doc.text(line, labelMargin, currentToY);
          currentToY += toLineHeight;
        }
      });

      // 3. Draw FROM address in bottom half (3 to 6 inches)
      const fromHeaderY = 3.0 + labelMargin + 0.15;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fromFontSize + 2);
      doc.text('FROM:', labelMargin, fromHeaderY);

      // Draw logo in PDF if enabled
      if (showLogo && logoUrl) {
        let format = 'PNG';
        if (logoUrl.startsWith('data:image/jpeg') || logoUrl.startsWith('data:image/jpg')) {
          format = 'JPEG';
        }
        const logoH = logoSize;
        const logoW = logoSize * 2.5;
        const logoX = 4.0 - labelMargin - logoW;
        const logoY = 3.0 + labelMargin + 0.03;
        try {
          doc.addImage(logoUrl, format, logoX, logoY, logoW, logoH);
        } catch (e) {
          console.error("Failed to add image to PDF", e);
        }
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(fromFontSize);
      const wrappedFromLines = doc.splitTextToSize(effectiveFrom || '', printWidth);
      const fromLineHeight = (fromFontSize * 1.25) / 72; // height in inches

      let currentFromY = fromHeaderY + fromLineHeight + 0.05;
      const maxFromY = showBarcode ? 4.95 : (6.0 - labelMargin);
      
      wrappedFromLines.forEach(line => {
        // Only render if it fits inside the bottom half boundaries
        if (currentFromY < maxFromY) {
          doc.text(line, labelMargin, currentFromY);
          currentFromY += fromLineHeight;
        }
      });

      // 4. Draw mock barcode if enabled
      if (showBarcode) {
        const barcodeX = (4.0 - 2.2) / 2; // Centered
        const barcodeY = 5.1;
        const barcodeW = 2.2;
        const barcodeH = 0.45;

        doc.setFillColor(0, 0, 0);
        const numBars = 35;
        const barWidth = barcodeW / numBars;
        const pattern = [1, 2, 1, 3, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 1];

        let currentX = barcodeX;
        for (let i = 0; i < numBars; i++) {
          const widthFactor = pattern[i % pattern.length];
          const w = barWidth * (widthFactor / 2);
          if (i % 2 === 0) {
            doc.rect(currentX, barcodeY, w, barcodeH, 'F');
          }
          currentX += barWidth;
        }

        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        const barcodeText = `*FASHION-${rec.id.toUpperCase()}*`;
        doc.text(barcodeText, 2.0, barcodeY + barcodeH + 0.12, { align: 'center' });
      }

      if (parcelQrImages[rec.id]) {
        try {
          doc.addImage(parcelQrImages[rec.id], 'PNG', 0.18, 5.12, 0.68, 0.68);
        } catch (e) {
          console.error('Failed to add parcel QR code to PDF', e);
        }
      }
    });

    doc.save('fashionfusion_shipping_labels.pdf');
  };

  // --- Pagination helper for print simulator ---
  const pagesCount = recipients.length || 1;

  return (
    <div id="root">
      {/* Header */}
      <header className="app-header">
        <div className="logo-container">
          <div className="logo-icon">
            <Sparkles size={20} />
          </div>
          <div>
            <h1 className="app-title">LabelCraft Pro</h1>
            <p className="app-subtitle">Bulk Shipping Label Creator (4"x6" Thermal Labels)</p>
          </div>
        </div>
        <div className="control-actions">
          {recipients.length > 0 && (
            <>
              <button className="btn btn-secondary" onClick={clearAllRecipients}>
                <RefreshCw size={16} />
                Clear All
              </button>
              <button className="btn btn-secondary" onClick={printLabels}>
                <Printer size={16} />
                Print Labels
              </button>
              <button className="btn btn-primary" onClick={generatePDF}>
                <Download size={16} />
                Generate PDF ({recipients.length} Labels)
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="main-content">
        
        {/* Left Control Panel */}
        <section className="left-panel">
          
          {/* Bulk Addresses Paste Block */}
          <div className="panel-section">
            <h2 className="section-title">
              <Clipboard size={18} className="text-secondary" />
              Bulk Address Input
            </h2>
            <p className="help-text" style={{ marginBottom: '0.75rem' }}>
              Paste raw addresses exactly as you copied them. Auto-splits <b>WhatsApp messages</b>, <code>---</code> dividers, or blank lines!
            </p>
            <textarea
              className="bulk-textarea"
              placeholder="To,&#10;Recipient Name&#10;Street Address&#10;Phone Details&#10;&#10;---&#10;&#10;To&#10;Next Recipient&#10;..."
              value={bulkInput}
              onChange={(e) => setBulkInput(e.target.value)}
            />
            {parseSuccessMsg && (
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '0.5rem', 
                fontSize: '0.85rem', 
                color: 'var(--success)', 
                marginTop: '0.5rem',
                fontWeight: '600'
              }}>
                <CheckCircle2 size={16} />
                {parseSuccessMsg}
              </div>
            )}
            <div className="action-row">
              <button className="btn btn-secondary btn-block" onClick={loadExample}>
                Load Example
              </button>
              <button className="btn btn-primary btn-block" onClick={handleParse} disabled={!bulkInput.trim()}>
                Parse & Add
              </button>
            </div>
            <div style={{ marginTop: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
              <h3 style={{ fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <HelpCircle size={14} /> Smart Layout Engine
              </h3>
              <p className="help-text">
                - Auto-splits bulk address lists cleanly into individual label cards.<br/>
                - Instantly strips <b>WhatsApp timestamps and headers</b> <code>[10/1, 10:37 PM] Name:</code> automatically.<br/>
                - Preserves all formatting, phone numbers, and landmarks precisely.
              </p>
            </div>
          </div>

        </section>

        {/* Right Output Panel */}
        <section className="right-panel">
          <div className="right-panel-header">
            <div className="tab-buttons">
              <button 
                className={`tab-btn ${activeTab === 'dispatch' ? 'active' : ''}`}
                onClick={() => setActiveTab('dispatch')}
                title="Scan parcel QR codes and update status"
              >
                <QrCode size={16} />
                Dispatch Scanner
              </button>
              <button
                className={`tab-btn ${activeTab === 'cards' ? 'active' : ''}`}
                onClick={() => setActiveTab('cards')}
              >
                <Sliders size={16} />
                Edit Labels ({recipients.length})
              </button>
              <button 
                className={`tab-btn ${activeTab === 'print' ? 'active' : ''}`}
                onClick={() => setActiveTab('print')}
              >
                <FileText size={16} />
                4"x6" Preview
              </button>
              <button
                className={`tab-btn ${activeTab === 'post-manifest' ? 'active' : ''}`}
                onClick={() => setActiveTab('post-manifest')}
                title="India Post Excel Manifest generator with exact 48 columns"
              >
                <FileSpreadsheet size={16} style={{ color: activeTab === 'post-manifest' ? 'inherit' : '#10b981' }} />
                Post Details Excel ({postParcels.length})
              </button>
              <button 
                className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <Settings size={16} />
                Settings
              </button>
              <button 
                className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
                onClick={() => setActiveTab('history')}
              >
                <Clock size={16} />
                History{addressHistory.length > 0 ? ` (${addressHistory.length})` : ''}
              </button>
            </div>
            <div>
              {activeTab === 'print' && recipients.length > 0 && (
                <span className="page-indicator">
                  Total: {pagesCount} Label{pagesCount > 1 ? 's' : ''} (4"x6" Thermal)
                </span>
              )}
            </div>
          </div>

          {/* TAB 1: CARD EDITOR */}
          {activeTab === 'cards' && (
            <div>
              {recipients.length > 0 && (
                <div className="cards-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem', backgroundColor: 'var(--bg-card)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                    <Truck size={16} className="text-secondary" />
                    <span>Parcel Preference Bulk Action:</span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button 
                      type="button"
                      className="btn btn-secondary" 
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                      onClick={() => setAllRecipientsType('PC')}
                    >
                      <Truck size={14} /> Set All to Courier (PC)
                    </button>
                    <button 
                      type="button"
                      className="btn btn-secondary" 
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
                      onClick={() => setAllRecipientsType('Post')}
                    >
                      <Mail size={14} style={{ color: '#d97706' }} /> Set All to Post
                    </button>
                  </div>
                </div>
              )}

              {/* POST MANIFEST BANNER NOTIFICATION */}
              {recipients.some(r => r.type === 'Post') && (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.65rem 0.95rem',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '1rem',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem' }}>
                    <FileSpreadsheet size={16} style={{ color: '#10b981' }} />
                    <span>
                      <strong>{recipients.filter(r => r.type === 'Post').length}</strong> label(s) marked as <strong>Post</strong> are in the Post Section.
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ backgroundColor: '#10b981', borderColor: '#10b981', fontSize: '0.78rem', padding: '0.3rem 0.75rem' }}
                    onClick={() => setActiveTab('post-manifest')}
                  >
                    Open Post Details Excel →
                  </button>
                </div>
              )}

              <div className="cards-grid">
                {recipients.map((rec, idx) => {
                  const isPost = rec.type === 'Post';
                  return (
                    <div key={rec.id} className="address-card" style={{ minHeight: '290px', display: 'flex', flexDirection: 'column' }}>
                      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span className="card-index">Label #{idx + 1}</span>
                          <span className={`badge ${isPost ? 'badge-post' : 'badge-pc'}`}>
                            {isPost ? '📮 Post' : '🚚 Courier (PC)'}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <div className="parcel-toggle-group">
                            <button
                              type="button"
                              className={`parcel-btn ${!isPost ? 'active-pc' : ''}`}
                              onClick={() => handleRecipientTypeChange(rec.id, 'PC')}
                              title="Courier / PC Option"
                            >
                              <Truck size={12} />
                              PC
                            </button>
                            <button
                              type="button"
                              className={`parcel-btn ${isPost ? 'active-post' : ''}`}
                              onClick={() => handleRecipientTypeChange(rec.id, 'Post')}
                              title="Post Option (Post FROM address + Contractor ID)"
                            >
                              <Mail size={12} />
                              Post
                            </button>
                          </div>
                          <button 
                            className="btn btn-danger btn-icon-only" 
                            onClick={() => deleteRecipient(rec.id)}
                            title="Delete Label"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {isPost && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {contractorId && (
                            <div style={{ fontSize: '0.75rem', color: '#d97706', backgroundColor: 'var(--bg-input)', padding: '0.35rem 0.6rem', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px dashed #d97706' }}>
                              <span style={{ fontWeight: '700', fontFamily: 'monospace' }}>{contractorId}</span>
                              <span style={{ fontSize: '0.7rem', opacity: 0.8 }}>(Printed Top Right)</span>
                            </div>
                          )}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(16, 185, 129, 0.08)', padding: '0.3rem 0.6rem', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                            <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: '600' }}>
                              ✓ In Post Manifest
                            </span>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '0.2rem 0.5rem', fontSize: '0.72rem', color: '#10b981', borderColor: 'rgba(16, 185, 129, 0.4)' }}
                              onClick={() => {
                                setSelectedPostParcelId(rec.id);
                                setActiveTab('post-manifest');
                              }}
                              title="Enter weight and parcel dimensions in Excel Making"
                            >
                              <FileSpreadsheet size={12} />
                              <span>Excel Making →</span>
                            </button>
                          </div>
                        </div>
                      )}
                      
                      <div className="form-group" style={{ flex: 1, display: 'flex', flexDirection: 'column', marginTop: '0.25rem' }}>
                        <label style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Label Content (Raw Text)</span>
                          <span style={{ fontSize: '0.75rem', color: isPost ? '#d97706' : 'var(--primary)', fontWeight: '600' }}>
                            FROM: {isPost ? 'Post Sender' : 'Standard Sender'}
                          </span>
                        </label>
                        <textarea 
                          style={{ flex: 1, minHeight: '170px', fontFamily: 'monospace', fontSize: '0.85rem', lineHeight: '1.4' }}
                          value={rec.text}
                          onChange={(e) => handleRecipientChange(rec.id, e.target.value)}
                          placeholder="Enter address details exactly..."
                        />
                      </div>
                    </div>
                  );
                })}

                {/* Add card placeholder */}
                <div className="add-card-placeholder" onClick={addEmptyRecipient} style={{ minHeight: '290px' }}>
                  <Plus size={32} />
                  <span style={{ fontWeight: '600', fontSize: '0.95rem' }}>Add New Label</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 4"x6" PRINT SIMULATOR */}
          {activeTab === 'print' && (
            <div className="print-simulator-new">
              {recipients.length === 0 ? (
                <div className="empty-state" style={{ width: '100%' }}>
                  <FileText size={48} className="empty-state-icon" />
                  <h3 className="empty-state-title">No Labels Added</h3>
                  <p>Paste address lists on the left pane and parse them to see the print preview.</p>
                </div>
              ) : (
                <>
                  <div className="preview-controls-row">
                    <span className="scale-label">Zoom: {Math.round(previewScale * 100)}%</span>
                    <input 
                      type="range" 
                      min="0.5" 
                      max="1.5" 
                      step="0.1" 
                      value={previewScale} 
                      onChange={(e) => setPreviewScale(parseFloat(e.target.value))}
                      className="scale-slider"
                      style={{ width: '120px' }}
                    />
                    <button className="btn btn-secondary btn-icon-only" onClick={() => setPreviewScale(1.0)} title="Reset Zoom">
                      <Maximize2 size={14} />
                    </button>
                    <button className="btn btn-print" onClick={printLabels}>
                      <Printer size={15} />
                      Print All Labels
                    </button>
                  </div>
                  
                  <div className="labels-sequence-container">
                    {recipients.map((rec, idx) => {
                      const isPost = rec.type === 'Post';
                      const effectiveFrom = isPost ? postFromAddress : fromAddress;
                      const barcodeValue = `FASHION-${rec.id.toUpperCase()}`;
                      
                      const wrapperStyle = {
                        width: `${4.0 * previewScale}in`,
                        height: `${6.0 * previewScale}in`,
                        overflow: 'hidden',
                        display: 'inline-block',
                        boxShadow: 'var(--shadow-lg)',
                        borderRadius: '4px',
                        backgroundColor: '#ffffff',
                        border: borderStyle === 'none'
                          ? 'none'
                          : `${borderWidth}px ${borderStyle} ${borderColor}`,
                        margin: '10px'
                      };

                      const labelStyle = {
                        width: '4.0in',
                        height: '6.0in',
                        transform: `scale(${previewScale})`,
                        transformOrigin: 'top left',
                        backgroundColor: '#ffffff',
                        color: '#000000',
                        display: 'flex',
                        flexDirection: 'column',
                        position: 'relative',
                        boxSizing: 'border-box'
                      };

                      const toSectionStyle = {
                        height: '3.0in',
                        padding: `${labelMargin}in`,
                        boxSizing: 'border-box',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-start',
                        position: 'relative',
                        overflow: 'hidden',
                        fontSize: `${toFontSize}pt`,
                        lineHeight: '1.3',
                        color: '#000000'
                      };

                      const fromSectionStyle = {
                        height: '3.0in',
                        padding: `${labelMargin}in`,
                        boxSizing: 'border-box',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-start',
                        position: 'relative',
                        overflow: 'hidden',
                        fontSize: `${fromFontSize}pt`,
                        lineHeight: '1.3',
                        color: '#000000'
                      };

                      return (
                        <div key={rec.id} className="label-preview-page">
                          <div className="page-indicator">
                            Label {idx + 1} of {pagesCount} {isPost ? '• 📮 Post' : '• 🚚 Courier (PC)'}
                          </div>
                          <div style={wrapperStyle}>
                            <div style={labelStyle}>
                              {/* TO Section (Top 3 inches) */}
                              <div style={toSectionStyle}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%', marginBottom: '4px' }}>
                                  <div style={{ fontWeight: 'bold', fontSize: `${toFontSize + 2}pt` }}>TO:</div>
                                  {isPost && contractorId && contractorId.trim() && (
                                    <div style={{ 
                                      fontWeight: 'bold', 
                                      fontSize: `${toFontSize - 1}pt`, 
                                      color: '#000', 
                                      textAlign: 'right', 
                                      border: '1.5px solid #000', 
                                      padding: '1px 6px', 
                                      borderRadius: '3px',
                                      backgroundColor: '#ffffff'
                                    }}>
                                      {contractorId.trim()}
                                    </div>
                                  )}
                                </div>
                                <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-sans)' }}>{rec.text}</div>
                              </div>
                              
                              {/* Midpoint Split Divider */}
                              <div className={`divider-line divider-${dividerStyle}`}></div>
                              
                              {/* FROM Section (Bottom 3 inches) */}
                              <div style={fromSectionStyle}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', width: '100%' }}>
                                  <div style={{ fontWeight: 'bold', fontSize: `${fromFontSize + 2}pt` }}>FROM:</div>
                                  {showLogo && logoUrl && (
                                    <img src={logoUrl} alt="Logo" style={{ height: `${logoSize}in`, maxWidth: `${logoSize * 3}in`, objectFit: 'contain' }} />
                                  )}
                                </div>
                                <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-sans)' }}>{effectiveFrom}</div>
                                
                                {/* Mock Barcode inside Bottom half */}
                                {parcelQrImages[rec.id] && (
                                  <img
                                    src={parcelQrImages[rec.id]}
                                    alt="Parcel dispatch QR code"
                                    title="Scan this QR code to update dispatch status"
                                    style={{ position: 'absolute', bottom: '0.12in', left: '0.15in', width: '0.68in', height: '0.68in' }}
                                  />
                                )}
                                {showBarcode && (
                                  <div style={{
                                    position: 'absolute',
                                    bottom: '0.15in',
                                    left: '0',
                                    right: '0',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    pointerEvents: 'none'
                                  }}>
                                    <div style={{ display: 'flex', height: '0.45in', background: '#fff', alignItems: 'center' }}>
                                      {Array.from({ length: 35 }).map((_, bIdx) => {
                                        const pattern = [1, 2, 1, 3, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2, 1];
                                        const wFactor = pattern[bIdx % pattern.length];
                                        const w = wFactor * 1.5;
                                        return (
                                          <div 
                                            key={bIdx} 
                                            style={{
                                              width: `${w}px`,
                                              height: '0.45in',
                                              backgroundColor: bIdx % 2 === 0 ? '#000000' : 'transparent',
                                              marginLeft: '1px'
                                            }}
                                          />
                                        );
                                      })}
                                    </div>
                                    <div style={{ fontSize: '8pt', fontFamily: 'monospace', marginTop: '2px', color: '#000' }}>
                                      {barcodeValue}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: SETTINGS VIEW */}
          {activeTab === 'settings' && (
            <div className="settings-panel">
              <div className="panel-section">
                <h2 className="section-title">
                  <Settings size={18} className="text-secondary" />
                  Sender & Courier Info Settings
                </h2>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '700' }}>
                      <Truck size={15} className="text-secondary" /> Courier / PC Sender Address (FROM)
                    </label>
                    <p className="help-text" style={{ marginBottom: '0.5rem' }}>
                      Appears on the bottom half of labels set to <strong>Courier (PC)</strong>.
                    </p>
                    <textarea 
                      rows={6}
                      style={{ fontFamily: 'monospace', fontSize: '0.9rem', lineHeight: '1.4' }}
                      value={fromAddress} 
                      onChange={(e) => setFromAddress(e.target.value)}
                      placeholder="From,&#10;Your Company Name&#10;Street Details&#10;Phone: XXXXXXXXXX"
                    />
                  </div>

                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '700' }}>
                      <Mail size={15} style={{ color: '#d97706' }} /> Post Sender Address (FROM)
                    </label>
                    <p className="help-text" style={{ marginBottom: '0.5rem' }}>
                      Appears on the bottom half of labels set to <strong>Post</strong>.
                    </p>
                    <textarea 
                      rows={6}
                      style={{ fontFamily: 'monospace', fontSize: '0.9rem', lineHeight: '1.4' }}
                      value={postFromAddress} 
                      onChange={(e) => setPostFromAddress(e.target.value)}
                      placeholder="From,&#10;Postal Sender Address&#10;Street Details&#10;Phone: XXXXXXXXXX"
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '700' }}>
                    <Package size={15} style={{ color: '#d97706' }} /> Contractor ID / License No (for Post Labels)
                  </label>
                  <p className="help-text" style={{ marginBottom: '0.5rem' }}>
                    This Contractor ID will automatically print on the <strong>Top Right Side</strong> of Post address labels.
                  </p>
                  <input 
                    type="text"
                    style={{ width: '100%', padding: '0.55rem 0.75rem', fontFamily: 'monospace', fontSize: '0.9rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-input)', color: 'var(--text-primary)' }}
                    value={contractorId}
                    onChange={(e) => setContractorId(e.target.value)}
                    placeholder="e.g. Contractor ID: 123456 or Permit No: 98765"
                  />
                </div>
              </div>

              <div className="panel-section" style={{ marginTop: '1.25rem' }}>
                <h2 className="section-title">
                  <Sliders size={18} className="text-secondary" />
                  Label Customization & Layout
                </h2>
                
                <div className="settings-grid">
                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Type size={14} /> TO Font Size ({toFontSize}pt)
                    </label>
                    <input 
                      type="range" 
                      min="9" 
                      max="18" 
                      value={toFontSize} 
                      onChange={(e) => setToFontSize(parseInt(e.target.value, 10))}
                      className="slider"
                    />
                  </div>

                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Type size={14} /> FROM Font Size ({fromFontSize}pt)
                    </label>
                    <input 
                      type="range" 
                      min="8" 
                      max="16" 
                      value={fromFontSize} 
                      onChange={(e) => setFromFontSize(parseInt(e.target.value, 10))}
                      className="slider"
                    />
                  </div>

                  <div className="form-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <Ruler size={14} /> Label Margin ({labelMargin}in)
                    </label>
                    <select 
                      value={labelMargin} 
                      onChange={(e) => setLabelMargin(parseFloat(e.target.value))}
                      style={{ width: '100%', padding: '0.5rem' }}
                      className="select-margin"
                    >
                      <option value={0.2}>Compact (0.2 in)</option>
                      <option value={0.3}>Standard (0.3 in)</option>
                      <option value={0.4}>Wide (0.4 in)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Divider Line Style</label>
                    <div className="radio-group" style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                      {['solid', 'dashed', 'dotted', 'none'].map((style) => (
                        <button
                          key={style}
                          type="button"
                          className={`btn btn-secondary ${dividerStyle === style ? 'btn-primary' : ''}`}
                          style={{ flex: 1, padding: '0.35rem', fontSize: '0.8rem', textTransform: 'capitalize' }}
                          onClick={() => setDividerStyle(style)}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="form-group" style={{ gridColumn: 'span 2', marginTop: '0.5rem' }}>
                    <label className="checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textTransform: 'none', fontSize: '0.85rem' }}>
                      <input 
                        type="checkbox" 
                        checked={showBarcode} 
                        onChange={(e) => setShowBarcode(e.target.checked)}
                        style={{ width: 'auto', cursor: 'pointer' }}
                      />
                      Show Mock barcode & serial number on labels
                    </label>
                  </div>
                </div>
              </div>

              {/* Logo Settings Section */}
              <div className="panel-section" style={{ marginTop: '1.25rem' }}>
                <h2 className="section-title">
                  <Sparkles size={18} className="text-secondary" />
                  Logo Settings
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <label className="checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textTransform: 'none', fontSize: '0.85rem' }}>
                    <input 
                      type="checkbox" 
                      checked={showLogo} 
                      onChange={(e) => setShowLogo(e.target.checked)}
                      style={{ width: 'auto', cursor: 'pointer' }}
                    />
                    Enable logo on labels
                  </label>

                  {showLogo && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', border: '1px dashed var(--border-color)', borderRadius: '8px', padding: '1rem', backgroundColor: 'var(--bg-app)' }}>
                      <label style={{ textTransform: 'none', fontSize: '0.85rem' }}>Upload Shop/Store Logo (PNG or JPEG)</label>
                      <input 
                        type="file" 
                        accept="image/png, image/jpeg, image/jpg" 
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (file) {
                            if (file.size > 1024 * 1024) {
                              alert("Please upload a logo smaller than 1MB to ensure browser storage capacity.");
                              return;
                            }
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              setLogoUrl(reader.result);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                        style={{ fontSize: '0.8rem' }}
                      />

                      {logoUrl && (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '0.5rem', backgroundColor: 'var(--bg-card)', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                            <img src={logoUrl} alt="Logo preview" style={{ height: '40px', maxWidth: '100px', objectFit: 'contain' }} />
                            <button 
                              type="button" 
                              className="btn btn-danger" 
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                              onClick={() => {
                                setLogoUrl(null);
                              }}
                            >
                              Remove Logo
                            </button>
                          </div>
                          
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--text-secondary)' }}>
                              Logo Size (Height: {logoSize} in)
                            </label>
                            <input 
                              type="range" 
                              min="0.25" 
                              max="0.75" 
                              step="0.05"
                              value={logoSize} 
                              onChange={(e) => setLogoSize(parseFloat(e.target.value))}
                              className="slider"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Border Settings Section */}
              <div className="panel-section" style={{ marginTop: '1.25rem' }}>
                <h2 className="section-title">
                  <Ruler size={18} className="text-secondary" />
                  Label Border
                </h2>
                <div className="settings-grid">
                  <div className="form-group">
                    <label>Border Style</label>
                    <div className="radio-group" style={{ display: 'flex', gap: '0.4rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                      {['solid', 'dashed', 'dotted', 'none'].map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`btn ${borderStyle === s ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ flex: 1, padding: '0.35rem', fontSize: '0.8rem', textTransform: 'capitalize', minWidth: '60px' }}
                          onClick={() => setBorderStyle(s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Border Width ({borderWidth}px)</label>
                    <input
                      type="range"
                      min="0.5"
                      max="6"
                      step="0.5"
                      value={borderWidth}
                      onChange={(e) => setBorderWidth(parseFloat(e.target.value))}
                      className="slider"
                      disabled={borderStyle === 'none'}
                    />
                  </div>

                  <div className="form-group" style={{ gridColumn: 'span 2' }}>
                    <label>Border Color</label>
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                      {['#000000', '#1a1a2e', '#374151', '#6366f1', '#ef4444', '#10b981'].map((color) => (
                        <button
                          key={color}
                          type="button"
                          title={color}
                          onClick={() => setBorderColor(color)}
                          style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '50%',
                            backgroundColor: color,
                            border: borderColor === color ? '3px solid var(--primary)' : '2px solid transparent',
                            outline: borderColor === color ? '2px solid white' : 'none',
                            cursor: 'pointer',
                            boxShadow: 'var(--shadow-sm)',
                            transition: 'var(--transition)'
                          }}
                        />
                      ))}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <input
                          type="color"
                          value={borderColor}
                          onChange={(e) => setBorderColor(e.target.value)}
                          style={{ width: '36px', height: '32px', cursor: 'pointer', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '2px' }}
                          title="Custom color"
                        />
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{borderColor}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Border Preview */}
              <div className="panel-section" style={{ marginTop: '1.25rem' }}>
                <h2 className="section-title">
                  <FileText size={18} className="text-secondary" />
                  Border Preview
                </h2>
                <div style={{ display: 'flex', justifyContent: 'center', padding: '1rem 0' }}>
                  <div style={{
                    width: '160px',
                    height: '240px',
                    backgroundColor: '#fff',
                    border: borderStyle === 'none' ? '1px dashed #ccc' : `${borderWidth}px ${borderStyle} ${borderColor}`,
                    borderRadius: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    boxShadow: 'var(--shadow-md)'
                  }}>
                    <div style={{ flex: 1, padding: '8px', fontSize: '10px', color: '#222', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <strong style={{ fontSize: '11px' }}>TO:</strong>
                      <span style={{ opacity: 0.7 }}>Recipient Name</span>
                      <span style={{ opacity: 0.7 }}>Address Line 1</span>
                      <span style={{ opacity: 0.7 }}>City, State</span>
                    </div>
                    <div style={{
                      borderTop: dividerStyle === 'none' ? 'none' : `2px ${dividerStyle} ${borderColor}`,
                    }} />
                    <div style={{ flex: 1, padding: '8px', fontSize: '10px', color: '#222', display: 'flex', flexDirection: 'column', gap: '2px', position: 'relative' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                        <strong style={{ fontSize: '11px' }}>FROM:</strong>
                        {showLogo && logoUrl && (
                          <img src={logoUrl} alt="Logo preview" style={{ height: `${logoSize * 40}px`, maxWidth: `${logoSize * 100}px`, objectFit: 'contain' }} />
                        )}
                      </div>
                      <span style={{ opacity: 0.7 }}>Your Company</span>
                      <span style={{ opacity: 0.7 }}>Your Address</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ADDRESS HISTORY */}
          {activeTab === 'history' && (
            <div className="history-panel">
              <div className="panel-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h2 className="section-title" style={{ marginBottom: 0 }}>
                    <Clock size={18} className="text-secondary" />
                    Address History
                  </h2>
                  {addressHistory.length > 0 && (
                    <button className="btn btn-danger" style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }} onClick={clearAllHistory}>
                      <Trash2 size={14} />
                      Clear All
                    </button>
                  )}
                </div>

                {/* Search + Date Filter Controls */}
                {addressHistory.length > 0 && (
                  <div className="history-filters">
                    {/* Name Search Bar with Button */}
                    <div className="history-search-bar">
                      <Search size={16} className="history-search-icon" />
                      <input
                        type="text"
                        placeholder="Search by name or address..."
                        value={historySearch}
                        onChange={(e) => setHistorySearch(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') setHistorySearchActive(historySearch); }}
                        className="history-search-input"
                      />
                      <button
                        className="history-search-btn"
                        onClick={() => setHistorySearchActive(historySearch)}
                        title="Search"
                      >
                        <Search size={15} />
                        Search
                      </button>
                      {historySearchActive && (
                        <button
                          className="history-clear-search-btn"
                          onClick={() => { setHistorySearch(''); setHistorySearchActive(''); }}
                          title="Clear search"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {/* Calendar Date Range Filter */}
                    <div className="history-date-filters">
                      <div className="history-date-filter-icon">
                        <Calendar size={16} />
                        <span>Filter by Date</span>
                      </div>
                      <div className="history-date-inputs">
                        <div className="history-date-field">
                          <label className="history-date-label-text">From</label>
                          <input
                            type="date"
                            value={historyDateFrom}
                            onChange={(e) => setHistoryDateFrom(e.target.value)}
                            className="history-date-input"
                          />
                        </div>
                        <div className="history-date-field">
                          <label className="history-date-label-text">To</label>
                          <input
                            type="date"
                            value={historyDateTo}
                            onChange={(e) => setHistoryDateTo(e.target.value)}
                            className="history-date-input"
                          />
                        </div>
                        {(historyDateFrom || historyDateTo) && (
                          <button
                            className="history-clear-dates-btn"
                            onClick={() => { setHistoryDateFrom(''); setHistoryDateTo(''); }}
                            title="Clear date filter"
                          >
                            <X size={14} />
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Active filters indicator */}
                    {(historySearchActive || historyDateFrom || historyDateTo) && (
                      <div className="history-active-filters">
                        <Filter size={13} />
                        <span>Active filters:</span>
                        {historySearchActive && (
                          <span className="history-filter-tag">
                            Name: "{historySearchActive}"
                            <button onClick={() => { setHistorySearch(''); setHistorySearchActive(''); }}><X size={11} /></button>
                          </span>
                        )}
                        {historyDateFrom && (
                          <span className="history-filter-tag">
                            From: {new Date(historyDateFrom + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            <button onClick={() => setHistoryDateFrom('')}><X size={11} /></button>
                          </span>
                        )}
                        {historyDateTo && (
                          <span className="history-filter-tag">
                            To: {new Date(historyDateTo + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            <button onClick={() => setHistoryDateTo('')}><X size={11} /></button>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {addressHistory.length === 0 ? (
                  <div className="empty-state" style={{ padding: '3rem 2rem' }}>
                    <Clock size={48} className="empty-state-icon" />
                    <h3 className="empty-state-title">No History Yet</h3>
                    <p>Addresses you parse or add will appear here for quick re-use.</p>
                  </div>
                ) : (
                  <div className="history-timeline">
                    {(() => {
                      // Apply search filter
                      let filtered = addressHistory;

                      if (historySearchActive) {
                        filtered = filtered.filter(h =>
                          h.text.toLowerCase().includes(historySearchActive.toLowerCase())
                        );
                      }

                      // Apply date range filter
                      if (historyDateFrom) {
                        const fromDate = new Date(historyDateFrom + 'T00:00:00');
                        filtered = filtered.filter(h => new Date(h.addedAt) >= fromDate);
                      }
                      if (historyDateTo) {
                        const toDate = new Date(historyDateTo + 'T23:59:59');
                        filtered = filtered.filter(h => new Date(h.addedAt) <= toDate);
                      }

                      if (filtered.length === 0) {
                        return (
                          <div className="history-no-results">
                            <Search size={36} style={{ opacity: 0.3 }} />
                            <h4>No matching addresses found</h4>
                            <p>
                              {historySearchActive && <>No results for "<strong>{historySearchActive}</strong>". </>}
                              {(historyDateFrom || historyDateTo) && <>Try adjusting your date range.</>}
                            </p>
                          </div>
                        );
                      }

                      // Results count
                      const resultCount = filtered.length;

                      // Group by date
                      const groups = {};
                      filtered.forEach(h => {
                        const dateKey = new Date(h.addedAt).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        });
                        if (!groups[dateKey]) groups[dateKey] = [];
                        groups[dateKey].push(h);
                      });

                      return (
                        <>
                          <div className="history-results-count">
                            Showing <strong>{resultCount}</strong> address{resultCount !== 1 ? 'es' : ''}
                            {(historySearchActive || historyDateFrom || historyDateTo) ? ' (filtered)' : ''}
                          </div>
                          {Object.entries(groups).map(([dateLabel, entries]) => (
                            <div key={dateLabel} className="history-date-group">
                              <div className="history-date-label">
                                <Calendar size={13} />
                                {dateLabel}
                                <span className="history-date-count">{entries.length}</span>
                              </div>
                              {entries.map((entry) => {
                                const addedDate = new Date(entry.addedAt);
                                const time = addedDate.toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                });
                                const fullDate = addedDate.toLocaleDateString('en-IN', {
                                  weekday: 'short',
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric'
                                });
                                return (
                                  <div key={entry.id} className="history-entry">
                                    <div className="history-entry-dot" />
                                    <div className="history-entry-content">
                                      <div className="history-entry-meta">
                                        <div className="history-entry-date-info">
                                          <span className="history-entry-time">
                                            <Clock size={11} />
                                            {time}
                                          </span>
                                          <span className="history-entry-full-date">
                                            <Calendar size={11} />
                                            Uploaded: {fullDate}
                                          </span>
                                        </div>
                                        <div className="history-entry-actions">
                                          <button
                                            className="btn btn-primary"
                                            style={{ padding: '0.25rem 0.55rem', fontSize: '0.72rem' }}
                                            onClick={() => reAddFromHistory(entry)}
                                            title="Re-add as label"
                                          >
                                            <RotateCcw size={12} />
                                            Re-add
                                          </button>
                                          <button
                                            className="btn btn-danger btn-icon-only"
                                            style={{ padding: '0.25rem' }}
                                            onClick={() => removeFromHistory(entry.id)}
                                            title="Remove from history"
                                          >
                                            <Trash2 size={12} />
                                          </button>
                                        </div>
                                      </div>
                                      <pre className="history-entry-text">{entry.text}</pre>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: INDIA POST DETAILS EXCEL MANIFEST */}
          {(activeTab === 'post-manifest' || activeTab === 'dispatch') && (
            <PostManifestSection
              postParcels={postParcels}
              onUpdateParcel={handleUpdatePostParcel}
              onDeleteParcel={handleDeletePostParcel}
              onDuplicateParcel={handleDuplicatePostParcel}
              onClearAll={handleClearAllPostParcels}
              postSettings={postSettings}
              onSaveSettings={handleSavePostSettings}
              recipients={recipients}
              onSwitchToLabels={() => setActiveTab('cards')}
              onSwitchToHistory={() => setActiveTab('history')}
              selectedParcelId={selectedPostParcelId}
              onDispatchParcel={handleDispatchParcel}
              defaultSubTab={activeTab === 'dispatch' ? 'dispatch' : 'making'}
            />
          )}

        </section>

      </main>

      {/* =====================================================
          PRINT-ONLY LABEL CONTAINER
          Hidden on screen. Rendered by window.print() only.
          Each .pl maps to exactly one 4"x6" thermal page.
          ===================================================== */}
      <div id="print-labels-container" aria-hidden="true">
        {recipients.map((rec) => {
          const isPost = rec.type === 'Post';
          const effectiveFrom = isPost ? postFromAddress : fromAddress;
          const barcodePattern = [1,2,1,3,1,2,3,1,1,2,1,3,2,1,1,3,1,2,1,2,3,1,2,1,1,3,2,1,2,1,3,1,1,2,1];
          const barcodeValue = `FASHION-${rec.id.toUpperCase()}`;

          // Compute border CSS for the outer label box
          const outerBorder = borderStyle === 'none'
            ? 'none'
            : `${borderWidth}px ${borderStyle} ${borderColor}`;

          // Midpoint divider border CSS
          const dividerBorder = dividerStyle === 'none'
            ? 'none'
            : `${Math.max(1, borderWidth * 0.7)}px ${dividerStyle} ${borderColor}`;

          // Compute font sizes for print (pt → in ratio)
          const toFontPt = `${toFontSize}pt`;
          const fromFontPt = `${fromFontSize}pt`;
          const toTitlePt = `${toFontSize + 3}pt`;
          const fromTitlePt = `${fromFontSize + 3}pt`;
          const marginIn = `${labelMargin}in`;

          return (
            <div
              key={rec.id}
              className="pl"
              style={{ border: outerBorder }}
            >
              {/* TOP 3 INCHES — TO address */}
              <div
                className="pl-to"
                style={{ padding: marginIn }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%', marginBottom: '4px' }}>
                  <span className="pl-section-title" style={{ fontSize: toTitlePt }}>TO:</span>
                  {isPost && contractorId && contractorId.trim() && (
                    <span style={{
                      fontSize: `${toFontSize - 1}pt`,
                      fontWeight: 'bold',
                      border: '1.5px solid #000',
                      padding: '1px 5px',
                      borderRadius: '2px',
                      textAlign: 'right',
                      marginLeft: 'auto'
                    }}>
                      {contractorId.trim()}
                    </span>
                  )}
                </div>
                <div className="pl-text" style={{ fontSize: toFontPt, lineHeight: 1.35, fontFamily: 'var(--font-sans)', whiteSpace: 'pre-wrap' }}>{(rec.text || '').trim()}</div>
              </div>

              {/* DIVIDER at exact 3-inch midpoint */}
              <div
                className="pl-divider"
                style={{ borderTop: dividerBorder }}
              />

              {/* BOTTOM 3 INCHES — FROM address */}
              <div
                className="pl-from"
                style={{ padding: marginIn, paddingBottom: showBarcode ? '0.85in' : marginIn }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', width: '100%' }}>
                  <span className="pl-section-title" style={{ fontSize: fromTitlePt, margin: 0 }}>FROM:</span>
                  {showLogo && logoUrl && (
                    <img src={logoUrl} alt="Logo" style={{ height: `${logoSize}in`, maxWidth: `${logoSize * 3}in`, objectFit: 'contain' }} />
                  )}
                </div>
                <div className="pl-text" style={{ fontSize: fromFontPt, lineHeight: 1.35, fontFamily: 'var(--font-sans)', whiteSpace: 'pre-wrap' }}>{(effectiveFrom || '').trim()}</div>

                {showBarcode && (
                  <div className="pl-barcode-wrap">
                    <div className="pl-barcode-bars">
                      {barcodePattern.map((wFactor, bIdx) => (
                        <span
                          key={bIdx}
                          className="pl-bar"
                          style={{
                            width: `${wFactor * 4}px`,
                            backgroundColor: bIdx % 2 === 0 ? '#000000' : 'transparent',
                            marginRight: '1px'
                          }}
                        />
                      ))}
                    </div>
                    <span className="pl-barcode-text">{barcodeValue}</span>
                  </div>
                )}
                {parcelQrImages[rec.id] && (
                  <img
                    src={parcelQrImages[rec.id]}
                    alt="Parcel dispatch QR code"
                    className="pl-qr-code"
                    title="Scan this QR code to update dispatch status"
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
