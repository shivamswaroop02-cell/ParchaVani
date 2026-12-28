const medForm = document.getElementById('medForm');
const voiceBtn = document.getElementById('voiceBtn');
const voiceStatus = document.getElementById('voiceStatus');
const explainBtn = document.getElementById('explainBtn');
const speakGuideBtn = document.getElementById('speakGuideBtn');
const explainResult = document.getElementById('explainResult');
const adherenceBadge = document.getElementById('adherenceBadge');

let lastSpokenGuide = '';
let currentLang = 'en-IN'; // Default: Hindi/Hinglish

//Free English -> Hindi Translator (for smooth hi-IN voice)
async function translateToHindi(text) {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    const data = await res.json();
    return data[0].map(item => item[0]).join('');
  } catch (err) {
    return text; // Agar net slow ho toh original text wapas de do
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

let showHidden = false;

// Toggle button function (Hidden medicines dekhne ya chhupane ke liye)
function toggleShowHidden() {
  showHidden = !showHidden;
  loadMedicines();
}

async function toggleArchiveMed(id) {
  await fetch(`/api/medicines/${id}/archive`, { method: 'PATCH' });
  loadMedicines();
}
// Fetch and render medicines
async function loadMedicines() {
  const res = await fetch('/api/medicines');
  const medicines = await res.json();

  ['Morning', 'Afternoon', 'Night'].forEach(slot => {
    const container = document.getElementById(`${slot}List`);
    const items = medicines.filter(m => {
  const isSameSlot = m.slot.toLowerCase() === slot.toLowerCase();
  const isActive = m.active !== false; // Default sab active hain jab tak hide na karo
  return isSameSlot && (showHidden ? !isActive : isActive);
});

    if (items.length === 0) {
      container.innerHTML = `<p class="med-meta">No medicines scheduled.</p>`;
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
            onclick="toggleMed('${med.id}')">
            ${med.taken ? '✓ Taken' : 'Mark Taken'}
          </button>
          <button class="btn btn-sm btn-secondary" onclick="quickExplain('${med.name}')">?</button>
          <button class="btn btn-sm btn-secondary" onclick="toggleArchiveMed('${med.id}')">
            ${med.active === false ? '↺ Restore' : 'Hide'}
          </button>
          <button class="btn btn-sm btn-secondary" onclick="deleteMed('${med.id}')">✕</button>
        </div>
      </div>
    `).join('');
  });

  const takenCount = medicines.filter(m => m.taken).length;
  const pct = medicines.length ? Math.round((takenCount / medicines.length) * 100) : 0;
  adherenceBadge.textContent = `Today's Adherence: ${pct}% (${takenCount}/${medicines.length})`;
}

// Add new medicine
medForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    name: document.getElementById('medName').value,
    dosage: document.getElementById('medDosage').value,
    slot: document.getElementById('medSlot').value,
    timing: document.getElementById('medTiming').value
  };

  await fetch('/api/medicines', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  speakText(`${payload.name} added for ${payload.slot}.`);
  medForm.reset();
  document.getElementById('medDosage').value = '1 Tablet';
  document.getElementById('medTiming').value = 'After Meal';
  loadMedicines();
});

async function toggleMed(id) {
  const res = await fetch(`/api/medicines/${id}/toggle`, { method: 'PATCH' });
  const updated = await res.json();
  if (updated.taken) {
    speakText(`${updated.name} taken.`);
  }
  loadMedicines();
}

async function deleteMed(id) {
  await fetch(`/api/medicines/${id}`, { method: 'DELETE' });
  loadMedicines();
}

// Upgraded Explain Medicine (Local + OpenFDA Cache + Hindi/Hinglish Voice)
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
}
  const sourceLabel = {
    'offline-guide': 'Built-in Verified DB',
    'saved-prescription': 'Your Schedule',
    'cached-openfda': 'Global DB (Cached)',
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

function quickExplain(name) {
  document.getElementById('explainQuery').value = name;
  explainMedicine(name);
}

explainBtn.addEventListener('click', () => {
  explainMedicine(document.getElementById('explainQuery').value);
});

speakGuideBtn.addEventListener('click', () => {
  if (lastSpokenGuide) {
    speakText(lastSpokenGuide, currentLang);
  } else {
    speakText('Please enter a medicine name or select one from the list.', currentLang);
  }
});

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

loadMedicines();