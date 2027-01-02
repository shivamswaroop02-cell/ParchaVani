// Real IDs (Abhi Indus Store ke liye Real IDs use kar rahe hain)
const BANNER_AD_ID = "ca-app-pub-1762441101025588/8101992773";
const REWARDED_AD_ID = "ca-app-pub-1762441101025588/3368540842";

// Capacitor AdMob Plugin को सुरक्षित तरीके से एक्सेस करना
function getAdMob() {
  return window.Capacitor && window.Capacitor.Plugins ? window.Capacitor.Plugins.AdMob : null;
}

// Native Android Text-to-Speech (Render /api/tts MP3 Audio + fallback ke saath)
let currentAudio = null;

async function speakText(text, lang = 'hi-IN') {
  if (!text || !text.trim()) return;

  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }

  try {
    const shortLang = lang.split('-')[0] || 'hi';
    const res = await fetch('https://parchavani.onrender.com/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.trim(), lang: shortLang })
    });

    if (!res.ok) throw new Error('TTS HTTP ' + res.status);

    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);

    currentAudio = new Audio(blobUrl);
    currentAudio.onended = () => URL.revokeObjectURL(blobUrl);
    await currentAudio.play();
  } catch (err) {
    console.error('TTS Play Error:', err);
  }
}

// 1. ऐप शुरू होते ही AdMob चालू करें और नीचे Banner दिखाएं
async function initAdMob() {
  const AdMob = getAdMob();
  if (!AdMob) return; // वेब ब्राउज़र में होने पर क्रैश नहीं होगा

  try {
    await AdMob.initialize({ initializeForTesting: true });

    await AdMob.showBanner({
      adId: BANNER_AD_ID,
      adSize: 'ADAPTIVE_BANNER',
      position: 'BOTTOM_CENTER',
      margin: 0,
      isTesting: false ,
    });
  } catch (err) {
    console.error('AdMob init/banner error:', err);
  }
}

// 2. "Watch Ad for +10 Coins" बटन पर यह फंक्शन कॉल करें
async function showRewardedAdForCoins(onRewardEarned) {
  const AdMob = getAdMob();
  if (!AdMob) {
    alert('Rewarded Ads सिर्फ Android ऐप में चलते हैं!');
    return;
  }

  try {
    AdMob.addListener('onRewardedVideoAdReward', (rewardItem) => {
      console.log('Reward earned:', rewardItem);
      if (onRewardEarned) onRewardEarned(10); // +10 Coins जोड़ने के लिए
    });

    await AdMob.prepareRewardVideoAd({
      adId: REWARDED_AD_ID,
      isTesting: true,
    });

    await AdMob.showRewardVideoAd();
  } catch (err) {
    console.error('Rewarded Ad error:', err);
    alert('Ad लोड नहीं हो पाया, कृपया थोड़ी देर बाद फिर कोशिश करें।');
  }
}

// पेज लोड होने पर Banner शुरू करें
document.addEventListener('DOMContentLoaded', () => {
  initAdMob();
});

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
  window.latestMedicines = activeMeds;
  loadUserStats();
  checkAndRewardDailyStreak(activeMeds);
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
    exactTime: document.getElementById('medExactTime')?.value || ' ',
    taken: false,
    active: true,
    createdAt: Date.now()
  };

  await addDoc(collection(window.db, 'medicines'), payload);
  await scheduleMedicineAlarm(payload);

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

  const res = await fetch('https://parchavani.onrender.com/api/explain', {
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

if (speakGuideBtn) {
  speakGuideBtn.addEventListener('click', () => {
    const lang = window.currentLang || 'hi-IN';
    if (lastSpokenGuide) {
      speakText(lastSpokenGuide, lang);
    } else {
      speakText('Pehle koi dawai search karein.', lang);
    }
  });
}

loadMedicines();

// --- 1. HEALTH STREAKS & FAIR COINS (30 Days = 100 Coins) ---
const streakBadge = document.getElementById('streakBadge');
const coinsBadge = document.getElementById('coinsBadge');

function getTodayStr() {
  return new Date().toISOString().split('T')[0];
}

function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
}

async function loadUserStats() {
  if (!window.currentUserId || !window.db) {
    if (streakBadge) streakBadge.textContent = `🔥 Streak: 0/30 Days`;
    if (coinsBadge) coinsBadge.textContent = `🪙 Coins: 0`;
    return;
  }

  const { doc, getDoc } = window.firestore;
  const statsRef = doc(window.db, 'userStats', window.currentUserId);
  const snap = await getDoc(statsRef);

  if (snap.exists()) {
    const data = snap.data();
    if (streakBadge) streakBadge.textContent = `🔥 Streak: ${data.currentStreak || 0}/30 Days`;
    if (coinsBadge) coinsBadge.textContent = `🪙 Coins: ${data.coins || 0}`;
  } else {
    if (streakBadge) streakBadge.textContent = `🔥 Streak: 0/30 Days`;
    if (coinsBadge) coinsBadge.textContent = `🪙 Coins: 0`;
  }
}

async function checkAndRewardDailyStreak(activeMeds) {
  if (!window.currentUserId || !window.db || !activeMeds || activeMeds.length === 0) return;

  const allTaken = activeMeds.every(m => m.taken === true);
  if (!allTaken) return;

  const { doc, getDoc, setDoc } = window.firestore;
  const statsRef = doc(window.db, 'userStats', window.currentUserId);
  const snap = await getDoc(statsRef);

  const today = getTodayStr();
  const yesterday = getYesterdayStr();

  let coins = 0;
  let currentStreak = 0;
  let lastCompletedDate = '';

  if (snap.exists()) {
    const data = snap.data();
    coins = data.coins || 0;
    currentStreak = data.currentStreak || 0;
    lastCompletedDate = data.lastCompletedDate || '';
  }

  if (lastCompletedDate === today) return;

  if (lastCompletedDate === yesterday) {
    currentStreak += 1;
  } else {
    currentStreak = 1;
  }

  // Fair Math: +3 coins/day + 10 bonus on Day 30 (Total 100 Coins)
  let earnedToday = 3;
  let bonusMsg = '';
  if (currentStreak % 30 === 0) {
    earnedToday += 10;
    bonusMsg = ' +10 Bonus (30-Day Streak Complete!)';
  }

  coins += earnedToday;

  await setDoc(statsRef, {
    userId: window.currentUserId,
    coins,
    currentStreak,
    lastCompletedDate: today
  }, { merge: true });

  if (streakBadge) streakBadge.textContent = `🔥 Streak: ${currentStreak}/30 Days`;
  if (coinsBadge) coinsBadge.textContent = `🪙 Coins: ${coins}`;
  speakText(`Badhai ho! Aaj ki saari dawaiyan poori hui. Aapko ${earnedToday} coins mile.`);
  alert(`🎉 Daily Goal Complete! +${earnedToday} Health Coins${bonusMsg}`);
}

// --- 2. CUSTOM THEMES (Saved in localStorage) ---
const themeSelect = document.getElementById('themeSelect');
function applyTheme(theme) {
  document.body.classList.remove('theme-dark', 'theme-teal');
  if (theme === 'dark') document.body.classList.add('theme-dark');
  if (theme === 'teal') document.body.classList.add('theme-teal');
  localStorage.setItem('parchavani_theme', theme);
}

if (themeSelect) {
  const savedTheme = localStorage.getItem('parchavani_theme') || 'light';
  themeSelect.value = savedTheme;
  applyTheme(savedTheme);
  themeSelect.addEventListener('change', (e) => applyTheme(e.target.value));
}

// --- 3. PDF HEALTH REPORT GENERATOR (30 Coins Pay-Per-Download + Auto-Relock) ---
const pdfReportBtn = document.getElementById('pdfReportBtn');
if (pdfReportBtn) {
  pdfReportBtn.addEventListener('click', async () => {
    const PDF_COST = 30;
    const coinsBadgeEl = document.getElementById('coinsBadge');
    const modalBalanceEl = document.getElementById('modalCoinsBalance');
    const match = (coinsBadgeEl?.textContent || '0').match(/\d+/);
    const currentCoins = match ? parseInt(match[0], 10) : 0;

    if (currentCoins < PDF_COST) {
      alert(`Is Pro PDF Report ko download karne ke liye ${PDF_COST} Coins chahiye! (Abhi aapke paas ${currentCoins} Coins hain). Rewards mein jaakar ek short ad dekho aur +10 Coins kamao!`);
      return;
    }

    const confirmUnlock = confirm(`Kya aap ${PDF_COST} Coins use karke yeh PDF report download karna chahte hain? (Download ke baad yeh wapas lock ho jayegi.)`);
    if (!confirmUnlock) return;

    // 1. Deduct 30 Coins (UI + localStorage + Firestore)
    const newCoins = currentCoins - PDF_COST;
    if (coinsBadgeEl) coinsBadgeEl.textContent = `🪙 Coins: ${newCoins}`;
    if (modalBalanceEl) modalBalanceEl.textContent = newCoins;
    localStorage.setItem('parchavani_coins', String(newCoins));

    if (window.currentUserId && window.db) {
      const { doc, setDoc } = window.firestore;
      const statsRef = doc(window.db, 'userStats', window.currentUserId);
      await setDoc(statsRef, { coins: newCoins }, { merge: true });
    }

    // 2. Generate & Print PDF Report
    const meds = window.latestMedicines || [];
    const today = new Date().toLocaleDateString('en-IN');
    const takenCount = meds.filter(m => m.taken).length;
    const pct = meds.length ? Math.round((takenCount / meds.length) * 100) : 0;

    const rows = meds.length
      ? meds.map(m => `
          <tr>
            <td>${m.name}</td>
            <td>${m.dosage}</td>
            <td>${m.slot}</td>
            <td>${m.timing}</td>
            <td>${m.taken ? '✓ Taken' : 'Pending'}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="5" style="text-align:center;">No active medicines scheduled.</td></tr>`;

    const win = window.open('', '_blank');
    win.document.write(`
      <html>
        <head>
          <title>ParchaVani Health Report - ${today}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
            h1 { color: #0f766e; margin-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #ccc; padding: 10px; text-align: left; }
            th { background: #f1f5f9; }
          </style>
        </head>
        <body>
          <h1>ParchaVani — Medicine & Adherence Report</h1>
          <p><strong>Date:</strong> ${today} | <strong>Adherence:</strong> ${pct}% (${takenCount}/${meds.length})</p>
          <table>
            <thead>
              <tr><th>Medicine</th><th>Dosage</th><th>Slot</th><th>Timing</th><th>Status</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <p style="margin-top:20px; font-size:12px; color:#666;">Generated via ParchaVani Voice-First Medicine Assistant</p>
        </body>
      </html>
    `);
    win.document.close();
    win.print();

    // 3. Auto-Relock message (har naye download par wapas 30 coins lagenge)
    alert('✅ PDF Report unlocked & ready! Agli report ke liye wapas 30 Coins lagenge.');
  });
}

const cameraBtn = document.getElementById('cameraBtn');
const cameraInput = document.getElementById('cameraInput');
const cameraStatus = document.getElementById('cameraStatus');
const scanActions = document.getElementById('scanActions');
const scanAddBtn = document.getElementById('scanAddBtn');
const scanExplainBtn = document.getElementById('scanExplainBtn');

let lastScannedMed = '';

if (cameraBtn && cameraInput) {
  cameraBtn.addEventListener('click', () => cameraInput.click());

  cameraInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    cameraStatus.textContent = '🔍 Photo scan ho rahi hai, please wait...';
    if (scanActions) scanActions.style.display = 'none';

    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const base64Data = reader.result.split(',')[1];
        const res = await fetch('https://parchavani.onrender.com/api/scan-medicine', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64Data,
            mimeType: file.type
          })
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`HTTP ${res.status}: ${errText}`);
        }

        const data = await res.json();
        const detectedName = (data.medicineName || '').trim();

        if (!detectedName || detectedName === 'UNKNOWN') {
          cameraStatus.textContent = '⚠️ Dawai ka naam saaf nahi dikha. Clear photo lekar phir try karein.';
          return;
        }

        lastScannedMed = detectedName;
        cameraStatus.textContent = `✅ Detected: ${detectedName} — Kya karna chahte hain?`;
        if (scanActions) scanActions.style.display = 'flex';
      } catch (err) {
        console.error(err);
        cameraStatus.textContent = '❌ Scan failed:' + err.message;
      }
    };
    reader.readAsDataURL(file);
  });
}

// Option 1: Add to Schedule
if (scanAddBtn) {
  scanAddBtn.addEventListener('click', () => {
    if (!lastScannedMed) return;
    const medNameInput = document.getElementById('medName');
    if (medNameInput) {
      medNameInput.value = lastScannedMed;
      medNameInput.focus();
      medNameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    cameraStatus.textContent = `📝 "${lastScannedMed}" form mein bhar diya hai. Slot aur timing check karke Add dabayein.`;
  });
}

// Option 2: Explain Medicine
if (scanExplainBtn) {
  scanExplainBtn.addEventListener('click', () => {
    if (!lastScannedMed) return;
    const explainInput = document.getElementById('explainQuery');
    if (explainInput) {
      explainInput.value = lastScannedMed;
      explainInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (typeof explainMedicine === 'function') {
      explainMedicine(lastScannedMed);
    }
    cameraStatus.textContent = `🔊 "${lastScannedMed}" ke baare mein jaankari nikaal rahe hain...`;
  });
}

// === Rewards Store Modal Logic ===
document.addEventListener('DOMContentLoaded', () => {
  const openBtn = document.getElementById('openRewardsBtn');
  const closeBtn = document.getElementById('closeRewardsBtn');
  const modal = document.getElementById('rewardsModal');
  const modalBalance = document.getElementById('modalCoinsBalance');
  const coinsBadge = document.getElementById('coinsBadge');
  const watchAdBtn = document.getElementById('watchAdBtn');
  const couponOutput = document.getElementById('couponOutput');

  if (!openBtn || !modal) return;

  // Helper: Dashboard se current coins padhna
  function getCurrentCoins() {
    const match = (coinsBadge?.textContent || '0').match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }

  // Helper: Coins update karna (UI + localStorage + Firestore)
  async function setCoins(amount) {
    if (coinsBadge) coinsBadge.textContent = `🪙 Coins: ${amount}`;
    if (modalBalance) modalBalance.textContent = amount;
    localStorage.setItem('parchavani_coins', String(amount));

    if (window.currentUserId && window.db) {
      const { doc, setDoc } = window.firestore;
      const statsRef = doc(window.db, 'userStats', window.currentUserId);
      await setDoc(statsRef, { coins: amount }, { merge: true });
    }
  }

  // Helper: Unlocked perks load karna
  function getUnlockedPerks() {
    try {
      return JSON.parse(localStorage.getItem('parchavani_unlocked_perks') || '[]');
    } catch {
      return [];
    }
  }

  function refreshPerkButtons() {
    const unlocked = getUnlockedPerks();
    document.querySelectorAll('.btn-redeem').forEach(btn => {
      const id = btn.dataset.id;
      if (unlocked.includes(id)) {
        btn.textContent = 'Unlocked ✅';
        btn.disabled = true;
      }
    });
  }

  // Modal Open / Close
  openBtn.addEventListener('click', () => {
    const current = getCurrentCoins();
    if (modalBalance) modalBalance.textContent = current;
    refreshPerkButtons();
    modal.classList.remove('hidden');
  });

  closeBtn?.addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  // Tab Switching (App Perks / Pharmacy Deals)
  document.querySelectorAll('.rewards-tabs .tab-btn').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.rewards-tabs .tab-btn').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`tab-${tab.dataset.tab}`)?.classList.add('active');
    });
  });

  // Watch Ad Hook (Connected to AdMob Rewarded Ad for +10 Coins)
  watchAdBtn?.addEventListener('click', async () => {
    watchAdBtn.disabled = true;
    watchAdBtn.textContent = 'Loading Ad...';

    const AdMob = getAdMob();
    if (!AdMob) {
      // Web browser fallback (testing ke liye)
      alert('Rewarded Ad sirf Android app mein chalta hai!');
      watchAdBtn.textContent = '+10 Coins';
      watchAdBtn.disabled = false;
      return;
    }

    await showRewardedAdForCoins(async (earnedCoins) => {
      const newCoins = getCurrentCoins() + earnedCoins;
      await setCoins(newCoins);
      alert(`🎉 +${earnedCoins} Bonus Coins added!`);
    });

    watchAdBtn.textContent = '+10 Coins';
    watchAdBtn.disabled = false;
  });

  // Redeem In-App Perks
  document.querySelectorAll('.btn-redeem').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const cost = parseInt(btn.dataset.cost, 10);
      const current = getCurrentCoins();

      if (current < cost) {
        alert(`Is perk ke liye ${cost} Coins chahiye! (Abhi aapke paas ${current} Coins hain)`);
        return;
      }

      setCoins(current - cost);
      const unlocked = getUnlockedPerks();
      if (!unlocked.includes(id)) unlocked.push(id);
      localStorage.setItem('parchavani_unlocked_perks', JSON.stringify(unlocked));
      refreshPerkButtons();
      alert('🎉 Perk unlocked successfully!');
    });
  });

  // Redeem Pharmacy Deal Coupon
  document.querySelectorAll('.btn-redeem-coupon').forEach(btn => {
    btn.addEventListener('click', () => {
      const cost = parseInt(btn.dataset.cost, 10);
      const code = btn.dataset.code;
      const url = btn.dataset.url;
      const current = getCurrentCoins();

      if (current < cost) {
        alert(`Is coupon ke liye ${cost} Coins chahiye! (Abhi aapke paas ${current} Coins hain)`);
        return;
      }

      setCoins(current - cost);
      if (couponOutput) {
        couponOutput.classList.remove('hidden');
        couponOutput.innerHTML = `
          <strong>🎉 Coupon Unlocked!</strong><br/>
          Code: <code>${code}</code><br/>
          <a href="${url}" target="_blank" style="color:#0d9488; font-weight:600;">Open Partner Site →</a>
        `;
      }
    });
  });

  // Page load par saved coins restore karna
  const savedCoins = localStorage.getItem('parchavani_coins');
  if (savedCoins !== null && getCurrentCoins() === 0) {
    setCoins(parseInt(savedCoins, 10) || 0);
  }
});
// Capacitor Local Notifications (Medicine Reminder / Alarm)
function getLocalNotifications() {
  return window.Capacitor && window.Capacitor.Plugins
    ? window.Capacitor.Plugins.LocalNotifications
    : null;
}

// App start hone par notification permission maango
async function initMedicineReminders() {
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications) return;

  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display === 'granted') {
      // High-importance channel taaki sound + vibration + popup aaye
      await LocalNotifications.createChannel({
        id: 'parchavani_loud_alarm_v2',
        name: 'Loud Medicine Alarm',
        description: 'Alarm sound for medicines',
        importance: 5, // MAX importance (Sound + Heads-up popup)
        visibility: 1,
        vibration: true,
        sound:'alarm.mp3' // Custom file in android/app/src/main/res/raw/alarm.mp3
      });
      console.log('Medicine reminder channel created');
    }
  } catch (err) {
    console.error('Notification permission error:', err);
  }
}

// Kisi dawai ke liye daily repeating alarm set karo (e.g., slot = 'Morning' | 'Afternoon' | 'Night')
async function scheduleMedicineAlarm(med) {
  const LocalNotifications = getLocalNotifications();
  if (!LocalNotifications) return;

  // Slot ke hisaab se default time (24-hour format)
  let hour = 8, minute = 30;
  const slotLower = (med.slot || '').toLowerCase();
  if (slotLower.includes('afternoon') || slotLower.includes('dopahar')) {
    hour = 13; minute = 30;
  } else if (slotLower.includes('night') || slotLower.includes('raat')) {
    hour = 20; minute = 0;
  }

  if (med.exactTime && med.exactTime.includes(':')) {
  const [h, m] = med.exactTime.split(':').map(Number);
  hour = h;
  minute = m;
}
  // Unique numeric ID (Android ko integer ID chahiye)
  const notifId = Math.abs(
    String(med.id || Date.now())
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  ) % 100000;

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          channelId: 'parchavani_loud_alarm_v2',
          sound: 'alarm.mp3',
          title: '⏰ Dawai ka samay ho gaya!',
          body: `${med.name} (${med.dosage || '1 Tablet'}) — ${med.timing || med.slot}`,
          schedule: {
            on: { hour, minute },
            repeats: true,
            allowWhileIdle: true
          },
          smallIcon: 'ic_launcher'
        }
      ]
    });
    console.log('Alarm scheduled for:', med.name, `${hour}:${minute}`);
  } catch (err) {
    console.error('Alarm schedule error:', err);
  }
}

// App load par permission call karo
document.addEventListener('DOMContentLoaded', () => {
  initMedicineReminders();
});