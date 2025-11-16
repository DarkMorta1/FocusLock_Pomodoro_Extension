function updateDisplay(state) {
  const m = Math.floor(state.remaining / 60);
  const s = state.remaining % 60;
  document.getElementById("timer-display").textContent =
    `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  document.getElementById("mode-label").textContent =
    state.isWorkMode ? "Work Mode 🧠" : "Break Time ☕";
  
  // Update duration inputs
  const workInput = document.getElementById("work-duration");
  const breakInput = document.getElementById("break-duration");
  
  if (!state.isRunning) {
    workInput.value = state.workDuration;
    breakInput.value = state.breakDuration;
    workInput.disabled = false;
    breakInput.disabled = false;
  } else {
    workInput.disabled = true;
    breakInput.disabled = true;
  }
  
  // Update button states
  const startBtn = document.getElementById("start");
  const pauseBtn = document.getElementById("pause");
  if (state.isRunning) {
    startBtn.style.opacity = "0.6";
    startBtn.style.cursor = "not-allowed";
    pauseBtn.style.opacity = "1";
    pauseBtn.style.cursor = "pointer";
  } else {
    startBtn.style.opacity = "1";
    startBtn.style.cursor = "pointer";
    pauseBtn.style.opacity = "0.6";
    pauseBtn.style.cursor = "not-allowed";
  }
}

// Load initial state
chrome.storage.local.get("focuslockState", d => {
  if (d.focuslockState) {
    updateDisplay(d.focuslockState);
  }
});

// Listen for state updates
chrome.runtime.onMessage.addListener(msg => {
  if (msg.type === "UPDATE_UI") updateDisplay(msg.data);
});

// Set up button listeners
["start", "pause", "reset"].forEach(id => {
  document.getElementById(id).addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: `${id.toUpperCase()}_TIMER` });
  });
});

// Set up duration input listeners
const workDurationInput = document.getElementById("work-duration");
const breakDurationInput = document.getElementById("break-duration");

function updateDurations() {
  const workDuration = parseInt(workDurationInput.value) || 7;
  const breakDuration = parseInt(breakDurationInput.value) || 7;
  
  chrome.runtime.sendMessage({
    type: "UPDATE_DURATIONS",
    workDuration: Math.max(1, Math.min(3600, workDuration)),
    breakDuration: Math.max(1, Math.min(3600, breakDuration))
  });
}

workDurationInput.addEventListener("change", updateDurations);
workDurationInput.addEventListener("blur", updateDurations);
breakDurationInput.addEventListener("change", updateDurations);
breakDurationInput.addEventListener("blur", updateDurations);
