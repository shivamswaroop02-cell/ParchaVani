const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const{ MsEdgeTTS, OUTPUT_FORMAT}=require('msedge-tts');

const app = express();
const DATA_FILE = path.join(__dirname, 'data', 'medicines.json');

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Ensure data directory and starter data exist
function initStorage() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const starterMedicines = [
      {
        id: 'med-1',
        name: 'Paracetamol 650mg (Dolo 650)',
        dosage: '1 Tablet',
        slot: 'Morning',
        timing: 'After Breakfast (8:30 AM)',
        purpose: 'Fever and mild body pain relief',
        taken: false
      },
      {
        id: 'med-2',
        name: 'Vitamin D3 60K',
        dosage: '1 Capsule',
        slot: 'Afternoon',
        timing: 'After Lunch (1:30 PM)',
        purpose: 'Bone strength and immunity support',
        taken: false
      },
      {
        id: 'med-3',
        name: 'Pantoprazole 40mg',
        dosage: '1 Tablet',
        slot: 'Night',
        timing: 'Before Dinner (8:00 PM)',
        purpose: 'Acidity and stomach acid control',
        taken: false
      }
    ];
    fs.writeFileSync(DATA_FILE, JSON.stringify(starterMedicines, null, 2));
  }
}

function readMedicines() {
  initStorage();
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  return JSON.parse(raw);
}

function writeMedicines(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2));
}

// Comprehensive Offline Medicine Knowledge Base (works without API keys)
const OFFLINE_GUIDE = {
  paracetamol: {
    use: 'Reduces fever and relieves mild-to-moderate pain such as headache, body ache, or toothache.',
    instruction: 'Take after food with water. Maintain at least a 4–6 hour gap between doses (max 4 doses in 24 hours).',
    warning: 'Avoid combining with other cold/flu medicines that already contain paracetamol to prevent liver overload.'
  },
  dolo: {
    use: 'Brand of Paracetamol 650mg used to treat high fever and body pain.',
    instruction: 'Take after a meal with water. Do not take more than 3–4 tablets in 24 hours.',
    warning: 'Excess dosage can harm the liver; consult a doctor if fever persists beyond 3 days.'
  },
  crocin: {
    use: 'Paracetamol-based medicine for fever, headache, and mild pain relief.',
    instruction: 'Take after food with a glass of water.',
    warning: 'Do not mix with other paracetamol-containing tablets.'
  },
  cetirizine: {
    use: 'Antihistamine used for allergy symptoms, sneezing, runny nose, watery eyes, and skin itching.',
    instruction: 'Take 1 tablet once daily, preferably at night after dinner.',
    warning: 'May cause mild drowsiness; avoid driving or operating heavy machinery after taking it.'
  },
  levocetirizine: {
    use: 'Anti-allergic medicine for seasonal allergies, dust allergy, sneezing, and hives.',
    instruction: 'Take once daily in the evening or night with water.',
    warning: 'Can cause slight sleepiness; avoid alcohol while on this medication.'
  },
  montelukast: {
    use: 'Prevents asthma symptoms, seasonal allergies, and nasal congestion (often combined with Levocetirizine).',
    instruction: 'Take 1 tablet daily in the evening or before bedtime.',
    warning: 'Not meant for sudden asthma attacks; use a rescue inhaler if prescribed.'
  },
  pantoprazole: {
    use: 'Reduces excess stomach acid, acidity, heartburn, and acid reflux (GERD).',
    instruction: 'Take 30 minutes before breakfast on an empty stomach.',
    warning: 'Swallow the tablet whole with water; do not crush or chew it.'
  },
  omeprazole: {
    use: 'Treats acidity, heartburn, stomach ulcers, and acid reflux.',
    instruction: 'Take 30 minutes before a meal, preferably in the morning.',
    warning: 'Swallow the capsule whole without opening or chewing.'
  },
  digene: {
    use: 'Antacid that provides quick relief from gas, bloating, acidity, and indigestion.',
    instruction: 'Chew 1–2 tablets thoroughly after meals or as needed.',
    warning: 'Keep a 2-hour gap between antacids and other medicines so absorption is not affected.'
  },
  azithromycin: {
    use: 'Antibiotic used for bacterial throat, chest, sinus, or ear infections.',
    instruction: 'Take once daily at the same time (1 hour before or 2 hours after food). Complete the full course.',
    warning: 'Do not stop early even if you feel better; antibiotics do not work on viral flu.'
  },
  amoxicillin: {
    use: 'Penicillin-type antibiotic for bacterial infections (throat, dental, ear, or urinary infections).',
    instruction: 'Take after food at evenly spaced intervals and complete the full prescribed course.',
    warning: 'Inform your doctor if you have any penicillin allergy or develop a skin rash.'
  },
  augmentin: {
    use: 'Combination antibiotic (Amoxicillin + Clavulanic Acid) for stronger bacterial infections.',
    instruction: 'Take at the start of a meal to reduce stomach upset and complete the full course.',
    warning: 'May cause mild loose motions; stay hydrated and consult a doctor if severe.'
  },
  ibuprofen: {
    use: 'Painkiller and anti-inflammatory medicine for muscle pain, headache, dental pain, and fever.',
    instruction: 'Always take after food or milk to protect the stomach lining.',
    warning: 'Avoid on an empty stomach or if you have gastric ulcers or kidney issues.'
  },
  combiflam: {
    use: 'Combination of Ibuprofen and Paracetamol for strong pain, swelling, and fever relief.',
    instruction: 'Take strictly after food with a full glass of water.',
    warning: 'Do not take on an empty stomach; avoid long-term use without medical advice.'
  },
  aceclofenac: {
    use: 'Relieves joint pain, backache, arthritis pain, and post-injury swelling.',
    instruction: 'Take after meals with water.',
    warning: 'Not recommended for people with severe acidity or stomach ulcers without doctor advice.'
  },
  saridon: {
    use: 'Fast-acting pain reliever commonly used for severe headaches and migraine pain.',
    instruction: 'Take 1 tablet after food with water when headache starts.',
    warning: 'Contains caffeine; avoid taking late at night or exceeding 2 tablets a day.'
  },
  metformin: {
    use: 'First-line medicine to control high blood sugar levels in Type 2 diabetes.',
    instruction: 'Take with or immediately after meals to prevent stomach upset.',
    warning: 'Monitor blood sugar regularly and do not skip meals after taking it.'
  },
  amlodipine: {
    use: 'Calcium channel blocker used to lower high blood pressure (hypertension) and prevent chest pain.',
    instruction: 'Take once daily at the same time each day, with or without food.',
    warning: 'Do not stop abruptly; mild ankle swelling can sometimes occur.'
  },
  telmisartan: {
    use: 'Controls high blood pressure and helps protect heart and kidney health.',
    instruction: 'Take once daily at a fixed time, with or without food.',
    warning: 'Stand up slowly from sitting/lying positions to avoid mild dizziness.'
  },
  atorvastatin: {
    use: 'Lowers bad cholesterol (LDL) and triglycerides to reduce heart attack and stroke risk.',
    instruction: 'Take once daily, usually at night after dinner.',
    warning: 'Report any unexplained muscle pain or weakness to your doctor.'
  },
  thyroxine: {
    use: 'Thyroid hormone replacement for hypothyroidism (underactive thyroid).',
    instruction: 'Take first thing in the morning on an empty stomach, 30–45 minutes before tea or breakfast.',
    warning: 'Keep a 4-hour gap before taking calcium or iron supplements.'
  },
  vitamin: {
    use: 'Nutritional supplement to correct vitamin deficiency, boost immunity, and support energy/bone health.',
    instruction: 'Take after breakfast or lunch for best absorption.',
    warning: 'Stick to the prescribed weekly/daily dose, especially for fat-soluble vitamins like Vitamin D3.'
  },
  shelcal: {
    use: 'Calcium + Vitamin D3 supplement for strong bones, teeth, and joint support.',
    instruction: 'Take 1 tablet after lunch or dinner with water.',
    warning: 'Do not take at the exact same time as iron or thyroid tablets.'
  },
  becosules: {
    use: 'Vitamin B-Complex + Vitamin C capsule for energy, nerve health, and mouth ulcers.',
    instruction: 'Take 1 capsule daily after breakfast.',
    warning: 'Harmless bright yellow coloration of urine is completely normal.'
  },
  limcee: {
    use: 'Vitamin C 500mg chewable tablet for immunity support, skin health, and faster recovery.',
    instruction: 'Chew 1 tablet daily after a meal.',
    warning: 'Excessive doses may cause mild stomach acidity.'
  },
  zincovit: {
    use: 'Multivitamin and multimineral supplement for immunity and general weakness recovery.',
    instruction: 'Take 1 tablet daily after breakfast or lunch.',
    warning: 'Do not exceed 1 tablet per day unless advised by a doctor.'
  },
  ondansetron: {
    use: 'Anti-emetic medicine used to stop nausea and vomiting.',
    instruction: 'Take 30 minutes before meals or as directed when feeling nauseous.',
    warning: 'Stay hydrated with small sips of water or ORS.'
  },
  ors: {
    use: 'Oral Rehydration Salts to restore lost water and essential electrolytes during diarrhea, vomiting, or heat exhaustion.',
    instruction: 'Dissolve 1 full sachet in 1 liter of clean drinking water and sip throughout the day.',
    warning: 'Use the prepared solution within 24 hours; do not boil ORS water after mixing.'
  },
  drotaverine: {
    use: 'Antispasmodic medicine that relieves stomach cramps, abdominal pain, and period pain.',
    instruction: 'Take after food with water when cramps occur.',
    warning: 'Avoid driving if you feel dizzy after taking it.'
  },
  iron: {
    use: 'Increases hemoglobin levels and treats iron-deficiency anemia and fatigue.',
    instruction: 'Take after lunch with water or vitamin C (lemon/orange) for better absorption.',
    warning: 'Avoid tea, coffee, or milk within 1 hour of taking iron; dark stools are normal.'
  },
  aspirin: {
    use: 'Low-dose blood thinner (75mg) used to prevent blood clots and protect heart health.',
    instruction: 'Take once daily after lunch with water.',
    warning: 'Do not take on an empty stomach; consult a doctor before stopping it.'
  }
};

// API: Get all medicines
app.get('/api/medicines', (req, res) => {
  res.json(readMedicines());
});

// API: Add a new medicine
app.post('/api/medicines', (req, res) => {
  const { name, dosage, slot, timing, purpose } = req.body;
  if (!name || !slot) {
    return res.status(400).json({ error: 'Medicine name and time slot are required.' });
  }
  const medicines = readMedicines();
  const newMed = {
    id: 'med-' + Date.now(),
    name: name.trim(),
    dosage: (dosage || '1 Tablet').trim(),
    slot: slot.trim(),
    timing: (timing || 'After Meal').trim(),
    purpose: (purpose || 'General prescribed dose').trim(),
    taken: false
  };
  medicines.push(newMed);
  writeMedicines(medicines);
  res.status(201).json(newMed);
});

// API: Toggle taken status
app.patch('/api/medicines/:id/toggle', (req, res) => {
  const medicines = readMedicines();
  const med = medicines.find(m => m.id === req.params.id);
  if (!med) {
    return res.status(404).json({ error: 'Medicine not found.' });
  }
  med.taken = !med.taken;
  writeMedicines(medicines);
  res.json(med);
});
// API: Hide/Show (Archive/Restore) medicine from main list
app.patch('/api/medicines/:id/archive', (req, res) => {
  const medicines = readMedicines();
  const med = medicines.find(m => m.id === req.params.id);
  if (!med) {
    return res.status(404).json({ error: 'Medicine not found.' });
  }
  med.active = med.active === false ? true : false;
  writeMedicines(medicines);
  res.json(med);
});

// API: Key-Safe AI / Voice Medicine Explainer
// Cache file for newly fetched medicines from OpenFDA
const CACHE_FILE = path.join(__dirname, 'data', 'cache.json');

function readCache() {
  if (!fs.existsSync(CACHE_FILE)) return {};
  return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
}

function writeCache(cache) {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
}

// Helper: Fetch medicine info from OpenFDA (Free, No API Key required)
async function fetchFromOpenFDA(query) {
  const url = `https://api.fda.gov/drug/label.json?search=openfda.brand_name:"${encodeURIComponent(query)}"+openfda.generic_name:"${encodeURIComponent(query)}"&limit=1`;
  const response = await fetch(url);
  if (!response.ok) return null;

  const data = await response.json();
  if (!data.results || data.results.length === 0) return null;

  const drug = data.results[0];
  return {
    use: (drug.indications_and_usage?.[0] || drug.purpose?.[0] || 'General prescribed use.').slice(0, 350),
    instruction: (drug.dosage_and_administration?.[0] || 'Take strictly as directed by your doctor.').slice(0, 300),
    warning: (drug.warnings?.[0] || drug.warnings_and_cautions?.[0] || 'Consult a doctor or pharmacist before use.').slice(0, 300)
  };
}

// Gemini API + Fast Retry & Fallback Helper
async function callGeminiOnce(modelName, payload, apiKey, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      }
    );
    clearTimeout(timer);
    const data = await res.json();

    if (data?.error) {
      console.log(`Model ${modelName} failed:`, JSON.stringify(data));
      return { ok: false, code: data.error.code };
    }

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) return { ok: false, code: 0 };
    return { ok: true, text };
  } catch (err) {
    clearTimeout(timer);
    console.log(`Error with ${modelName}:`, err.message);
    return { ok: false, code: 0 };
  }
}

async function askGeminiWithSearch(medicineName, lang = 'hi-IN') {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.log('ERROR: GEMINI_API_KEY missing in environment!');
    return null;
  }

  const targetLang = lang === 'hi-IN' ? 'simple Hindi (Devanagari script)' : 'simple English';
  const prompt = `
You are a helpful medical assistant for an Indian app called ParchaVani.
Explain the medicine "${medicineName}" (it could be an Indian brand, Ayurvedic medicine, or generic).
Respond ONLY in valid JSON with NO markdown code blocks, using these exact keys in ${targetLang}:
{
  "medicine": "Exact corrected medicine name",
  "use": "1-2 short sentences explaining what it is used for",
  "instruction": "1 short sentence on how it is generally taken",
  "warning": "1 short practical precaution tailored to this specific medicine(e.g., for children, elderly, driving/drowsiness, liver/kidney issues,alcohol, or allergies). Avoid repeating generic pregnancy warnings unless the medicine is specifically risky for pregnancy."
}
  `.trim();

  const model = 'gemini-3.5-flash-lite';

  // Seedha fast call bina google_search tool ke (500 RPD free tier)
  const payloadFast = {
    contents: [{ parts: [{ text: prompt }] }]
  };

  let result = await callGeminiOnce(model, payloadFast, apiKey, 12000);

  // Agar 503 ya 429 aaye toh 1.5s ruk kar ek baar retry karo
  if (!result.ok && (result.code === 503 || result.code === 429)) {
    console.log(`${result.code} spike — retrying in 1.5s...`);
    await new Promise(r => setTimeout(r, 1500));
    result = await callGeminiOnce(model, payloadFast, apiKey, 12000);
  }

  // Step 2: Agar fail/timeout ho, toh turant bina Google Search ke call karo (super fast!)
  if (!result.ok) {
    const payloadFast = {
      contents: [{ parts: [{ text: prompt }] }]
    };
    result = await callGeminiOnce(model, payloadFast, apiKey, 12000);
  }

  if (!result.ok) return null;

  try {
    const cleaned = result.text.replace(/```json|```/g, '').trim();
    return JSON.parse(cleaned);
  } catch (e) {
    console.log('JSON parse error:', e.message);
    return null;
  }
}
app.post('/api/scan-medicine', async (req, res) => {
  try {
    const { imageBase64, mimeType } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'No image provided' });
    }

    const prompt = `Look at this medicine strip, bottle, or prescription image (even if it is rotated sideways or upside down).
Extract ONLY the primary medicine brand name and strength (e.g., "Nosikind 0.1%" or "Dolo 650").
If there is readable text, return the medicine name. Reply "UNKNOWN" only if completely blank or unreadable.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType || 'image/jpeg',
                    data: imageBase64
                  }
                }
              ]
            }
          ]
        })
      }
    );

    const data = await response.json();
    console.log('Gemini scan response:', JSON.stringify(data));
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'UNKNOWN';
    res.json({ medicineName: text });
  } catch (err) {
    console.error('Scan error:', err);
    res.status(500).json({ error: 'Failed to scan medicine image' });
  }
});
// API: Upgraded Global Medicine Explainer (Local -> Saved -> Cache -> OpenFDA)
app.post('/api/explain', async (req, res) => {
  const { lang } = req.body; // lang can be 'en-IN' or 'hi-IN'
  const query =(req.body.query || '').trim();
  if (!query) {
    return res.status(400).json({ error: 'Please enter or speak a medicine name.' });
  }

  const normalized = query.toLowerCase().trim();

  // 1. Check built-in OFFLINE_GUIDE
  const matchedKey = Object.keys(OFFLINE_GUIDE).find(
    k => normalized.includes(k) || (normalized.length >= 3 && k.includes(normalized))
  );
  
  if (matchedKey) {
    return res.json({
      mode: 'offline-guide',
      medicine: query,
      lang: lang || 'hi-IN',
      ...OFFLINE_GUIDE[matchedKey]
    });
  }

  // 2. Check saved user medicines
  const savedMeds = readMedicines();
  const savedMatch = savedMeds.find(m => m.name.toLowerCase().includes(normalized));
  if (savedMatch) {
    return res.json({
      mode: 'saved-prescription',
      medicine: query,
      lang: lang || 'hi-IN',
      use: `${savedMatch.name}: ${savedMatch.purpose}.`,
      instruction: `Recommended dosage: ${savedMatch.dosage} (${savedMatch.timing}).`,
      warning: 'Follow your doctor’s prescription and do not exceed the advised dose.'
    });
  }

  // 3. Check auto-cache
  const cache = readCache();
  if (cache[normalized]) {
    return res.json({
      mode: 'cached-openfda',
      medicine: query,
      lang: lang || 'hi-IN',
      ...cache[normalized]
    });
  }

  // 4. Live fetch from OpenFDA API (World Database)
  try {
    const fdaResult = await fetchFromOpenFDA(query);
    if (fdaResult) {
      cache[normalized] = fdaResult;
      writeCache(cache); // Auto-save for future instant access
      return res.json({
        mode: 'live-openfda',
        medicine: query,
        lang: lang || 'hi-IN',
        ...fdaResult
      });
    }
  } catch (err) {
    console.error('OpenFDA fetch error:', err.message);
  }

  // Layer 3: Gemini + Google Search Fallback
console.log('Calling Gemini for:', query);
const geminiResult = await askGeminiWithSearch(query, lang || 'hi-IN');
if (geminiResult) {
  if (geminiResult) {
  return res.json({
    mode: 'ai-guide',
    lang: lang || 'hi-IN',
    ...geminiResult
  });
}
}
  // 5. Fallback if not found anywhere
  return res.json({
    mode: 'fallback',
    medicine: query,
    lang: lang || 'hi-IN',
    use: `General guidance for "${query}": Exact database entry not found.`,
    instruction: 'Please check the prescription label or take as advised by your doctor.',
    warning: 'Consult a pharmacist or doctor before taking this medicine.'
  });
});

initStorage();
let currentAudio = null;

app.get('/api/tts', async (req, res) => {
  const { text = '', lang = 'hi' } = req.query;
  if (!text.trim()) return res.status(400).send('Text missing');
  app.post('/api/tts', async (req, res) => {
  const { text = '', lang = 'hi' } = req.body || {};
  if (!text.trim()) return res.status(400).send('Text missing');

  try {
    const tts = new MsEdgeTTS();
    const voice = lang === 'en' ? 'en-IN-NeerjaNeural' : 'hi-IN-SwaraNeural';
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

    const { audioStream } = tts.toStream(text.trim());
    const chunks = [];

    audioStream.on('data', (chunk) => chunks.push(chunk));
    audioStream.on('end', () => {
      const audioBuffer = Buffer.concat(chunks);
      res.set('Content-Type', 'audio/mpeg');
      res.set('Content-Length', audioBuffer.length);
      res.set('Access-Control-Allow-Origin', '*');
      res.send(audioBuffer);
    });
    audioStream.on('error', (err) => {
      console.error('Edge TTS Stream Error:', err);
      if (!res.headersSent) res.status(500).send('TTS stream error: ' + err.message);
    });
  } catch (err) {
    console.error('Edge TTS Error:', err);
    res.status(500).send('TTS failed: ' + err.message);
  }
});

  try {
    const tts = new MsEdgeTTS();
    const voice = lang === 'en' ? 'en-IN-NeerjaNeural' : 'hi-IN-SwaraNeural';
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

    const { audioStream } = tts.toStream(text.trim());
    const chunks = [];

    audioStream.on('data', (chunk) => chunks.push(chunk));
    audioStream.on('end', () => {
      const audioBuffer = Buffer.concat(chunks);
      res.set('Content-Type', 'audio/mpeg');
      res.set('Content-Length', audioBuffer.length);
      res.set('Access-Control-Allow-Origin', '*');
      res.send(audioBuffer);
    });
    audioStream.on('error', (err) => {
      console.error('Edge TTS Stream Error:', err);
      if (!res.headersSent) res.status(500).send('TTS stream error: ' + err.message);
    });
  } catch (err) {
    console.error('Edge TTS Error:', err);
    res.status(500).send('TTS failed: ' + err.message);
  }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`ParchaVani server running on port ${PORT}`);
});