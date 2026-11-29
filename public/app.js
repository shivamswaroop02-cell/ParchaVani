const medForm = document.getElementById('medForm');
const voiceBtn = document.getElementById('voiceBtn');
const voiceStatus = document.getElementById('voiceStatus');
const explainBtn = document.getElementById('explainBtn');
const speakGuideBtn = document.getElementById('speakGuideBtn');
const explainResult = document.getElementById('explainResult');
const adherenceBadge = document.getElementById('adherenceBadge');

let lastSpokenGuide = '';

// Text-to-Speech helper for elders/low-vision accessibility
function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-IN';
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

// Fetch and render medicines
async function loadMedicines() {
  const res = await fetch('/api/medicines');
  const medicines = await res.json();

  ['Morning', 'Afternoon', 'Night'].forEach(slot => {
    const container = document.getElementById(`${slot}List`);
    const items = medicines.filter(m => m.slot.toLowerCase() === slot.toLowerCase());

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

  speakText(`Added ${payload.name} for ${payload.slot}`);
  medForm.reset();
  document.getElementById('medDosage').value = '1 Tablet';
  document.getElementById('medTiming').value = 'After Meal';
  loadMedicines();
});

async function toggleMed(id) {
  const res = await fetch(`/api/medicines/${id}/toggle`, { method: 'PATCH' });
  const updated = await res.json();
  if (updated.taken) {
    speakText(`${updated.name} marked as taken.`);
  }
  loadMedicines();
}

async function deleteMed(id) {
  await fetch(`/api/medicines/${id}`, { method: 'DELETE' });
  loadMedicines();
}

// Explain medicine (Key-safe API call)
async function explainMedicine(name) {
  if (!name.trim()) return;
  const res = await fetch('/api/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: name })
  });
  const data = await res.json();

  explainResult.classList.remove('hidden');
  explainResult.innerHTML = `
    <p><strong>${data.medicine}</strong> <small>(${data.notice})</small></p>
    <p><strong>Use:</strong> ${data.use}</p>
    <p><strong>How to take:</strong> ${data.instruction}</p>
    <p><strong>Precaution:</strong> ${data.warning}</p>
  `;

  lastSpokenGuide = `${data.medicine}. ${data.use} ${data.instruction} Precaution: ${data.warning}`;
  speakText(lastSpokenGuide);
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
    speakText(lastSpokenGuide);
  } else {
    speakText('Enter or select a medicine first to hear instructions.');
  }
});

// Voice Recognition (Web Speech API)
voiceBtn.addEventListener('click', () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    voiceStatus.textContent = 'Voice input not supported in this browser. Please type below.';
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = 'en-IN';
  recognition.interimResults = false;

  voiceStatus.textContent = 'Listening... Speak medicine name and slot (Morning/Afternoon/Night)';
  recognition.start();

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    voiceStatus.textContent = `Heard: "${transcript}"`;

    const lower = transcript.toLowerCase();
    if (lower.includes('night') || lower.includes('dinner')) {
      document.getElementById('medSlot').value = 'Night';
    } else if (lower.includes('afternoon') || lower.includes('lunch')) {
      document.getElementById('medSlot').value = 'Afternoon';
    } else {
      document.getElementById('medSlot').value = 'Morning';
    }

    const cleanedName = transcript
      .replace(/add|for|morning|afternoon|night|after|before|breakfast|lunch|dinner/gi, '')
      .trim();

    document.getElementById('medName').value = cleanedName || transcript;
    speakText(`Captured ${cleanedName || transcript}. Click Add Schedule to save.`);
  };

  recognition.onerror = () => {
    voiceStatus.textContent = 'Could not catch voice clearly. Please try again or type below.';
  };
});

loadMedicines();