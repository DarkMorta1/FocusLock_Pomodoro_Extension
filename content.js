// Only initialize if message is received
window.addEventListener("message", (e) => {
  const data = e.data.focuslock;
  if (!data) return;
  
  console.log("Content script received message:", data.action, data);
  
  if (data.action === "locked_overlay") {
    console.log("Showing locked overlay with message:", data.message);
    showLockedOverlay(data.message, data.sound);
    showBreakNotification(data.remaining || 0);
    hideWorkNotification();
  } else if (data.action === "hide_overlay") {
    console.log("Hiding overlay");
    hideOverlay();
    hideBreakNotification();
  } else if (data.action === "show_work_notification") {
    showWorkNotification(data.remaining, data.isRunning);
    hideOverlay();
    hideBreakNotification();
  } else if (data.action === "update_work_notification") {
    updateWorkNotification(data.remaining);
  } else if (data.action === "hide_work_notification") {
    hideWorkNotification();
  } else if (data.action === "update_break_notification") {
    updateBreakNotification(data.remaining);
  } else if (data.action === "hide_break_notification") {
    hideBreakNotification();
  }
}, false);

// Ensure overlay is hidden on page load and check if timer is running
function initializeOnLoad() {
  // Check if timer is running by requesting state from background
  chrome.runtime.sendMessage({ type: "GET_STATE" }, (response) => {
    if (response && response.isRunning) {
      if (response.isWorkMode) {
        hideOverlay();
        showWorkNotification(response.remaining, true);
      } else {
        // Show break overlay if in break mode
        showLockedOverlay(`☕ Break Time! Rest for ${response.remaining} seconds`, null);
        showBreakNotification(response.remaining);
        hideWorkNotification();
      }
    } else {
      hideOverlay();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeOnLoad);
} else {
  initializeOnLoad();
}

function playSound(filename) {
  if (!filename) return;
  const audio = new Audio(chrome.runtime.getURL(`sounds/${filename}`));
  audio.play().catch(() => {}); // Ignore audio errors
}

function showLockedOverlay(message, sound = null) {
  console.log("showLockedOverlay called with message:", message);
  
  // Wait for body if needed
  if (!document.body) {
    setTimeout(() => showLockedOverlay(message, sound), 100);
    return;
  }
  
  let overlay = document.getElementById("focus-lock-overlay");
  
  // If overlay doesn't exist, create it
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "focus-lock-overlay";
    
    // Set ALL styles inline to ensure visibility - use setProperty for !important
    overlay.style.setProperty("position", "fixed", "important");
    overlay.style.setProperty("top", "0", "important");
    overlay.style.setProperty("left", "0", "important");
    overlay.style.setProperty("width", "100vw", "important");
    overlay.style.setProperty("height", "100vh", "important");
    overlay.style.setProperty("background", "linear-gradient(135deg, rgba(0, 0, 0, 0.95) 0%, rgba(20, 20, 40, 0.95) 100%)", "important");
    overlay.style.setProperty("backdrop-filter", "blur(10px)", "important");
    overlay.style.setProperty("display", "flex", "important");
    overlay.style.setProperty("justify-content", "center", "important");
    overlay.style.setProperty("align-items", "center", "important");
    overlay.style.setProperty("z-index", "2147483647", "important");
    overlay.style.setProperty("user-select", "none", "important");
    overlay.style.setProperty("pointer-events", "all", "important");
    overlay.style.setProperty("margin", "0", "important");
    overlay.style.setProperty("padding", "0", "important");
    overlay.style.setProperty("opacity", "1", "important");
    overlay.style.setProperty("visibility", "visible", "important");
    overlay.style.setProperty("box-sizing", "border-box", "important");
    
    // Prevent all interactions
    const preventInteraction = (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return false;
    };
    
    overlay.addEventListener("click", preventInteraction, true);
    overlay.addEventListener("mousedown", preventInteraction, true);
    overlay.addEventListener("mouseup", preventInteraction, true);
    overlay.addEventListener("contextmenu", preventInteraction, true);
    overlay.addEventListener("keydown", (e) => {
      preventInteraction(e);
    }, true);
    overlay.addEventListener("wheel", preventInteraction, true);
    overlay.addEventListener("touchstart", preventInteraction, true);
    overlay.addEventListener("touchmove", preventInteraction, true);
    overlay.addEventListener("touchend", preventInteraction, true);
    
    // Append to body
    document.body.appendChild(overlay);
    console.log("Overlay created and appended to body");
  }
  
  // Update content (only update text to prevent blinking)
  const overlayBox = overlay.querySelector(".overlay-box");
  if (overlayBox) {
    const h2 = overlayBox.querySelector("h2");
    if (h2) {
      h2.textContent = message;
    }
  } else {
    // Create overlay content if it doesn't exist
    overlay.innerHTML = `
      <div class="overlay-box" style="
        background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%);
        color: #2c3e50;
        padding: 50px 60px;
        border-radius: 20px;
        text-align: center;
        min-width: 400px;
        max-width: 500px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5), 0 0 40px rgba(255, 255, 255, 0.1);
        border: 2px solid rgba(255, 255, 255, 0.2);
      ">
        <div style="font-size: 4rem; margin-bottom: 20px;">☕</div>
        <h2 style="font-size: 2rem; margin: 0 0 15px 0; color: #2c3e50; font-weight: 700;">${message}</h2>
        <p style="font-size: 1rem; color: #7f8c8d; margin: 0;">Please take a break. This will close automatically.</p>
      </div>
    `;
  }
  
  // Ensure overlay is visible
  overlay.style.setProperty("display", "flex", "important");
  overlay.style.setProperty("visibility", "visible", "important");
  overlay.style.setProperty("opacity", "1", "important");
  
  // Prevent scrolling
  document.body.style.overflow = "hidden";
  if (document.documentElement) {
    document.documentElement.style.overflow = "hidden";
  }
  
  if (sound) playSound(sound);
}

function hideOverlay() {
  const overlay = document.getElementById("focus-lock-overlay");
  if (overlay) {
    overlay.remove(); // Completely remove from DOM
    // Restore scrolling
    if (document.body) {
      document.body.style.overflow = "";
    }
    if (document.documentElement) {
      document.documentElement.style.overflow = "";
    }
  }
}

// Work notification widget (small popup in top right)
function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  
  if (h > 0) {
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  } else {
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }
}

function showWorkNotification(remaining, isRunning) {
  // Wait for body to be ready
  if (!document.body) {
    setTimeout(() => showWorkNotification(remaining, isRunning), 100);
    return;
  }
  
  let widget = document.getElementById("focus-work-widget");
  if (!widget) {
    widget = document.createElement("div");
    widget.id = "focus-work-widget";
    widget.className = "focus-work-widget";
    document.body.appendChild(widget);
  }
  
  widget.innerHTML = `
    <div class="work-widget-content">
      <div class="work-widget-icon">🧠</div>
      <div class="work-widget-info">
        <div class="work-widget-label">Work Time</div>
        <div class="work-widget-timer">${formatTime(remaining)}</div>
      </div>
    </div>
  `;
  
  // Force display with inline styles (inline styles have higher specificity)
  widget.style.position = "fixed";
  widget.style.top = "20px";
  widget.style.right = "20px";
  widget.style.zIndex = "2147483647";
  widget.style.display = "block";
  widget.style.visibility = "visible";
  widget.style.opacity = "1";
  widget.style.pointerEvents = "none";
  widget.style.margin = "0";
  widget.style.padding = "0";
}

function updateWorkNotification(remaining) {
  const widget = document.getElementById("focus-work-widget");
  if (widget) {
    const timerEl = widget.querySelector(".work-widget-timer");
    if (timerEl) {
      timerEl.textContent = formatTime(remaining);
    }
  }
}

function hideWorkNotification() {
  const widget = document.getElementById("focus-work-widget");
  if (widget) {
    widget.style.display = "none";
    widget.style.visibility = "hidden";
  }
}

// Break notification widget (small popup in top right during break time)
function showBreakNotification(remaining) {
  // Wait for body to be ready
  if (!document.body) {
    setTimeout(() => showBreakNotification(remaining), 100);
    return;
  }
  
  let widget = document.getElementById("focus-break-widget");
  if (!widget) {
    widget = document.createElement("div");
    widget.id = "focus-break-widget";
    widget.className = "focus-break-widget";
    document.body.appendChild(widget);
  }
  
  widget.innerHTML = `
    <div class="break-widget-content">
      <div class="break-widget-icon">☕</div>
      <div class="break-widget-info">
        <div class="break-widget-label">Break Time</div>
        <div class="break-widget-timer">${formatTime(remaining)}</div>
      </div>
    </div>
  `;
  
  // Force display with inline styles - z-index higher than overlay so it's visible
  widget.style.position = "fixed";
  widget.style.top = "20px";
  widget.style.right = "20px";
  widget.style.zIndex = "2147483648";
  widget.style.display = "block";
  widget.style.visibility = "visible";
  widget.style.opacity = "1";
  widget.style.pointerEvents = "none";
  widget.style.margin = "0";
  widget.style.padding = "0";
}

function updateBreakNotification(remaining) {
  const widget = document.getElementById("focus-break-widget");
  if (widget) {
    const timerEl = widget.querySelector(".break-widget-timer");
    if (timerEl) {
      timerEl.textContent = formatTime(remaining);
    }
  }
}

function hideBreakNotification() {
  const widget = document.getElementById("focus-break-widget");
  if (widget) {
    widget.style.display = "none";
    widget.style.visibility = "hidden";
  }
}
