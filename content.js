// ========== DEBUG CONFIGURATION ==========
// Set to false to disable verbose logging (improves performance)
const DEBUG = false;
function debugLog(...args) { if (DEBUG) console.log(...args); }

console.log("Content script loaded");
debugLog("Current URL:", window.location.href);

// ========== 404 PAGE HANDLING ==========
function checkAndHandle404(providedIsIterating = null, providedIndex = null) {
  const is404Url = window.location.href.toLowerCase().includes('community.pmi.org/404');
  
  // Also check for the specific 404 element provided by the user
  const subhead = document.querySelector('h2.subhead1');
  const has404Text = subhead && subhead.textContent.includes('The page you are looking for cannot be found.');
  
  if (is404Url || has404Text) {
    console.log("🚩 404 Page detected!");

    const performBack = (isIterating, index) => {
      if (isIterating) {
        const nextIndex = (index || 0) + 1;
        console.log(`⏭️ 404 detected during iteration! Incrementing index to ${nextIndex} and going back...`);
        chrome.storage.local.set({ currentProfileIndex: nextIndex }, () => {
          console.log("Counter incremented. Navigating back.");
          window.history.back();
        });
      } else {
        console.log("Going back to previous page...");
        window.history.back();
      }
    };

    if (providedIsIterating !== null) {
      performBack(providedIsIterating, providedIndex);
    } else {
      // Fetch from storage if state isn't passed in (e.g. at top level)
      chrome.storage.local.get(["isIteratingProfiles", "currentProfileIndex"], (result) => {
        performBack(result.isIteratingProfiles, result.currentProfileIndex);
      });
    }
    return true;
  }
  return false;
}

// Run 404 check immediately and on DOM content loaded
if (checkAndHandle404()) {
  // Stop further execution if we're navigating back
  throw new Error("404 detected, stopping script execution.");
}

document.addEventListener('DOMContentLoaded', () => {
  checkAndHandle404();
});

let automationRunning = false;
let automationPaused = false;
let currentStep = 0;
let authUserid = null;
let isIteratingProfiles = false;

// Load from storage immediately
chrome.storage.local.get(["authUserid"], (result) => {
  if (result.authUserid) {
    authUserid = result.authUserid;
    console.log("📂 Loaded authUserid from storage:", authUserid);
  }
});



// ========== AUTO-EXTRACT AUTH USER ID ON PAGE LOAD ==========
// Try to extract authUserid from notification link immediately
function extractAndStoreAuthUserId() {
  const notificationLink = document.querySelector("a[data-linktitle='New Connection Request']");
  if (notificationLink) {
    const href = notificationLink.href;
    console.log("🔍 Found notification link, href:", href);

    // Extract user ID from URL like https://community.pmi.org/profile/josebaratopmp/tab=connections
    const match = href.match(/\/profile\/([^\/]+)/);
    if (match && match[1]) {
      authUserid = match[1];
      console.log("✅ Extracted auth user ID from notification:", authUserid);

      // Store in Chrome storage immediately
      chrome.storage.local.set({ authUserid: authUserid }, () => {
        console.log("💾 Stored authUserid in chrome.storage.local");
      });

      return true;
    }
  }
  return false;
}

// ========== MANUAL AUTH ID PROMPT ==========
function showAuthIdPrompt() {
  return new Promise((resolve) => {
    // Create overlay
    const overlay = document.createElement('div');
    overlay.id = 'pmi-auth-id-prompt-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 10000;
    `;

    // Create modal
    const modal = document.createElement('div');
    modal.style.cssText = `
      background: white;
      padding: 25px;
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
      width: 450px;
      font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      text-align: left;
    `;

    modal.innerHTML = `
      <h2 style="margin-top: 0; color: #1a1a1a; font-size: 20px;">Authentication Required</h2>
      <p style="color: #444; font-size: 14px; line-height: 1.5;">Could not automatically find your PMI User ID. This ID is necessary to track your requests correctly in the database.</p>
      <p style="color: #444; font-size: 14px; font-weight: 500; margin-top: 15px;">Please enter your Profile ID:</p>
      <p style="color: #666; font-size: 12px; margin-top: -10px;">(This is the username in your profile URL, e.g., <b>community.pmi.org/profile/<u>josebaratopmp</u></b>)</p>
      <input type="text" id="pmi-auth-id-input" placeholder="e.g. josebaratopmp" style="width: 100%; padding: 12px; margin: 15px 0; border: 2px solid #ddd; border-radius: 6px; box-sizing: border-box; font-size: 16px;">
      <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 10px;">
        <button id="pmi-auth-id-cancel" style="padding: 10px 20px; background: #f5f5f5; color: #333; border: 1px solid #ddd; border-radius: 6px; cursor: pointer; font-weight: 500;">Cancel</button>
        <button id="pmi-auth-id-submit" style="padding: 10px 20px; background: #CC0000; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: 600;">Save & Continue</button>
      </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // Focus input
    const input = document.getElementById('pmi-auth-id-input');
    setTimeout(() => input.focus(), 100);

    // Handle buttons
    document.getElementById('pmi-auth-id-cancel').onclick = () => {
      document.body.removeChild(overlay);
      resolve(null);
    };

    document.getElementById('pmi-auth-id-submit').onclick = () => {
      const value = input.value.trim();
      if (value) {
        authUserid = value;
        chrome.storage.local.set({ authUserid: value }, () => {
          console.log("💾 Manually stored authUserid:", value);
          document.body.removeChild(overlay);
          resolve(value);
        });
      } else {
        input.style.borderColor = 'red';
      }
    };

    // Handle Enter key
    input.onkeydown = (e) => {
      if (e.key === 'Enter') document.getElementById('pmi-auth-id-submit').click();
    };
  });
}


// ========== ENSURE AUTH USER ID IS AVAILABLE ==========
async function ensureAuthUserId() {
  debugLog("Ensuring auth user ID is available...");

  // 1. Check current memory
  if (authUserid) return authUserid;

  // 2. Try storage
  const result = await new Promise(r => chrome.storage.local.get(["authUserid"], r));
  if (result.authUserid) {
    authUserid = result.authUserid;
    console.log("✅ Using authUserid from storage:", authUserid);
    return authUserid;
  }

  // 3. Try extraction from page
  console.log("⚠️ authUserid not in storage, extracting from notification...");
  if (extractAndStoreAuthUserId()) {
    return authUserid;
  }

  // 4. Show manual prompt
  console.log("🚩 authUserid still missing - showing manual prompt");
  authUserid = await showAuthIdPrompt();
  return authUserid;
}


// Try to extract on page load
document.addEventListener('DOMContentLoaded', () => {
  if (!authUserid) {
    console.log("📋 DOMContentLoaded: Attempting to extract auth user ID...");
    extractAndStoreAuthUserId();
  }
});

// Also try immediately if DOM is already loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (!authUserid) {
      console.log("📋 DOM was loading: Extracting auth user ID...");
      extractAndStoreAuthUserId();
    }
  });
} else {
  // DOM is already loaded
  console.log("📋 DOM already loaded: Extracting auth user ID...");
  extractAndStoreAuthUserId();
}

// ========== COMBO PROGRESS TRACKING (DATE-INDEPENDENT) ==========

// Get today's date in YYYY-MM-DD format (still used for analytics)
function getTodayDate() {
  const now = new Date();
  return now.toISOString().split('T')[0];
}

// Extract industry combination from URL as a sorted string
function getIndustryComboFromURL(url = window.location.href) {
  const urlObj = new URL(url);
  const industries = [];

  // Try simple format: ?industry=Construction|Finance|Other
  const simpleIndustry = urlObj.searchParams.get('industry');
  if (simpleIndustry) {
    industries.push(...simpleIndustry.split('|'));
  } else {
    // Try full format: filters[n][values][0]=Industry
    const params = urlObj.searchParams;
    for (const [key, value] of params.entries()) {
      if (key.includes('filters') && key.includes('[values][0]')) {
        industries.push(decodeURIComponent(value));
      }
    }
  }

  // Sort alphabetically and join with pipe for consistent key
  return industries.sort().join('|') || 'default';
}

// Initialize or update combo tracking (persistent, date-independent)
async function initComboTracking() {
  const combo = getIndustryComboFromURL();
  debugLog(`Initializing tracking for combo: "${combo}"`);

  // Ensure authUserid is set
  let userId = authUserid;
  if (!userId) {
    debugLog("Getting authUserid from storage for combo tracking...");
    userId = await new Promise((resolve) => {
      chrome.storage.local.get(["authUserid"], (result) => {
        const id = result.authUserid || "unknown-user";
        resolve(id);
      });
    });
    authUserid = userId; // Update the global as well
  }

  debugLog(`Using userId for combo tracking: ${userId}`);

  // Get from API if available, otherwise fallback to localStorage
  const data = await APIManager.getComboProgress(userId, combo);

  debugLog(`Combo tracking initialized: ${combo}`);
  debugLog(`  Visited pages (all-time): [${data.visited_pages.join(', ')}]`);

  return data;
}


// Mark a page as visited for current combo (persistent)
async function markPageAsVisited(pageNumber) {
  const combo = getIndustryComboFromURL();

  // Ensure authUserid is set
  let userId = authUserid;
  if (!userId) {
    debugLog("Getting authUserid from storage for marking page visited...");
    userId = await new Promise((resolve) => {
      chrome.storage.local.get(["authUserid"], (result) => {
        const id = result.authUserid || "unknown-user";
        resolve(id);
      });
    });
    authUserid = userId;
  }

  // Get current visited pages
  const current = await APIManager.getComboProgress(userId, combo);
  let visitedPages = current.visited_pages || [];

  // Add page if not already there
  if (!visitedPages.includes(pageNumber)) {
    visitedPages.push(pageNumber);
    visitedPages.sort((a, b) => a - b);

    // Update in API
    await APIManager.updateComboProgress(userId, combo, visitedPages);
    debugLog(`✓ Marked page ${pageNumber} as visited for combo: ${combo}`);
  } else {
    debugLog(`ℹ️ Page ${pageNumber} already marked as visited for combo: ${combo}`);
  }
}
function incrementComboRequests() {
  chrome.storage.local.get(['comboProgress'], (result) => {
    const comboProgress = result.comboProgress || {};
    const combo = getIndustryComboFromURL();
    if (!comboProgress[combo]) {
      comboProgress[combo] = {
        visitedPages: [],
        lastVisited: new Date().toISOString(),
        totalRequests: 0
      };
    }
    comboProgress[combo].totalRequests++;
    comboProgress[combo].lastVisited = new Date().toISOString();
    chrome.storage.local.set({ comboProgress }, () => {
      debugLog(`📊 Total requests for ${combo}: ${comboProgress[combo].totalRequests}`);
    });
  });
}


// Get the current page number from URL
function getCurrentPageNumber() {
  const urlParams = new URLSearchParams(window.location.search);
  const currentPageParam = urlParams.get('current');
  if (currentPageParam) {
    const pageMatch = currentPageParam.match(/n_(\d+)_n/);
    if (pageMatch) {
      return parseInt(pageMatch[1]);
    }
  }
  return 1; // Default to page 1 if not found
}
// Get next unvisited page for current combo (for smart resume)
async function getNextUnvisitedPage() {
  const combo = getIndustryComboFromURL();
  const currentPage = getCurrentPageNumber();

  debugLog(`🔍 Checking for next unvisited page - combo: "${combo}", current page: ${currentPage}`);

  try {
    // Get visited pages from API
    const data = await APIManager.getComboProgress(authUserid, combo);
    const visitedPages = data.visited_pages || [];

    debugLog(`📋 Visited pages for this combo (from API): [${visitedPages.join(', ')}]`);

    // If current page not visited, use it
    if (!visitedPages.includes(currentPage)) {
      debugLog(`✓ Current page ${currentPage} not visited - will use it`);
      return currentPage;
    }

    // Find first gap in visited pages (e.g., visited [1,2,5] → resume at 3)
    for (let page = 1; page <= Math.max(...visitedPages, currentPage) + 1; page++) {
      if (!visitedPages.includes(page)) {
        debugLog(`🎯 Found gap - will resume at page ${page}`);
        return page;
      }
    }

    // If no gaps, use next page after last visited
    const nextPage = visitedPages.length > 0 ? Math.max(...visitedPages) + 1 : currentPage;
    debugLog(`➡️ No gaps found - will resume at page ${nextPage}`);
    return nextPage;
  } catch (error) {
    debugLog(`⚠️ Error getting combo progress: ${error.message} - using current page`);
    return currentPage;
  }
}

// ========== END COMBO TRACKING ==========

// ========== ANALYTICS TRACKING ==========

// Initialize analytics for today
async function initDailyAnalytics() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['dailyAnalytics'], (result) => {
      const dailyAnalytics = result.dailyAnalytics || {};
      const today = getTodayDate();

      if (!dailyAnalytics[today]) {
        dailyAnalytics[today] = {
          profilesVisited: 0,
          requestsSent: 0,
          alreadyRequested: 0,
          emptyProfiles: 0,
          sentTo: [],
          startTime: new Date().toISOString(),
          lastUpdated: new Date().toISOString()
        };
      }

      // Cleanup old data (keep last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      Object.keys(dailyAnalytics).forEach(date => {
        const entryDate = new Date(date);
        if (entryDate < thirtyDaysAgo) {
          delete dailyAnalytics[date];
        }
      });

      chrome.storage.local.set({ dailyAnalytics }, () => {
        debugLog(`Analytics initialized for ${today}`);
        resolve(dailyAnalytics[today]);
      });
    });
  });
}

// Track a profile visit
function trackProfileVisit(outcome) {
  chrome.storage.local.get(['dailyAnalytics'], (result) => {
    const dailyAnalytics = result.dailyAnalytics || {};
    const today = getTodayDate();

    if (!dailyAnalytics[today]) {
      dailyAnalytics[today] = {
        profilesVisited: 0,
        requestsSent: 0,
        alreadyRequested: 0,
        connected: 0,
        emptyProfiles: 0,
        sentTo: [],
        startTime: new Date().toISOString(),
        lastUpdated: new Date().toISOString()
      };
    }

    dailyAnalytics[today].profilesVisited++;

    if (outcome === 'sent') {
      dailyAnalytics[today].requestsSent++;
    } else if (outcome === 'already-requested') {
      dailyAnalytics[today].alreadyRequested++;
    } else if (outcome === 'connected') {
      dailyAnalytics[today].connected++;
    } else if (outcome === 'empty') {
      dailyAnalytics[today].emptyProfiles++;
    }

    dailyAnalytics[today].lastUpdated = new Date().toISOString();

    chrome.storage.local.set({ dailyAnalytics });
  });
}


// Track a sent request with person details
async function trackRequestSent(name, profileUrl, company, location, certifications, openTo) {
  debugLog("🔍 trackRequestSent called:", { name, company, location });

  // Ensure we have authUserid - if not set, get from storage
  let userId = authUserid;
  if (!userId) {
    debugLog("⚠️ authUserid not set, retrieving from storage...");
    userId = await new Promise((resolve) => {
      chrome.storage.local.get(["authUserid"], (result) => {
        const id = result.authUserid || "unknown-user";
        debugLog("Retrieved from storage:", id);
        resolve(id);
      });
    });
  }

  debugLog("   Using userId for API call:", userId);
  debugLog("   profileUrl:", profileUrl);

  if (!profileUrl) {
    debugLog("❌ ERROR: profileUrl is missing!");
    return;
  }

  // Log to API (PostgreSQL)
  await APIManager.logRequest(userId, {
    profile_name: name,
    profile_url: profileUrl,
    company: company || "",
    location: location || "",
    certifications: certifications || "",
    open_to: openTo || "",
    sent_earlier: false  // Fresh request sent TODAY
  });

  // Also keep in localStorage for daily analytics (UI updates)
  chrome.storage.local.get(['dailyAnalytics'], (result) => {
    const dailyAnalytics = result.dailyAnalytics || {};
    const today = getTodayDate();

    if (!dailyAnalytics[today]) {
      dailyAnalytics[today] = {
        profilesVisited: 0,
        requestsSent: 0,
        alreadyRequested: 0,
        emptyProfiles: 0,
        sentTo: [],
        startTime: new Date().toISOString(),
        lastUpdated: new Date().toISOString()
      };
    }

    dailyAnalytics[today].sentTo.push({
      name: name,
      profileUrl: profileUrl,
      company: company || "",
      location: location || "",
      certifications: certifications || "",
      openTo: openTo || "",
      timestamp: new Date().toISOString()
    });

    dailyAnalytics[today].profilesVisited++;
    dailyAnalytics[today].requestsSent++;
    dailyAnalytics[today].lastUpdated = new Date().toISOString();

    chrome.storage.local.set({ dailyAnalytics }, () => {
      if (chrome.runtime.lastError) {
        console.error("❌ Storage error:", chrome.runtime.lastError);
      } else {
        debugLog(`✅ Saved! sentTo count: ${dailyAnalytics[today].sentTo.length}`);
      }
      debugLog(`📊 Tracked request sent to ${name}`);
    });
  });
}

// Export all analytics data to CSV
function exportAnalyticsToCSV() {
  chrome.storage.local.get(['dailyAnalytics'], (result) => {
    const dailyAnalytics = result.dailyAnalytics || {};

    // Create CSV content with all fields
    let csv = 'Date,Name,Company/Industry,Location,Certifications,Open To,Profile URL,Timestamp\n';

    // Sort dates
    const dates = Object.keys(dailyAnalytics).sort();

    dates.forEach(date => {
      const dayData = dailyAnalytics[date];
      if (dayData.sentTo && dayData.sentTo.length > 0) {
        dayData.sentTo.forEach(person => {
          const name = person.name || 'Unknown';
          const company = person.company || '';
          const location = person.location || '';
          const certifications = person.certifications || '';
          const openTo = person.openTo || '';
          const url = person.profileUrl || '';
          const timestamp = person.timestamp || '';
          csv += `${date},"${name}","${company}","${location}","${certifications}","${openTo}","${url}","${timestamp}"\n`;
        });
      }
    });

    // Create download link
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `PMI_Connections_${getTodayDate()}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    debugLog('✅ Analytics exported to CSV');
  });
}

// ========== END ANALYTICS ==========


// Utility: Wait for an element to appear in DOM
async function waitForElement(selector, timeout = 5000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeout) {
    const element = document.querySelector(selector);
    if (element) {
      return element;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("Element not found: " + selector);
}

// Utility: Wait for page navigation
async function waitForNavigation(timeout = 3000) {
  await new Promise(resolve => setTimeout(resolve, timeout));
}

// Utility: Click element and wait
async function clickAndWait(selector, waitTime = 1000) {
  debugLog("Clicking element:", selector);
  const element = document.querySelector(selector);
  if (!element) {
    throw new Error("Element not found for click: " + selector);
  }
  element.click();
  debugLog("Clicked:", selector);
  await new Promise(resolve => setTimeout(resolve, waitTime));
}

// Utility: Get random delay between 1-4 seconds
function getRandomDelay() {
  return Math.floor(Math.random() * 3000) + 1000; // 1000-4000ms
}

// Helper: Extract profile data from the profile page
function extractProfileDataFromPage() {
  const data = {
    profile_name: "",
    company: "",
    location: "",
    certifications: "",
    open_to: ""
  };

  try {
    // Extract profile name
    const nameElement = document.querySelector('[data-testid="name"]');
    if (nameElement) {
      data.profile_name = nameElement.textContent.trim();
    }

    // Extract company/industry
    const companyElement = document.querySelector('[data-testid="companyAndIndustry"]');
    if (companyElement) {
      data.company = companyElement.textContent.trim();
    }

    // Extract location
    const locationElement = document.querySelector('[data-testid="location"]');
    if (locationElement) {
      data.location = locationElement.textContent.trim();
    }

    // Extract certifications (join multiple spans)
    const certElement = document.querySelector('[data-testid="certifications"]');
    if (certElement) {
      const certs = Array.from(certElement.querySelectorAll('span')).map(s => s.textContent.trim());
      data.certifications = certs.join(', ');
    }

    // Extract "Open to" info
    const openToElement = document.querySelector('[data-testid="open-to"]');
    if (openToElement) {
      const spans = Array.from(openToElement.querySelectorAll('span'));
      if (spans.length > 0) {
        data.open_to = spans.map(s => s.textContent.trim()).join(', ');
      }
    }

    debugLog("Extracted profile data:", data);
  } catch (error) {
    console.error("Error extracting profile data:", error.message);
  }

  return data;
}

// Continue automation after page load
async function continueAutomation(targetCount, delayMs) {
  debugLog("Continuing automation after page load...");
  debugLog("Current URL:", window.location.href);

  // Ensure auth user ID is available
  const userId = await ensureAuthUserId();

  if (!userId) {
    console.error("❌ Automation aborted: authUserid is required.");
    return;
  }

  debugLog("Auth user ID confirmed:", userId);

  // Check which page we're on and continue accordingly
  if (window.location.href.includes("community.pmi.org/profile")) {
    debugLog("On community profile page");

    // Extract current profile user ID from URL
    const match = window.location.href.match(/\/profile\/([^\/]+)/);
    const currentProfileId = match ? match[1] : null;
    debugLog("Current profile ID:", currentProfileId);
    debugLog("Auth user ID:", userId);

    // Only proceed with connections tab steps if this is the auth user's profile
    if (currentProfileId === userId) {
      debugLog("✓ This is the auth user's profile - proceeding with steps");
      handleProfileAutomation(targetCount, delayMs);
    } else {
      debugLog("✗ This is NOT the auth user's profile - skipping connection steps");
    }
  } else if (window.location.href.includes("community.pmi.org/peopleSearch")) {
    debugLog("On peopleSearch page - proceeding to select industries");
    handlePeopleSearchAutomation(targetCount, delayMs);
  }
}


// Handle automation on profile page
async function handleProfileAutomation(targetCount, delayMs) {
  try {
    // Step 4: Wait for Connections tab and click it
    debugLog("Step 4: Waiting for Connections tab and clicking it...");
    debugLog("Looking for element: .tabs__label-container");
    const connectionsTabs = document.querySelectorAll(".tabs__label-container");
    debugLog("Found " + connectionsTabs.length + " tabs");
    connectionsTabs.forEach((tab, index) => {
      debugLog("Tab " + index + " text:", tab.textContent);
    });

    await waitForElement(".tabs__label-container", 5000);
    await clickAndWait(".tabs__label-container", 2000);
    debugLog("Clicked on Connections tab");

    // Step 5: Wait for content to load
    debugLog("Step 5: Waiting for tab content to load...");
    await waitForNavigation(2000);

    // Step 6: Click on "Find new connections" button
    debugLog("Step 6: Clicking on Find new connections button...");
    debugLog("Looking for element: .sort-filter__link.btn-sm.btn--link.btn.btn-outline-secondary");
    const findBtn = await waitForElement(".sort-filter__link.btn-sm.btn--link.btn.btn-outline-secondary", 5000);
    debugLog("Find new connections button found:", findBtn);
    debugLog("Button text:", findBtn.textContent);
    await clickAndWait(".sort-filter__link.btn-sm.btn--link.btn.btn-outline-secondary", 3000);

    // Step 7: Wait for peopleSearch page to load
    debugLog("Step 7: Waiting for peopleSearch page to load...");
    await waitForNavigation(3000);
    debugLog("Current URL after peopleSearch:", window.location.href);

    debugLog("✓ Successfully reached peopleSearch page!");

  } catch (error) {
    console.error("Automation error:", error);
    console.error("Error stack:", error.stack);
    debugLog("Current URL at error:", window.location.href);
    chrome.runtime.sendMessage({
      type: "AUTOMATION_ERROR",
      error: error.message
    });
  }
}

// Handle automation on peopleSearch page
async function handlePeopleSearchAutomation(targetCount, delayMs) {
  try {
    console.log("=== PEOPLE SEARCH AUTOMATION STARTED ===");

    // Initialize daily tracking
    await initComboTracking();
    await initDailyAnalytics();

    // Smart Resume: Check if we should skip to a different page
    const nextPage = await getNextUnvisitedPage();
    const currentPage = getCurrentPageNumber();

    if (nextPage !== currentPage) {
      console.log(`⏭️ SMART RESUME: Jumping from page ${currentPage} to page ${nextPage}`);

      // Set flag to resume automation after navigation
      chrome.storage.local.set({
        pendingSmartResume: true,
        shouldStartAutomation: true,
        automationRunning: true,
        isIteratingProfiles: false  // Reset before nav
      }, () => {
        // Navigate to the next unvisited page
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set('current', `n_${nextPage}_n`);
        window.location.href = currentUrl.toString();
        // Page will reload - automation will restart via message listener
      });

      return;  // Exit here - don't continue execution
    } else {
      debugLog(`✓ Current page ${currentPage} is next unvisited - continuing...`);
    }

    // Check if industries are already selected (URL has filters parameter)
    const hasFilters = window.location.href.includes('filters');

    if (!hasFilters) {
      // Step 8: Click on industry checkboxes
      debugLog("Step 8: Selecting industries...");
      await selectIndustries(["Mining/Oil/Gas", "Construction/Architecture/Engineering"], delayMs);

      debugLog("✓ Successfully selected industries!");
      debugLog("Waiting before starting profile iteration...");
      await new Promise(resolve => setTimeout(resolve, 2000));
    } else {
      debugLog("Industries already selected (filters in URL) - skipping selection");
    }

    // Step 9: Iterate through profiles on the page
    debugLog("Step 9: Starting to iterate through profiles...");
    await iterateProfiles(delayMs);

    debugLog("✓ Finished iterating through profiles!");

  } catch (error) {
    console.error("Automation error:", error);
    console.error("Error stack:", error.stack);
    debugLog("Current URL at error:", window.location.href);
    chrome.runtime.sendMessage({
      type: "AUTOMATION_ERROR",
      error: error.message
    }).catch(err => {
      debugLog("Could not send error to popup");
    });
  }
}

// Function to select industries by checkbox
async function selectIndustries(industryList, delayMs) {
  debugLog("Selecting industries:", industryList);

  // Get all industry items
  const facetItems = document.querySelectorAll(".custom-facet__item");
  debugLog("Found " + facetItems.length + " industry items");

  for (const industry of industryList) {
    debugLog("Looking for industry:", industry);

    let found = false;
    for (const item of facetItems) {
      const labelText = item.querySelector(".custom-facet__checkbox-label-text");
      if (labelText && labelText.textContent.includes(industry)) {
        debugLog("Found industry item:", labelText.textContent);

        // Get the checkbox input
        const checkbox = item.querySelector("input[type='checkbox']");
        if (checkbox) {
          debugLog("Checking checkbox for:", industry);
          checkbox.click();

          // Trigger change event for reactivity
          checkbox.dispatchEvent(new Event("change", { bubbles: true }));

          await new Promise(resolve => setTimeout(resolve, delayMs));
          found = true;
          break;
        }
      }
    }

    if (!found) {
      console.warn("Industry not found:", industry);
    }
  }

  debugLog("✓ Finished selecting industries");
}

// Function to start profile iteration
async function iterateProfiles(delayMs) {
  debugLog("=== STARTING PROFILE ITERATION ===");

  // Set flag to indicate we're iterating profiles and reset index
  isIteratingProfiles = true;

  chrome.storage.local.set({
    isIteratingProfiles: true,
    currentProfileIndex: 0
  }, () => {
    debugLog("Initialized iteration state");
    processNextProfile(delayMs);
  });
}

// Process the next profile based on storage index
async function processNextProfile(delayMs) {
  chrome.storage.local.get(["currentProfileIndex", "targetCount", "automationPaused"], async (result) => {
    const currentIndex = result.currentProfileIndex || 0;
    debugLog("Processing profile index:", currentIndex);

    // Check if paused
    if (result.automationPaused) {
      debugLog("⏸ Automation is paused - stopping profile processing");
      return;
    }

    // Wait for profile links to appear (page might be loading)
    try {
      debugLog("Waiting for profile cards to render...");
      await waitForElement("a.usercard__name", 10000);
    } catch (e) {
      console.warn("No profile cards found after waiting.");
    }

    // Get all profile links again (DOM is fresh)
    const profileLinks = document.querySelectorAll("a.usercard__name");
    debugLog("Total profiles found on page:", profileLinks.length);

    // Check visited profiles using API on first iteration
    if (currentIndex === 0 && profileLinks.length > 0) {
      debugLog("🔍 Checking which profiles have been visited...");
      const profileUrls = Array.from(profileLinks).map(link => link.href).filter(url => url);

      if (profileUrls.length > 0) {
        const checkResult = await APIManager.checkProfiles(authUserid, profileUrls);
        debugLog("📊 Profile check result:", checkResult);

        // Store visited profile URLs for quick lookup
        chrome.storage.local.set({ currentPageVisitedUrls: checkResult.visited });
        debugLog(`✅ Will skip ${checkResult.visited.length} visited profiles, process ${checkResult.unvisited.length} new profiles`);

        // === CASE 1: ALL profiles on this page are visited ===
        if (checkResult.unvisited.length === 0 && profileUrls.length > 0) {
          debugLog(`✅ CASE 1: ALL ${profileUrls.length} profiles already visited - skipping entire page`);

          // Mark this page as visited
          const currentPage = getCurrentPageNumber();
          await markPageAsVisited(currentPage);
          debugLog(`✅ Marked page ${currentPage} as visited`);

          // Try to go to next page automatically
          const paginationArrows = document.querySelectorAll(".pagination__arrow");
          if (paginationArrows.length >= 3) {
            const nextButton = paginationArrows[2];
            if (nextButton && !nextButton.hasAttribute("disabled")) {
              debugLog(`📄 Moving to next page from page ${currentPage}`);
              chrome.storage.local.set({ currentProfileIndex: 0 }, async () => {
                debugLog("Clicking next button...");
                nextButton.click();
                // Wait for new page to load before processing
                await new Promise(resolve => setTimeout(resolve, 3000));
                debugLog("New page loaded, continuing...");
                processNextProfile(result.delayMs || 1000);
              });
              return; // Exit early - don't process individual profiles
            }
          }

          // No next page - automation complete
          console.log("=== AUTOMATION COMPLETE ===");
          isIteratingProfiles = false;
          chrome.storage.local.set({ isIteratingProfiles: false });
          chrome.runtime.sendMessage({
            type: "AUTOMATION_COMPLETE"
          }).catch(err => console.log("Popup closed"));
          return;
        }
      }
    }

    if (currentIndex >= profileLinks.length) {
      debugLog("=== END OF PROFILES ON CURRENT PAGE ===");
      debugLog(`Index ${currentIndex} >= Length ${profileLinks.length}`);

      // Check for pagination - try to go to next page
      const paginationArrows = document.querySelectorAll(".pagination__arrow");

      if (paginationArrows.length >= 3) {
        const nextButton = paginationArrows[2]; // Index 2 is "next page"

        if (nextButton && !nextButton.hasAttribute("disabled")) {
          debugLog("📄 Next page available - clicking next button...");

          // Mark current page as visited before moving
          const currentPage = getCurrentPageNumber();
          await markPageAsVisited(currentPage);
          debugLog(`📊 Completed page ${currentPage} - marked as visited`);

          // Reset profile index for new page and get delayMs
          const delayMs = result.delayMs || 1000;
          chrome.storage.local.set({ currentProfileIndex: 0 }, async () => {
            nextButton.click();
            debugLog("✓ Clicked next page button");

            // Wait for new page content to load (AJAX, not full page reload)
            debugLog("Waiting for new page profiles to load...");
            await new Promise(resolve => setTimeout(resolve, 3000));

            // Check if the new page is already visited (gap skip)
            const newCurrentPage = getCurrentPageNumber();
            const combo = getIndustryComboFromURL();

            // Check if the new page is already visited (gap skip) using API
            try {
              const progressData = await APIManager.getComboProgress(authUserid, combo);
              const visitedPages = progressData.visited_pages || [];

              if (visitedPages.includes(newCurrentPage)) {
                debugLog(`⏭️ Page ${newCurrentPage} already visited (via API) - auto-skipping to next...`);
                // Recursively process (will check next page, skip if needed, etc.)
                processNextProfile(delayMs);
              } else {
                debugLog(`✓ Page ${newCurrentPage} not visited (from API) - resuming automation`);
                processNextProfile(delayMs);
              }
            } catch (error) {
              debugLog(`⚠️ Error checking page on API: ${error.message} - continuing anyway`);
              processNextProfile(delayMs);
            }
          });

          return;
        } else {
          debugLog("🏁 Next button is disabled - we're on the last page");
        }
      } else {
        debugLog("⚠️ Pagination buttons not found");
      }

      // No more pages - stop automation
      console.log("=== AUTOMATION COMPLETE ===");
      isIteratingProfiles = false;
      chrome.storage.local.set({ isIteratingProfiles: false });

      chrome.runtime.sendMessage({
        type: "AUTOMATION_COMPLETE"
      }).catch(err => console.log("Popup closed"));

      return;
    }

    const profileLink = profileLinks[currentIndex];
    const profileName = profileLink.textContent.trim();
    const profileUrl = profileLink.href;

    // === INDIVIDUAL PROFILE CHECK ===
    // By this point, Case 1 (all visited) was already handled upfront
    // Now just check:
    // Case 2: Page visited but this profile not in DB → visit and log
    // Case 3: Page not visited → visit profile normally

    const combo = getIndustryComboFromURL();

    try {
      // Get combo-progress status
      const progressData = await APIManager.getComboProgress(authUserid, combo);
      const visitedPages = progressData.visited_pages || [];
      const pageVisitedInDB = visitedPages.includes(getCurrentPageNumber());

      // Get profile check status
      chrome.storage.local.get(["currentPageVisitedUrls"], async (urlResult) => {
        const visitedUrls = urlResult.currentPageVisitedUrls || [];
        const profileVisitedInDB = visitedUrls.includes(profileUrl);

        debugLog(`Profile check for ${profileName}: Page visited=${pageVisitedInDB}, Profile visited=${profileVisitedInDB}`);

        // CASE 2: Page visited in DB but this profile NOT in check-profiles 
        // (Possible: new profiles added after page was visited)
        if (pageVisitedInDB && !profileVisitedInDB) {
          debugLog(`📝 CASE 2: Page visited but profile missing - visiting to log: ${profileName}`);
          navigateToProfile(profileLink, profileName, result.delayMs || 1000);
          return;
        }

        // CASE 3: Page NOT visited in DB → Visit this profile
        if (!pageVisitedInDB) {
          debugLog(`➕ CASE 3: Page not visited - processing profile: ${profileName}`);
          navigateToProfile(profileLink, profileName, result.delayMs || 1000);
          return;
        }

        // If we get here, page was visited and profile is in DB - skip it
        if (profileVisitedInDB) {
          debugLog(`⏭️ Profile already visited - skipping`);
          chrome.storage.local.get(["currentProfileIndex"], (indexResult) => {
            const nextIndex = (indexResult.currentProfileIndex || 0) + 1;
            chrome.storage.local.set({ currentProfileIndex: nextIndex }, () => {
              setTimeout(() => processNextProfile(result.delayMs || 1000), 500);
            });
          });
          return;
        }
      });
    } catch (error) {
      debugLog(`⚠️ Error in profile check: ${error.message} - proceeding to visit`);
      navigateToProfile(profileLink, profileName, result.delayMs || 1000);
    }
  });
}

// Helper function to navigate to profile
async function navigateToProfile(profileLink, profileName, delayMs) {
  try {
    debugLog(`Navigating to profile: ${profileName}`);

    // Add a small delay before clicking to space out requests
    await new Promise(resolve => setTimeout(resolve, getRandomDelay()));

    // Click the profile link
    profileLink.click();
    debugLog(`✓ Clicked profile link for ${profileName}`);
  } catch (error) {
    console.error("Error navigating to profile:", error.message);
    // Continue with next profile on error
    chrome.storage.local.get(["currentProfileIndex"], (result) => {
      const nextIndex = (result.currentProfileIndex || 0) + 1;
      chrome.storage.local.set({ currentProfileIndex: nextIndex }, () => {
        setTimeout(() => processNextProfile(delayMs), 500);
      });
    });
  }
}

// Handle what happens when we land on a profile page during iteration
async function handleProfileVisit() {
  console.log("=== HANDLING PROFILE VISIT ===");
  debugLog("Current URL:", window.location.href);

  let requestWasSent = false;

  try {
    // Wait for profile page to fully load with random delay
    const loadDelay = getRandomDelay();
    debugLog(`Waiting ${loadDelay}ms for profile page to load...`);
    await new Promise(resolve => setTimeout(resolve, loadDelay));

    // Extract profile data from the page early (works for all cases)
    const profileData = extractProfileDataFromPage();
    const profileUrl = window.location.href;

    debugLog("Profile data extracted:", profileData);

    // Check connection status - four possible states:
    // 1. Already connected - has [data-testid="connected"]
    // 2. Connection already requested - has [data-testid="connection-requested"]
    // 3. Connect button available - has button with text "Connect"
    // 4. Empty - none of the above

    const connectedElement = document.querySelector('[data-testid="connected"]');
    const connectionRequested = document.querySelector('[data-testid="connection-requested"]');

    if (connectedElement) {
      debugLog("✅ Already connected - logging with connection_accepted = true");

      // Log the existing connection to DB with connection_accepted = true
      let userId = authUserid;
      if (!userId) {
        userId = await new Promise((resolve) => {
          chrome.storage.local.get(["authUserid"], (result) => {
            resolve(result.authUserid || "unknown-user");
          });
        });
      }

      // Add profile URL to the data
      const dataToLog = {
        ...profileData,
        profile_url: profileUrl,
        sent_earlier: true  // Connected profiles are from earlier (historical)
      };

      await APIManager.logRequest(userId, dataToLog);

      // Also update connection_accepted via API
      try {
        const updateUrl = `http://localhost:3000/api/update-connection-accepted`;
        await fetch(updateUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            request_sending_user_id: userId,
            profile_url: profileUrl,
            connection_accepted: true
          })
        });
        debugLog("✅ Updated connection_accepted in database");
      } catch (error) {
        debugLog("⚠️ Failed to update connection_accepted:", error.message);
      }

      trackProfileVisit('connected');
    } else if (connectionRequested) {
      debugLog("⚠️ Connection already requested - logging existing connection to DB");

      // Log the existing connection to DB
      let userId = authUserid;
      if (!userId) {
        userId = await new Promise((resolve) => {
          chrome.storage.local.get(["authUserid"], (result) => {
            resolve(result.authUserid || "unknown-user");
          });
        });
      }

      // Add profile URL to the data
      const dataToLog = {
        ...profileData,
        profile_url: profileUrl,
        sent_earlier: true  // Already-requested profiles are from earlier (historical)
      };

      await APIManager.logRequest(userId, dataToLog);
      debugLog("✅ Existing connection logged to DB");
      trackProfileVisit('already-requested');
    } else {
      // Look for Connect button
      const buttons = Array.from(document.querySelectorAll('.action-button.btn.btn-primary'));
      const connectButton = buttons.find(btn => btn.textContent.trim() === 'Connect');

      if (connectButton) {
        debugLog("✓ Connect button found - sending connection request");
        await sendConnectionRequest(connectButton);
        requestWasSent = true;
        // Note: trackRequestSent is called inside sendConnectionRequest after extracting profile data
      } else {
        debugLog("ℹ️ No Connect button found - logging as empty profile");

        // Even empty profiles should be logged to DB
        let userId = authUserid;
        if (!userId) {
          userId = await new Promise((resolve) => {
            chrome.storage.local.get(["authUserid"], (result) => {
              resolve(result.authUserid || "unknown-user");
            });
          });
        }

        const dataToLog = {
          ...profileData,
          profile_url: profileUrl,
          sent_earlier: true  // Empty profiles are treated as historical
        };

        await APIManager.logRequest(userId, dataToLog);
        debugLog("✅ Empty profile logged to DB");
        trackProfileVisit('empty');
      }
    }

  } catch (error) {
    console.error("Error during profile visit:", error.message);
    console.error("Stack:", error.stack);
  }

  // Prepare for next profile BEFORE going back
  chrome.storage.local.get(["currentProfileIndex"], (result) => {
    const currentIndex = result.currentProfileIndex || 0;
    const nextIndex = currentIndex + 1;
    debugLog(`Current index: ${currentIndex}, incrementing to: ${nextIndex}`);

    chrome.storage.local.set({ currentProfileIndex: nextIndex }, async () => {
      debugLog(`✓ Storage updated: currentProfileIndex = ${nextIndex}`);

      // Use shorter delay for skipped profiles, longer for sent requests
      let backDelay;
      if (requestWasSent) {
        backDelay = getRandomDelay(); // 1-4 seconds for sent requests
        debugLog(`Request was sent - waiting ${backDelay}ms before going back...`);
      } else {
        backDelay = 500; // Quick return for skipped profiles
        debugLog(`Profile skipped - waiting ${backDelay}ms before going back...`);
      }

      await new Promise(resolve => setTimeout(resolve, backDelay));

      debugLog("ACTION: Calling history.back()...");
      window.history.back();
    });
  });
}

// Send connection request with personalized message
async function sendConnectionRequest(connectButton) {
  try {
    debugLog("Step 1: Clicking Connect button...");
    connectButton.click();

    // Wait for modal to appear
    debugLog("Step 2: Waiting for modal to appear...");
    const modal = await waitForElement('.modal-content', 5000);
    debugLog("✓ Modal appeared");

    // Wait a bit more for modal content to load
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Extract name from modal headline
    debugLog("Step 3: Extracting name from modal...");
    const headline = document.querySelector('#modalHeadline');
    let recipientName = "Hello";

    if (headline) {
      const headlineText = headline.textContent.trim();
      debugLog("Modal headline:", headlineText);

      // Extract name from headline (format: "Invite HEMANT to connect")
      const nameMatch = headlineText.match(/Invite\s+(.+?)\s+to\s+connect/i);
      if (nameMatch && nameMatch[1]) {
        const extractedName = nameMatch[1].trim();
        // Convert to title case if all caps (HEMANT -> Hemant)
        if (extractedName === extractedName.toUpperCase()) {
          recipientName = extractedName.charAt(0) + extractedName.slice(1).toLowerCase();
        } else {
          recipientName = extractedName;
        }
      }
    }

    debugLog("Recipient name:", recipientName);

    // Extract role/title from profile page
    const titleElement = document.querySelector('[data-testid="title"]');
    const profileRole = titleElement ? titleElement.textContent.trim() : "";
    debugLog("Profile role/title:", profileRole);

    // Get role-matched message template and replace [Name] placeholder
    const messageTemplate = getMessageForRole(profileRole);
    const message = messageTemplate.replace("[Name]", recipientName);

    debugLog("Step 4: Filling message in textarea...");
    const textarea = document.querySelector('[data-testid="plain-text-textarea"]');

    if (!textarea) {
      throw new Error("Textarea not found in modal");
    }

    // Set the value and trigger events for reactivity
    textarea.value = message;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));

    debugLog("✓ Message filled in textarea");

    // Wait a bit before clicking send
    await new Promise(resolve => setTimeout(resolve, 1000));

    debugLog("Step 5: Clicking Send Request button...");
    const sendButton = document.querySelector('.modal-footer .btn.btn-primary');

    if (!sendButton) {
      throw new Error("Send Request button not found");
    }

    sendButton.click();
    debugLog("✓ Send Request button clicked");

    // Wait for modal to close
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Wait additional 100ms then extract profile details from page
    await new Promise(resolve => setTimeout(resolve, 100));

    debugLog("📊 Extracting profile details from page...");

    // Extract data from profile page elements
    const profileUrl = window.location.href;

    // Extract name
    const nameElement = document.querySelector('[data-testid="name"]');
    const name = nameElement ? nameElement.textContent.trim() : "Unknown";

    // Extract company/industry
    const companyElement = document.querySelector('[data-testid="companyAndIndustry"]');
    const company = companyElement ? companyElement.textContent.trim() : "";

    // Extract location
    const locationElement = document.querySelector('[data-testid="location"]');
    const location = locationElement ? locationElement.textContent.trim() : "";

    // Extract certifications  
    const certificationsElement = document.querySelector('[data-testid="certifications"]');
    const certifications = certificationsElement ? certificationsElement.textContent.trim() : "";

    // Extract "open to"
    const openToElement = document.querySelector('[data-testid="open-to"]');
    const openTo = openToElement ? openToElement.textContent.trim() : "";

    debugLog("Extracted profile data:");
    debugLog("  Name:", name);
    debugLog("  Company/Industry:", company);
    debugLog("  Location:", location);
    debugLog("  Certifications:", certifications);
    debugLog("  Open To:", openTo);

    // Track this request with all profile details (API + localStorage)
    await trackRequestSent(name, profileUrl, company, location, certifications, openTo);

    // Increment request count in storage
    chrome.storage.local.get(["requestCount"], (result) => {
      const newCount = (result.requestCount || 0) + 1;
      chrome.storage.local.set({ requestCount: newCount });

      console.log(`✅ Connection request sent! Total requests: ${newCount}`);

      // Update popup
      chrome.runtime.sendMessage({
        type: "UPDATE_COUNT",
        count: newCount
      }).catch(err => console.log("Popup not open"));
    });

  } catch (error) {
    console.error("❌ Error sending connection request:", error.message);
    console.error("Stack:", error.stack);
    // Don't throw - continue with next profile even if this one fails
  }
}

// Main automation flow
async function automationFlow(targetCount, delayMs) {
  try {
    debugLog("Starting automation flow...");
    debugLog("Current URL:", window.location.href);

    // Step 0: Ensure auth user ID is available
    debugLog("Step 0: Ensuring auth user ID is available...");
    const userId = await ensureAuthUserId();

    if (!userId) {
      console.error("❌ Automation aborted: authUserid is required.");
      return;
    }



    // Step 1: Click on profile name (span with id "profileName")
    debugLog("Step 1: Clicking on profile name...");
    debugLog("Looking for element: #profileName");
    const profileNameEl = document.querySelector("#profileName");
    debugLog("Profile name element found:", profileNameEl);
    if (profileNameEl) {
      debugLog("Profile name text:", profileNameEl.textContent);
    }
    await clickAndWait("#profileName", delayMs);

    // Step 2: Wait for dropdown and click on community profile button (a with data-automation attribute)
    debugLog("Step 2: Waiting for dropdown and clicking community profile button...");
    debugLog("Looking for element: a[data-automation='adaptive-header-my-account-Community Profile']");
    const communityBtn = await waitForElement('a[data-automation="adaptive-header-my-account-Community Profile"]', 5000);
    debugLog("Community Profile button found:", communityBtn);
    debugLog("Community Profile button href:", communityBtn.href);
    await clickAndWait('a[data-automation="adaptive-header-my-account-Community Profile"]', 2000);

    // Step 3: Wait for navigation to community.pmi.org/profile
    debugLog("Step 3: Waiting for page navigation to community profile...");
    debugLog("Page will reload - waiting for continuation on new page...");
    // The page will reload, so we don't proceed further here

  } catch (error) {
    console.error("Automation error:", error);
    console.error("Error stack:", error.stack);
    debugLog("Current URL at error:", window.location.href);
    chrome.runtime.sendMessage({
      type: "AUTOMATION_ERROR",
      error: error.message
    });
    return false;
  }
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener(async (msg, sender, sendResponse) => {
  if (msg.type === "START_AUTOMATION") {
    automationRunning = true;
    automationPaused = false;
    chrome.storage.local.set({ automationPaused: false });
    console.log("Automation started with target:", msg.targetCount);

    // Reset isIteratingProfiles if NOT on a peopleSearch page
    // Pattern: community.pmi.org/peopleSearch?size=...&filters[0]...
    if (!window.location.href.includes('peopleSearch')) {
      isIteratingProfiles = false;
      chrome.storage.local.set({ isIteratingProfiles: false });
      console.log("Not on peopleSearch - reset isIteratingProfiles to false");
    }

    // Check if we're on the initial PMI page or community page
    if (window.location.href.includes("community.pmi.org")) {
      debugLog("Already on community.pmi.org - continuing automation");
      await continueAutomation(msg.targetCount, msg.delayMs);
    } else {
      debugLog("On initial page - starting full automation");
      // Start the automation flow
      await automationFlow(msg.targetCount, msg.delayMs);
      // After clicking community profile, page will reload
      // When it reloads, continueAutomation will be called from the onload listener
    }
  } else if (msg.type === "PAUSE_AUTOMATION") {
    automationPaused = true;
    chrome.storage.local.set({ automationPaused: true });
    console.log("Automation paused");
  } else if (msg.type === "RESUME_AUTOMATION") {
    automationPaused = false;
    chrome.storage.local.set({ automationPaused: false });
    console.log("Automation resumed");

    // Resume processing if we're on peopleSearch page
    if (window.location.href.includes("peopleSearch")) {
      chrome.storage.local.get(["targetCount", "delayMs"], (result) => {
        const targetCount = result.targetCount || 500;
        const delayMs = result.delayMs || 1000;
        processNextProfile(delayMs);
      });
    }
  } else if (msg.type === "STOP_AUTOMATION") {
    automationRunning = false;
    automationPaused = false;
    chrome.storage.local.set({ automationPaused: false });
    console.log("Automation stopped");
  } else if (msg.type === "EXPORT_CSV") {
    debugLog("Exporting analytics to CSV...");
    exportAnalyticsToCSV();
  }
});

// Function to handle page load or restoration from cache
function handlePageReady(eventType) {
  debugLog("========================================");
  debugLog(`${eventType} EVENT TRIGGERED`);
  debugLog("Current URL:", window.location.href);
  debugLog("========================================");

  // Check storage for automation state
  chrome.storage.local.get(["automationRunning", "isIteratingProfiles", "delayMs", "currentProfileIndex", "pendingSmartResume", "shouldStartAutomation"], (result) => {

    // Stop and handle if 404 page detected
    if (checkAndHandle404(result.isIteratingProfiles, result.currentProfileIndex)) {
      debugLog("Aborting automation flow due to 404 page.");
      return;
    }

    debugLog("Storage state retrieved:");
    console.log("  - automationRunning:", result.automationRunning);
    debugLog("  - isIteratingProfiles:", result.isIteratingProfiles);
    console.log("  - pendingSmartResume:", result.pendingSmartResume);
    debugLog("  - currentProfileIndex:", result.currentProfileIndex);
    debugLog("  - delayMs:", result.delayMs);

    const delayMs = result.delayMs || 1000;

    // Check if we're returning from smart resume navigation
    // PRIORITY: Check smart resume BEFORE checking automationRunning!
    if (result.pendingSmartResume && window.location.href.includes('peopleSearch')) {
      console.log("🎯 SMART RESUME DETECTED - restarting automation");
      chrome.storage.local.set({ pendingSmartResume: false }, () => {
        chrome.storage.local.get(["targetCount"], (settings) => {
          const targetCount = settings.targetCount || 500;
          handlePeopleSearchAutomation(targetCount, delayMs);
        });
      });
      return;
    }

    if (!result.automationRunning) {
      debugLog("❌ Automation not running - exiting");
      return;
    }

    debugLog("✓ Automation is running");

    if (result.isIteratingProfiles) {
      debugLog("✓ In iteration mode");

      if (window.location.href.includes("/profile/")) {
        debugLog("📍 Detected: Profile page");
        debugLog("   Calling handleProfileVisit()...");
        handleProfileVisit();
      } else if (window.location.href.includes("peopleSearch")) {
        debugLog("📍 Detected: peopleSearch page");
        debugLog("   Scheduling processNextProfile in 2000ms...");
        setTimeout(() => {
          debugLog("⏰ Timeout fired - calling processNextProfile now");
          processNextProfile(delayMs);
        }, 2000);
      } else {
        debugLog("❓ Unknown page during iteration:", window.location.href);
      }
      return;
    }

    debugLog("ℹ️ NOT in iteration mode - checking for setup flow");

    // Normal flow (setup steps)
    if (window.location.href.includes("community.pmi.org/profile") || window.location.href.includes("community.pmi.org/peopleSearch")) {
      debugLog("Continuing setup flow...");

      // Also get the target and delay from storage
      chrome.storage.local.get(["targetCount"], async (settings) => {
        const targetCount = settings.targetCount || 500;

        // Small delay to ensure DOM is fully loaded
        await new Promise(resolve => setTimeout(resolve, 2000));

        await continueAutomation(targetCount, delayMs);
      });
    } else {
      debugLog("❌ Not on a relevant page for automation");
    }
  });
}

// Track URL changes to reset state when leaving peopleSearch (Fix #3)
let lastUrl = window.location.href;
setInterval(() => {
  const currentUrl = window.location.href;
  if (currentUrl !== lastUrl) {
    debugLog(`🔄 URL changed from peopleSearch`);
    lastUrl = currentUrl;

    // If we left peopleSearch page while iterating, reset state
    if (!currentUrl.includes('peopleSearch') && isIteratingProfiles) {
      debugLog("⚠️ Left peopleSearch - resetting iteration state");
      isIteratingProfiles = false;
      chrome.storage.local.set({ isIteratingProfiles: false });
    }
  }
}, 3000);  // Check every 3s (not 1s) to reduce CPU overhead

// Listen for both load and pageshow events
// 'load' fires on initial page load
// 'pageshow' fires when page is restored from bfcache (back/forward navigation)
window.addEventListener('load', () => {
  handlePageReady('LOAD');
});

window.addEventListener('pageshow', (event) => {
  // Only handle if page was restored from cache (persisted = true)
  // Otherwise 'load' already handled it
  if (event.persisted) {
    debugLog("🔄 Page restored from bfcache");
    handlePageReady('PAGESHOW (FROM CACHE)');
  }
});



