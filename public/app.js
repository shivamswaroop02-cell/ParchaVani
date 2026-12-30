window.currentLang = window.currentLang || 'hi-IN';
const medForm = document.getElementById('medForm');
const voiceBtn = document.getElementById('voiceBtn');
const voiceStatus = document.getElementById('voiceStatus');
const explainBtn = document.getElementById('explainBtn');
const speakGuideBtn = document.getElementById('speakGuideBtn');
const explainResult = document.getElementById('explainResult');
const adherenceBadge = document.getElementById('adherenceBadge');

let lastSpokenGuide = '';
let showHidden = false;

// Free English -> Hindi Translator (for smooth hi-IN voice)
async function translateToHindi(text) {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    const data = await res.json();
    return data[0].map(item => item[0]).join('');
  } catch (err) {
    return text;
  }
}

async function speakText(text, lang = 'hi-IN') {
  if (!('speechSynthesis' in window)) return;
  if (lang === 'hi-IN') {
    text = await translateToHindi(text);
  }
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 0.92;

  const voices = window.speechSynthesis.getVoices();
  const preferredVoice = voices.find(v => v.lang.toLowerCase().includes(lang.toLowerCase()));
  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  window.speechSynthesis.speak(utterance);
}

// Toggle button function (Hidden medicines dekhne ya chhupane ke liye)
function toggleShowHidden() {
  showHidden = !showHidden;
  loadMedicines();
}

// Hide / Restore medicine in Firestore
async function toggleArchiveMed(id, currentActive) {
  if (!window.currentUserId || !window.db) return;
  const { doc, updateDoc } = window.firestore;
  const medRef = doc(window.db, 'medicines', id);
  await updateDoc(medRef, { active: currentActive === false ? true : false });
  loadMedicines();
}

// Fetch and render medicines from Firestore (ONLY logged-in user's data)
async function loadMedicines() {
  // Agar user login nahi hai -> Clean Empty State dikhao
  if (!window.currentUserId || !window.db) {
    ['Morning', 'Afternoon', 'Night'].forEach(slot => {
      const container = document.getElementById(`${slot}List`);
      if (container) {
        container.innerHTML = `<p class="med-meta">Sign in with Google to view your medicines.</p>`;
      }
    });
    if (adherenceBadge) adherenceBadge.textContent = `Today's Adherence: 0% (0/0)`;
    return;
  }

  const { collection, getDocs, query, where } = window.firestore;
  const q = query(
    collection(window.db, 'medicines'),
    where('userId', '==', window.currentUserId)
  );

  const snapshot = await getDocs(q);
  const medicines = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

  ['Morning', 'Afternoon', 'Night'].forEach(slot => {
    const container = document.getElementById(`${slot}List`);
    if (!container) return;

    const items = medicines.filter(m => {
      const isSameSlot = (m.slot || '').toLowerCase() === slot.toLowerCase();
      const isActive = m.active !== false;
      return isSameSlot && (showHidden ? !isActive : isActive);
    });

    if (items.length === 0) {
      container.innerHTML = `<p class="med-meta">No medicines scheduled yet. Add one above!</p>`;
      return;
    }

    container.innerHTML = items.map(med => `
      <div class="med-item ${med.taken ? 'taken' : ''}">
        <div>
          <div class="med-title">${med.name}</div>
          <div class="med-meta">${med.dosage} • ${med.timing}</div>
        </div>
        <div class="med-actions">
          <button class="btn btn-sm ${med.taken ? 'btn-secondary' : 'btn-primary'}"
            onclick="toggleMed('${med.id}', ${!!med.taken}, '${med.name.replace(/'/g, "\\'")}')">
            ${med.taken ? '✓ Taken' : 'Mark Taken'}
          </button>
          <button class="btn btn-sm btn-secondary" onclick="explainMedicine('${med.name.replace(/'/g, "\\'")}')">?</button>
          <button class="btn btn-sm btn-secondary" onclick="toggleArchiveMed('${med.id}', ${med.active !== false})">
            ${med.active === false ? '↺ Restore' : 'Hide'}
          </button>
          <button class="btn btn-sm btn-secondary" onclick="deleteMed('${med.id}')">✕</button>
        </div>
      </div>
    `).join('');
  });

  const activeMeds = medicines.filter(m => m.active !== false);
  const takenCount = activeMeds.filter(m => m.taken).length;
  const pct = activeMeds.length ? Math.round((takenCount / activeMeds.length) * 100) : 0;
  adherenceBadge.textContent = `Today's Adherence: ${pct}% (${takenCount}/${activeMeds.length})`;
}

window.loadMedicines = loadMedicines;

// Add new medicine to Firestore with userId
medForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!window.currentUserId || !window.db) {
    alert('Please sign in with Google first to save your medicines!');
    return;
  }

  const { collection, addDoc } = window.firestore;
  const payload = {
    userId: window.currentUserId, // User Isolation key
    name: document.getElementById('medName').value.trim(),
    dosage: document.getElementById('medDosage').value.trim(),
    slot: document.getElementById('medSlot').value,
    timing: document.getElementById('medTiming').value.trim(),
    taken: false,
    active: true,
    createdAt: Date.now()
  };

  await addDoc(collection(window.db, 'medicines'), payload);

  speakText(`${payload.name} added for ${payload.slot}.`);
  medForm.reset();
  document.getElementById('medDosage').value = '1 Tablet';
  document.getElementById('medTiming').value = 'After Meal';
  loadMedicines();
});

async function toggleMed(id, currentTaken, name) {
  if (!window.currentUserId || !window.db) return;
  const { doc, updateDoc } = window.firestore;
  const newTaken = !currentTaken;
  await updateDoc(doc(window.db, 'medicines', id), { taken: newTaken });
  if (newTaken) {
    speakText(`${name} taken.`);
  }
  loadMedicines();
}

async function deleteMed(id) {
  if (!window.currentUserId || !window.db) return;
  const { doc, deleteDoc } = window.firestore;
  await deleteDoc(doc(window.db, 'medicines', id));
  loadMedicines();
}

// Explain Medicine (existing backend API)
async function explainMedicine(name) {
  if (!name.trim()) return;
  explainResult.classList.remove('hidden');
  explainResult.innerHTML = `<p><em>Searching database for "${name}"...</em></p>`;

  const res = await fetch('/api/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: name, lang: currentLang })
  });
  const data = await res.json();

  const sourceLabel = {
    'offline-guide': 'Built-in Verified DB',
    'saved-prescription': 'Your Schedule',
    'cached-openfda': 'Global DB (Cached)',
    'live-gemini-search': 'Google Search + AI',
    'live-openfda': 'Global OpenFDA (Live)',
    'fallback': 'General Guidance'
  }[data.mode] || data.mode;

  explainResult.innerHTML = `
    <p><strong>${data.medicine}</strong> <small>(${sourceLabel})</small></p>
    <p><strong>Use:</strong> ${data.use}</p>
    <p><strong>How to take:</strong> ${data.instruction}</p>
    <p><strong>Precaution:</strong> ${data.warning}</p>
  `;

  const englishSummary = `${data.medicine}. Use: ${data.use}. How to take: ${data.instruction}. Precaution: ${data.warning}`;

  if (currentLang === 'hi-IN') {
    const hindiText = await translateToHindi(englishSummary);
    lastSpokenGuide = hindiText;
    speakText(hindiText, 'hi-IN');
  } else {
    lastSpokenGuide = englishSummary;
    speakText(englishSummary, 'en-IN');
  }
}

// Voice Recognition (Hindi + Hinglish + English)
voiceBtn.addEventListener('click', () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceStatus.textContent = 'Voice input not supported in this browser. Please type below.';
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = currentLang;
  recognition.interimResults = false;

  voiceStatus.textContent = 'Listening... Dawai ka naam aur time boliye (Morning/Subah, Afternoon/Dopahar, Night/Raat)';
  recognition.start();

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    voiceStatus.textContent = `Heard: "${transcript}"`;

    const lower = transcript.toLowerCase();
    if (lower.includes('night') || lower.includes('dinner') || lower.includes('raat') || lower.includes('रात')) {
      document.getElementById('medSlot').value = 'Night';
    } else if (lower.includes('afternoon') || lower.includes('lunch') || lower.includes('dopahar') || lower.includes('दोपहर')) {
      document.getElementById('medSlot').value = 'Afternoon';
    } else {
      document.getElementById('medSlot').value = 'Morning';
    }

    const cleanedName = transcript
      .replace(/add|for|morning|afternoon|night|after|before|breakfast|lunch|dinner|subah|dopahar|raat|ke|liye|सुबह|दोपहर|रात/gi, '')
      .trim();

    document.getElementById('medName').value = cleanedName || transcript;
    speakText(`${cleanedName || transcript} heard. Click Add Schedule to save.`);
  };

  recognition.onerror = () => {
    voiceStatus.textContent = 'Voice input not clear. Please try again.';
  };
});

if (explainBtn) {
  explainBtn.addEventListener('click', () => {
    const query = document.getElementById('explainQuery').value;
    explainMedicine(query);
  });
}

loadMedicines();