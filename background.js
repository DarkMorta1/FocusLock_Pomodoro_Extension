let state = {
  isRunning: false,
  isWorkMode: true,
  remaining: 7,
  workDuration: 7,
  breakDuration: 7
};

function updateState(updates) {
  state = { ...state, ...updates };
  chrome.storage.local.set({ focuslockState: state });
  chrome.runtime.sendMessage({ type: "UPDATE_UI", data: state });
}

function notifyAllTabs(action, message, sound, remaining = null, isRunning = false) {
  console.log("notifyAllTabs called:", action, message, remaining);
  chrome.tabs.query({}, tabs => {
    console.log("Found tabs:", tabs.length);
    tabs.forEach(tab => {
      if (tab.url && (tab.url.startsWith("http") || tab.url.startsWith("chrome://") || tab.url.startsWith("edge://"))) {
        console.log("Sending message to tab:", tab.id, tab.url);
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (a, m, s, r, ir) => {
            console.log("Executing script in tab, posting message:", a, m, r);
            window.postMessage({ focuslock: { action: a, message: m, sound: s, remaining: r, isRunning: ir } }, "*");
          },
          args: [action, message, sound, remaining, isRunning]
        }).catch((err) => {
          console.log("Error executing script in tab:", tab.id, err);
        });
      }
    });
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "GET_STATE") {
    sendResponse(state);
    return true;
  } else if (msg.type === "START_TIMER") {
    if (!state.isRunning) {
      state.isRunning = true;
      updateState({});
      chrome.alarms.clearAll();
      chrome.alarms.create("focuslock_tick", { periodInMinutes: 1/60 });
      if (state.isWorkMode) {
        notifyAllTabs("show_work_notification", "", null, state.remaining, true);
      } else {
        notifyAllTabs("locked_overlay", `☕ Break Time! Rest for ${state.breakDuration} seconds`, null, state.remaining, true);
      }
    }
  } else if (msg.type === "PAUSE_TIMER") {
    state.isRunning = false;
    chrome.alarms.clearAll();
    notifyAllTabs("hide_overlay", "", null);
    notifyAllTabs("hide_work_notification", "", null);
    notifyAllTabs("hide_break_notification", "", null);
    updateState({});
  } else if (msg.type === "RESET_TIMER") {
    chrome.alarms.clearAll();
    state.isRunning = false;
    state.isWorkMode = true;
    state.remaining = state.workDuration;
    updateState({});
    notifyAllTabs("hide_overlay", "", null);
    notifyAllTabs("hide_work_notification", "", null);
    notifyAllTabs("hide_break_notification", "", null);
  } else if (msg.type === "UPDATE_DURATIONS") {
    // Update durations
    state.workDuration = msg.workDuration;
    state.breakDuration = msg.breakDuration;
    
    // If timer is not running, update remaining time to match current mode
    if (!state.isRunning) {
      state.remaining = state.isWorkMode ? state.workDuration : state.breakDuration;
    }
    updateState({});
  }
});

// Load state on startup
chrome.storage.local.get("focuslockState", (data) => {
  if (data.focuslockState) {
    state = { ...state, ...data.focuslockState };
    if (state.isRunning) {
      chrome.alarms.clearAll();
      chrome.alarms.create("focuslock_tick", { periodInMinutes: 1/60 });
      if (!state.isWorkMode) {
        notifyAllTabs("locked_overlay", `☕ Break Time! Rest for ${state.remaining} seconds`, null, state.remaining, true);
      } else {
        notifyAllTabs("show_work_notification", "", null, state.remaining, true);
      }
    }
  }
});

chrome.alarms.onAlarm.addListener(() => {
  if (!state.isRunning) return;

  state.remaining--;
  if (state.remaining <= 0) {
    if (state.isWorkMode) {
      // Work time ended, start break time
      state.isWorkMode = false;
      state.remaining = state.breakDuration;
      notifyAllTabs("locked_overlay", `☕ Break Time! Rest for ${state.breakDuration} seconds`, null, state.remaining, true);
      notifyAllTabs("hide_work_notification", "", null);
    } else {
      // Break time ended, start work time
      state.isWorkMode = true;
      state.remaining = state.workDuration;
      notifyAllTabs("hide_overlay", "", null);
      notifyAllTabs("hide_break_notification", "", null);
      notifyAllTabs("show_work_notification", "", null, state.remaining, true);
    }
  } else {
    // Update work notification during work time
    if (state.isWorkMode && state.isRunning) {
      notifyAllTabs("update_work_notification", "", null, state.remaining, true);
    } else if (!state.isWorkMode && state.isRunning) {
      // Update break overlay and widget with remaining time
      notifyAllTabs("locked_overlay", `☕ Break Time! Rest for ${state.remaining} seconds`, null, state.remaining, true);
      notifyAllTabs("update_break_notification", "", null, state.remaining, true);
    }
  }
  updateState({});
});
