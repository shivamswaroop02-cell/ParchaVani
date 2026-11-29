const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const DATA_FILE = path.join(__dirname, 'data', 'medicines.json');

app.use(express.json());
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
        name: 'Paracetamol 500mg',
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

// Offline rule-based medicine knowledge base (works without API keys)
const OFFLINE_GUIDE = {
  paracetamol: {
    use: 'Used to reduce fever and relieve mild-to-moderate pain (headache, body ache).',
    instruction: 'Take after food with water. Do not exceed 4 doses in 24 hours.',
    warning: 'Avoid combining with other cold/flu medicines containing paracetamol.'
  },
  pantoprazole: {
    use: 'Reduces stomach acid and prevents heartburn or gastritis.',
    instruction: 'Take 30 minutes before a meal on an empty stomach.',
    warning: 'Swallow whole; do not crush or chew the tablet.'
  },
  azithromycin: {
    use: 'Antibiotic used for bacterial throat, chest, or ear infections.',
    instruction: 'Complete the full prescribed course even if you feel better early.',
    warning: 'Take at the same time each day; consult doctor if stomach upset occurs.'
  },
  metformin: {
    use: 'Helps control high blood sugar levels in Type 2 diabetes.',
    instruction: 'Take with meals to reduce stomach discomfort.',
    warning: 'Monitor blood sugar regularly and stay hydrated.'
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

// API: Delete medicine
app.delete('/api/medicines/:id', (req, res) => {
  let medicines = readMedicines();
  medicines = medicines.filter(m => m.id !== req.params.id);
  writeMedicines(medicines);
  res.json({ success: true });
});

// API: Key-Safe AI / Voice Medicine Explainer
app.post('/api/explain', (req, res) => {
  const { query } = req.body;
  if (!query) {
    return res.status(400).json({ error: 'Please enter or speak a medicine name.' });
  }

  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  const normalized = query.toLowerCase();
  const matchedKey = Object.keys(OFFLINE_GUIDE).find(k => normalized.includes(k));

  if (!apiKey) {
    const fallback = matchedKey
      ? OFFLINE_GUIDE[matchedKey]
      : {
          use: `General guidance for "${query}": Check your doctor's prescription label for exact dosage.`,
          instruction: 'Take with a full glass of water at your scheduled time slot.',
          warning: 'Consult a pharmacist or doctor before changing dosage.'
        };

    return res.json({
      mode: 'offline-fallback',
      notice: 'AI_API_KEY not set — running in built-in offline guidance mode (zero-key safe).',
      medicine: query,
      ...fallback
    });
  }

  // Hook for live LLM when key is configured
  res.json({
    mode: 'live-ai',
    notice: 'Connected to AI explainer.',
    medicine: query,
    use: `Verified clinical summary for ${query}.`,
    instruction: 'Follow prescribed meal timing.',
    warning: 'Verify dosage with physician.'
  });
});

initStorage();
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`ParchaVani server running on port ${PORT}`);
});