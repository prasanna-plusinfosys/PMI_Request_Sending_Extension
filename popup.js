let isRunning = false;
let isPaused = false;
let requestCount = 0;
let targetCount = 500;
let authUserId = null;

// DOM Elements
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const stopBtn = document.getElementById("stopBtn");
const resetBtn = document.getElementById("resetBtn");
const requestCountEl = document.getElementById("requestCount");
const targetCountEl = document.getElementById("targetCount");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const targetInput = document.getElementById("targetInput");
const delayInput = document.getElementById("delayInput");

// Load saved data from storage
chrome.storage.local.get(["requestCount", "targetCount", "authUserid", "automationRunning", "automationPaused"], (result) => {
  if (result.requestCount !== undefined) {
    requestCount = result.requestCount;
    requestCountEl.textContent = requestCount;
  }
  if (result.targetCount !== undefined) {
    targetCount = result.targetCount;
    targetCountEl.textContent = targetCount;
    targetInput.value = targetCount;
  }
  if (result.authUserid !== undefined) {
    authUserId = result.authUserid;
    updateAuthUserDisplay();
  }

  // Restore automation state and update buttons
  const running = result.automationRunning || false;
  const paused = result.automationPaused || false;

  if (running) {
    isRunning = true;
    isPaused = paused;
    startBtn.disabled = true;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;
    targetInput.disabled = true;
    delayInput.disabled = true;

    if (paused) {
      pauseBtn.textContent = "▶ Resume";
      updateStatus("Paused - Click resume to continue", "paused");
    } else {
      pauseBtn.textContent = "⏸ Pause";
      updateStatus("Running - Processing requests...", "running");
    }
  } else {
    isRunning = false;
    isPaused = false;
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    stopBtn.disabled = true;
    targetInput.disabled = false;
    delayInput.disabled = false;
    updateStatus("Idle - Ready to start", "idle");
  }

  updateProgressBar();
});

// Update auth user display
function updateAuthUserDisplay() {
  if (authUserId) {
    statusText.textContent = "Auth User: " + authUserId + " - Ready to start";
  }
}

// Update progress bar
function updateProgressBar() {
  const percentage = Math.min((requestCount / targetCount) * 100, 100);
  progressFill.style.width = percentage + "%";
  progressText.textContent = Math.round(percentage) + "%";
}

// Update status indicator
function updateStatus(status, isDot) {
  statusDot.className = "status-dot " + isDot;
  statusText.textContent = status;
}

// Start button
startBtn.addEventListener("click", () => {
  isRunning = true;
  isPaused = false;
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  stopBtn.disabled = false;
  targetInput.disabled = true;
  delayInput.disabled = true;

  updateStatus("Running - Processing requests...", "running");

  // Save automation state to storage
  chrome.storage.local.set({
    automationRunning: true,
    targetCount: targetCount,
    delayMs: parseInt(delayInput.value)
  });

  chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    chrome.tabs.sendMessage(tab.id, {
      type: "START_AUTOMATION",
      targetCount: targetCount,
      delayMs: parseInt(delayInput.value)
    });
  });
});

// Pause button
pauseBtn.addEventListener("click", () => {
  isPaused = !isPaused;
  if (isPaused) {
    pauseBtn.textContent = "▶ Resume";
    updateStatus("Paused - Click resume to continue", "paused");
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      chrome.tabs.sendMessage(tab.id, { type: "PAUSE_AUTOMATION" });
    });
  } else {
    pauseBtn.textContent = "⏸ Pause";
    updateStatus("Running - Processing requests...", "running");
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      chrome.tabs.sendMessage(tab.id, { type: "RESUME_AUTOMATION" });
    });
  }
});

// Stop button
stopBtn.addEventListener("click", () => {
  isRunning = false;
  isPaused = false;
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  stopBtn.disabled = true;
  pauseBtn.textContent = "⏸ Pause";
  targetInput.disabled = false;
  delayInput.disabled = false;

  updateStatus("Stopped - Ready to start", "idle");

  // Clear automation state
  chrome.storage.local.set({ automationRunning: false });

  chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    chrome.tabs.sendMessage(tab.id, { type: "STOP_AUTOMATION" });
  });
});

// Reset button
resetBtn.addEventListener("click", () => {
  if (confirm("Are you sure you want to reset the request count to 0?")) {
    requestCount = 0;
    requestCountEl.textContent = "0";
    updateProgressBar();
    chrome.storage.local.set({ requestCount: 0 });
  }
});

// Export CSV button
const exportBtn = document.getElementById("exportBtn");
exportBtn.addEventListener("click", () => {
  // Send message to content script to export CSV
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0]) {
      chrome.tabs.sendMessage(tabs[0].id, { type: "EXPORT_CSV" });
    }
  });
});

// Update target count
targetInput.addEventListener("change", () => {
  targetCount = parseInt(targetInput.value) || 500;
  targetCountEl.textContent = targetCount;
  updateProgressBar();
  chrome.storage.local.set({ targetCount: targetCount });
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "UPDATE_COUNT") {
    requestCount = msg.count;
    requestCountEl.textContent = requestCount;
    updateProgressBar();
    chrome.storage.local.set({ requestCount: requestCount });
  } else if (msg.type === "UPDATE_AUTH_USER") {
    authUserId = msg.userId;
    updateAuthUserDisplay();
    chrome.storage.local.set({ authUserid: authUserId });
  } else if (msg.type === "AUTOMATION_COMPLETE") {
    isRunning = false;
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    stopBtn.disabled = true;
    pauseBtn.textContent = "⏸ Pause";
    targetInput.disabled = false;
    delayInput.disabled = false;
    updateStatus("Completed - All requests sent!", "idle");
  } else if (msg.type === "AUTOMATION_ERROR") {
    updateStatus("Error: " + msg.error, "idle");
  }
});
