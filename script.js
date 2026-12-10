// Key used to store attendance data in browser Local Storage
const STORAGE_KEY = "studentAttendanceData";
const TARGET_PERCENTAGE = 75;

// DOM Elements
const totalInput = document.getElementById("totalClasses");
const attendedInput = document.getElementById("attendedClasses");
const errorMessage = document.getElementById("errorMessage");
const savedBadge = document.getElementById("savedBadge");

const resetBtn = document.getElementById("resetBtn");
const addPresentBtn = document.getElementById("addPresentBtn");
const addMissedBtn = document.getElementById("addMissedBtn");

const statusBadge = document.getElementById("statusBadge");
const percentageDisplay = document.getElementById("percentageDisplay");
const statusTitle = document.getElementById("statusTitle");
const statusDescription = document.getElementById("statusDescription");

const classesNeededDisplay = document.getElementById("classesNeededDisplay");
const classesNeededHint = document.getElementById("classesNeededHint");
const safeSkipDisplay = document.getElementById("safeSkipDisplay");
const safeSkipHint = document.getElementById("safeSkipHint");
const missedClassesDisplay = document.getElementById("missedClassesDisplay");
const progressCircle = document.getElementById("progressCircle");

// Setup SVG progress ring circumference
const CIRCLE_RADIUS = 66;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
progressCircle.style.strokeDasharray = `${CIRCLE_CIRCUMFERENCE} ${CIRCLE_CIRCUMFERENCE}`;
progressCircle.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE;

let savedBadgeTimeout = null;

/**
 * Formats percentage cleanly (e.g. 75% or 76.47%).
 */
function formatPercentage(value) {
  const rounded = Math.round(value * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)}%`;
}

/**
 * Updates the circular SVG progress ring based on a 0-100 percentage.
 */
function updateProgressRing(percentage, isAboveTarget) {
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = CIRCLE_CIRCUMFERENCE - (clamped / 100) * CIRCLE_CIRCUMFERENCE;
  progressCircle.style.strokeDashoffset = offset;

  progressCircle.classList.remove("above-target", "below-target");
  if (percentage > 0) {
    progressCircle.classList.add(isAboveTarget ? "above-target" : "below-target");
  }
}

/**
 * Displays or hides the input validation error message.
 */
function setError(message) {
  if (message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
    totalInput.classList.add("invalid");
    attendedInput.classList.add("invalid");
  } else {
    errorMessage.textContent = "";
    errorMessage.hidden = true;
    totalInput.classList.remove("invalid");
    attendedInput.classList.remove("invalid");
  }
}

/**
 * Resets the dashboard UI back to its default empty state.
 */
function showEmptyState() {
  statusBadge.textContent = "Enter Data";
  statusBadge.className = "status-pill status-neutral";

  percentageDisplay.textContent = "0%";
  updateProgressRing(0, true);

  statusTitle.textContent = "Ready to Calculate";
  statusDescription.textContent =
    "Enter your total classes conducted and classes attended to see your 75% eligibility status.";

  classesNeededDisplay.textContent = "0";
  classesNeededHint.textContent = "Consecutive classes to attend";
  safeSkipDisplay.textContent = "0";
  safeSkipHint.textContent = "Classes you can miss safely";
  missedClassesDisplay.textContent = "0";
}

/**
 * Calculates attendance metrics using exact integer math for the 75% rule.
 */
function calculateMetrics(total, attended) {
  const percentage = (attended / total) * 100;
  // 4 * attended >= 3 * total is mathematically identical to attended / total >= 0.75
  const isAboveOrEqualTarget = 4 * attended >= 3 * total;
  const classesNeeded = isAboveOrEqualTarget ? 0 : 3 * total - 4 * attended;
  const safeSkips = isAboveOrEqualTarget
    ? Math.floor((4 * attended - 3 * total) / 3)
    : 0;
  const missedClasses = total - attended;

  return {
    percentage,
    isAboveOrEqualTarget,
    classesNeeded,
    safeSkips,
    missedClasses,
  };
}

/**
 * Renders the calculated attendance metrics onto the dashboard.
 */
function renderResults(total, attended) {
  const metrics = calculateMetrics(total, attended);
  const formattedPct = formatPercentage(metrics.percentage);

  percentageDisplay.textContent = formattedPct;
  updateProgressRing(metrics.percentage, metrics.isAboveOrEqualTarget);

  classesNeededDisplay.textContent = metrics.classesNeeded;
  safeSkipDisplay.textContent = metrics.safeSkips;
  missedClassesDisplay.textContent = metrics.missedClasses;

  if (metrics.isAboveOrEqualTarget) {
    statusBadge.textContent =
      metrics.percentage === TARGET_PERCENTAGE ? "At 75% Target" : "Above 75%";
    statusBadge.className = "status-pill status-safe";

    statusTitle.textContent = "On Track! Attendance is Safe";
    if (metrics.safeSkips > 0) {
      const classWord = metrics.safeSkips === 1 ? "class" : "classes";
      statusDescription.textContent = `Your attendance is ${formattedPct}. You can miss up to ${metrics.safeSkips} upcoming ${classWord} and still stay at or above 75%.`;
      safeSkipHint.textContent = "Before dropping below 75%";
    } else {
      statusDescription.textContent = `Your attendance is ${formattedPct}. Attend your next class to build a buffer above 75%.`;
      safeSkipHint.textContent = "No buffer classes right now";
    }
    classesNeededHint.textContent = "Target already achieved";
  } else {
    statusBadge.textContent = "Below 75%";
    statusBadge.className = "status-pill status-warning";

    const classWord = metrics.classesNeeded === 1 ? "class" : "classes";
    statusTitle.textContent = "Action Needed: Below 75%";
    statusDescription.textContent = `Your attendance is ${formattedPct}. Attend ${metrics.classesNeeded} more consecutive ${classWord} to reach 75%.`;

    classesNeededHint.textContent = `Consecutive ${classWord} to attend`;
    safeSkipHint.textContent = "Reach 75% first to unlock skips";
  }
}

/**
 * Shows a brief "Saved locally" indicator when data is stored.
 */
function showSavedIndicator() {
  savedBadge.classList.add("visible");
  if (savedBadgeTimeout) {
    clearTimeout(savedBadgeTimeout);
  }
  savedBadgeTimeout = setTimeout(() => {
    savedBadge.classList.remove("visible");
  }, 1800);
}

/**
 * Saves current input values to Local Storage.
 */
function saveToStorage(totalValue, attendedValue) {
  try {
    const payload = JSON.stringify({
      totalClasses: totalValue,
      attendedClasses: attendedValue,
    });
    localStorage.setItem(STORAGE_KEY, payload);
    showSavedIndicator();
  } catch (error) {
    // Ignore storage quota or privacy mode errors gracefully
  }
}

/**
 * Validates current inputs, updates the UI, and optionally saves to storage.
 */
function updateCalculator(shouldSave = true) {
  const totalRaw = totalInput.value.trim();
  const attendedRaw = attendedInput.value.trim();

  // Handle blank inputs
  if (totalRaw === "" && attendedRaw === "") {
    setError("");
    showEmptyState();
    if (shouldSave) {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        // Ignore storage errors
      }
    }
    return;
  }

  if (totalRaw === "" || attendedRaw === "") {
    setError("");
    showEmptyState();
    if (shouldSave) {
      saveToStorage(totalRaw, attendedRaw);
    }
    return;
  }

  const total = Number(totalRaw);
  const attended = Number(attendedRaw);

  // Validate numbers are non-negative whole numbers
  if (
    !Number.isInteger(total) ||
    !Number.isInteger(attended) ||
    total < 0 ||
    attended < 0
  ) {
    setError("Please enter valid non-negative whole numbers.");
    showEmptyState();
    return;
  }

  if (attended > total) {
    setError("Classes attended cannot be greater than total classes conducted.");
    showEmptyState();
    return;
  }

  if (total === 0) {
    setError("");
    showEmptyState();
    if (shouldSave) {
      saveToStorage(totalRaw, attendedRaw);
    }
    return;
  }

  setError("");
  renderResults(total, attended);

  if (shouldSave) {
    saveToStorage(totalRaw, attendedRaw);
  }
}

/**
 * Quick-logs one attended or missed class and recalculates.
 */
function handleQuickLog(attendedDelta) {
  const totalRaw = totalInput.value.trim();
  const attendedRaw = attendedInput.value.trim();

  const currentTotal = totalRaw === "" ? 0 : Number(totalRaw);
  const currentAttended = attendedRaw === "" ? 0 : Number(attendedRaw);

  if (
    !Number.isInteger(currentTotal) ||
    !Number.isInteger(currentAttended) ||
    currentTotal < 0 ||
    currentAttended < 0 ||
    currentAttended > currentTotal
  ) {
    updateCalculator(false);
    return;
  }

  totalInput.value = currentTotal + 1;
  attendedInput.value = currentAttended + attendedDelta;
  updateCalculator(true);
}

/**
 * Clears all inputs, dashboard state, and Local Storage.
 */
function handleReset() {
  totalInput.value = "";
  attendedInput.value = "";
  setError("");
  showEmptyState();
  savedBadge.classList.remove("visible");

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    // Ignore storage errors
  }

  totalInput.focus();
}

/**
 * Loads saved values from Local Storage on initial page load.
 */
function loadSavedData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      showEmptyState();
      return;
    }

    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      if (parsed.totalClasses !== undefined) {
        totalInput.value = parsed.totalClasses;
      }
      if (parsed.attendedClasses !== undefined) {
        attendedInput.value = parsed.attendedClasses;
      }
    }
  } catch (error) {
    // Ignore malformed JSON or blocked storage
  }

  updateCalculator(false);
}

// Event Listeners
totalInput.addEventListener("input", () => updateCalculator(true));
attendedInput.addEventListener("input", () => updateCalculator(true));
addPresentBtn.addEventListener("click", () => handleQuickLog(1));
addMissedBtn.addEventListener("click", () => handleQuickLog(0));
resetBtn.addEventListener("click", handleReset);

// Initialize app on load
document.addEventListener("DOMContentLoaded", loadSavedData);
