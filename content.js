console.log("Content script loaded");
console.log("Current URL:", window.location.href);

let automationRunning = false;
let automationPaused = false;
let currentStep = 0;
let authUserid = null;
let isIteratingProfiles = false;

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
  console.log("Clicking element:", selector);
  const element = document.querySelector(selector);
  if (!element) {
    throw new Error("Element not found for click: " + selector);
  }
  element.click();
  console.log("Clicked:", selector);
  await new Promise(resolve => setTimeout(resolve, waitTime));
}

// Continue automation after page load
async function continueAutomation(targetCount, delayMs) {
  console.log("Continuing automation after page load...");
  console.log("Current URL:", window.location.href);
  
  // Retrieve auth user ID from storage
  chrome.storage.local.get(["authUserid"], (result) => {
    console.log("Auth user ID from storage:", result.authUserid);
    
    // Check which page we're on and continue accordingly
    if (window.location.href.includes("community.pmi.org/profile")) {
      console.log("On community profile page");
      
      // Extract current profile user ID from URL
      const match = window.location.href.match(/\/profile\/([^\/]+)/);
      const currentProfileId = match ? match[1] : null;
      console.log("Current profile ID:", currentProfileId);
      console.log("Auth user ID:", result.authUserid);
      
      // Only proceed with connections tab steps if this is the auth user's profile
      if (currentProfileId === result.authUserid) {
        console.log("✓ This is the auth user's profile - proceeding with steps");
        handleProfileAutomation(targetCount, delayMs);
      } else {
        console.log("✗ This is NOT the auth user's profile - skipping connection steps");
      }
    } else if (window.location.href.includes("community.pmi.org/peopleSearch")) {
      console.log("On peopleSearch page - proceeding to select industries");
      handlePeopleSearchAutomation(targetCount, delayMs);
    }
  });
}

// Handle automation on profile page
async function handleProfileAutomation(targetCount, delayMs) {
  try {
    // Step 4: Wait for Connections tab and click it
    console.log("Step 4: Waiting for Connections tab and clicking it...");
    console.log("Looking for element: .tabs__label-container");
    const connectionsTabs = document.querySelectorAll(".tabs__label-container");
    console.log("Found " + connectionsTabs.length + " tabs");
    connectionsTabs.forEach((tab, index) => {
      console.log("Tab " + index + " text:", tab.textContent);
    });
    
    await waitForElement(".tabs__label-container", 5000);
    await clickAndWait(".tabs__label-container", 2000);
    console.log("Clicked on Connections tab");
    
    // Step 5: Wait for content to load
    console.log("Step 5: Waiting for tab content to load...");
    await waitForNavigation(2000);
    
    // Step 6: Click on "Find new connections" button
    console.log("Step 6: Clicking on Find new connections button...");
    console.log("Looking for element: .sort-filter__link.btn-sm.btn--link.btn.btn-outline-secondary");
    const findBtn = await waitForElement(".sort-filter__link.btn-sm.btn--link.btn.btn-outline-secondary", 5000);
    console.log("Find new connections button found:", findBtn);
    console.log("Button text:", findBtn.textContent);
    await clickAndWait(".sort-filter__link.btn-sm.btn--link.btn.btn-outline-secondary", 3000);
    
    // Step 7: Wait for peopleSearch page to load
    console.log("Step 7: Waiting for peopleSearch page to load...");
    await waitForNavigation(3000);
    console.log("Current URL after peopleSearch:", window.location.href);
    
    console.log("✓ Successfully reached peopleSearch page!");
    
  } catch (error) {
    console.error("Automation error:", error);
    console.error("Error stack:", error.stack);
    console.log("Current URL at error:", window.location.href);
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
    
    // Step 8: Click on industry checkboxes
    console.log("Step 8: Selecting industries...");
    await selectIndustries(["Mining/Oil/Gas", "Construction/Architecture/Engineering"], delayMs);
    
    console.log("✓ Successfully selected industries!");
    console.log("Waiting before starting profile iteration...");
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Step 9: Iterate through profiles on the page
    console.log("Step 9: Starting to iterate through profiles...");
    await iterateProfiles(delayMs);
    
    console.log("✓ Finished iterating through profiles!");
    
  } catch (error) {
    console.error("Automation error:", error);
    console.error("Error stack:", error.stack);
    console.log("Current URL at error:", window.location.href);
    chrome.runtime.sendMessage({
      type: "AUTOMATION_ERROR",
      error: error.message
    }).catch(err => {
      console.log("Could not send error to popup");
    });
  }
}

// Function to select industries by checkbox
async function selectIndustries(industryList, delayMs) {
  console.log("Selecting industries:", industryList);
  
  // Get all industry items
  const facetItems = document.querySelectorAll(".custom-facet__item");
  console.log("Found " + facetItems.length + " industry items");
  
  for (const industry of industryList) {
    console.log("Looking for industry:", industry);
    
    let found = false;
    for (const item of facetItems) {
      const labelText = item.querySelector(".custom-facet__checkbox-label-text");
      if (labelText && labelText.textContent.includes(industry)) {
        console.log("Found industry item:", labelText.textContent);
        
        // Get the checkbox input
        const checkbox = item.querySelector("input[type='checkbox']");
        if (checkbox) {
          console.log("Checking checkbox for:", industry);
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
  
  console.log("✓ Finished selecting industries");
}

// Function to iterate through profiles on peopleSearch page
async function iterateProfiles(delayMs) {
  console.log("=== STARTING PROFILE ITERATION ===");
  console.log("Current URL before iteration:", window.location.href);
  
  // Set flag to indicate we're iterating profiles
  isIteratingProfiles = true;
  chrome.storage.local.set({ isIteratingProfiles: true });
  
  let profileIndex = 0;
  let profilesProcessed = 0;
  
  while (true) {
    console.log("--- Fetching profile links (attempt " + (profileIndex + 1) + ") ---");
    
    // Get all profile links on the current page (need to re-query each time)
    const profileLinks = document.querySelectorAll("a.usercard__name");
    console.log("Total profiles found on page:", profileLinks.length);
    
    // Log all profile names found
    profileLinks.forEach((link, idx) => {
      console.log("Profile " + idx + ": " + link.textContent.trim());
    });
    
    // Check if we've gone through all profiles
    if (profileIndex >= profileLinks.length) {
      console.log("=== END OF PROFILES REACHED ===");
      console.log("Total profiles processed:", profilesProcessed);
      
      // Clear iteration flag
      isIteratingProfiles = false;
      chrome.storage.local.set({ isIteratingProfiles: false });
      break;
    }
    
    // Get the current profile link
    const profileLink = profileLinks[profileIndex];
    if (!profileLink) {
      console.error("ERROR: Could not get profile link at index " + profileIndex);
      break;
    }
    
    const profileName = profileLink.textContent.trim();
    const profileHref = profileLink.href;
    
    console.log("--- Processing Profile " + (profileIndex + 1) + "/" + profileLinks.length + " ---");
    console.log("Name:", profileName);
    console.log("URL:", profileHref);
    
    try {
      // Click on the profile
      console.log("ACTION: Clicking profile...");
      profileLink.click();
      
      // Wait for profile page to load
      console.log("WAIT: Waiting 3000ms for profile page to load...");
      await waitForNavigation(3000);
      console.log("✓ Profile page loaded, current URL:", window.location.href);
      
      // Wait a bit to interact with the profile if needed (for testing)
      console.log("WAIT: Waiting " + delayMs + "ms for additional processing...");
      await new Promise(resolve => setTimeout(resolve, delayMs));
      
      // Go back to peopleSearch page using browser back button
      console.log("ACTION: Going back to peopleSearch page...");
      window.history.back();
      
      // Wait for page to load after going back
      console.log("WAIT: Waiting 4000ms for back navigation to complete...");
      await new Promise(resolve => setTimeout(resolve, 4000));
      console.log("✓ Returned to peopleSearch page, URL:", window.location.href);
      
      // Verify we're back on peopleSearch
      if (!window.location.href.includes("peopleSearch")) {
        console.warn("WARNING: Not on peopleSearch page after back button, current URL:", window.location.href);
      }
      
      profilesProcessed++;
      console.log("✓ Profile " + profileName + " processed successfully");
      
    } catch (error) {
      console.error("ERROR processing profile " + profileName + ":", error.message);
      console.error("Stack:", error.stack);
      // Try to go back even if there's an error
      try {
        window.history.back();
        await new Promise(resolve => setTimeout(resolve, 3000));
      } catch (backError) {
        console.error("ERROR going back:", backError.message);
      }
    }
    
    // Move to next profile
    profileIndex++;
    
    // Small delay before next profile
    console.log("WAIT: Waiting " + (delayMs / 2) + "ms before next profile...");
    await new Promise(resolve => setTimeout(resolve, delayMs / 2));
  }
  
  console.log("=== PROFILE ITERATION COMPLETE ===");
  console.log("Total profiles on current page:", profileIndex);
  console.log("Total profiles processed:", profilesProcessed);
}

// Main automation flow
async function automationFlow(targetCount, delayMs) {
  try {
    console.log("Starting automation flow...");
    console.log("Current URL:", window.location.href);
    
    // Step 0: Extract auth user ID from notification link
    console.log("Step 0: Extracting auth user ID...");
    const notificationLink = document.querySelector("a[data-linktitle='New Connection Request']");
    if (notificationLink) {
      const href = notificationLink.href;
      console.log("Notification link href:", href);
      
      // Extract user ID from URL like https://community.pmi.org/profile/josebaratopmp/tab=connections
      const match = href.match(/\/profile\/([^\/]+)/);
      if (match && match[1]) {
        authUserid = match[1];
        console.log("Extracted auth user ID:", authUserid);
        
        // Store in Chrome storage
        chrome.storage.local.set({ authUserid: authUserid });
        
        // Send to popup to display
        chrome.runtime.sendMessage({
          type: "UPDATE_AUTH_USER",
          userId: authUserid
        }).catch(err => {
          console.log("Popup not ready yet, will try again later");
        });
      }
    } else {
      console.warn("Notification link not found");
    }
    
    // Step 1: Click on profile name (span with id "profileName")
    console.log("Step 1: Clicking on profile name...");
    console.log("Looking for element: #profileName");
    const profileNameEl = document.querySelector("#profileName");
    console.log("Profile name element found:", profileNameEl);
    if (profileNameEl) {
      console.log("Profile name text:", profileNameEl.textContent);
    }
    await clickAndWait("#profileName", delayMs);
    
    // Step 2: Wait for dropdown and click on community profile button (a with data-automation attribute)
    console.log("Step 2: Waiting for dropdown and clicking community profile button...");
    console.log("Looking for element: a[data-automation='adaptive-header-my-account-Community Profile']");
    const communityBtn = await waitForElement('a[data-automation="adaptive-header-my-account-Community Profile"]', 5000);
    console.log("Community Profile button found:", communityBtn);
    console.log("Community Profile button href:", communityBtn.href);
    await clickAndWait('a[data-automation="adaptive-header-my-account-Community Profile"]', 2000);
    
    // Step 3: Wait for navigation to community.pmi.org/profile
    console.log("Step 3: Waiting for page navigation to community profile...");
    console.log("Page will reload - waiting for continuation on new page...");
    // The page will reload, so we don't proceed further here
    
  } catch (error) {
    console.error("Automation error:", error);
    console.error("Error stack:", error.stack);
    console.log("Current URL at error:", window.location.href);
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
    console.log("Automation started with target:", msg.targetCount);
    
    // Check if we're on the initial PMI page or community page
    if (window.location.href.includes("community.pmi.org")) {
      console.log("Already on community.pmi.org - continuing automation");
      await continueAutomation(msg.targetCount, msg.delayMs);
    } else {
      console.log("On initial page - starting full automation");
      // Start the automation flow
      await automationFlow(msg.targetCount, msg.delayMs);
      // After clicking community profile, page will reload
      // When it reloads, continueAutomation will be called from the onload listener
    }
  } else if (msg.type === "PAUSE_AUTOMATION") {
    automationPaused = true;
    console.log("Automation paused");
  } else if (msg.type === "RESUME_AUTOMATION") {
    automationPaused = false;
    console.log("Automation resumed");
  } else if (msg.type === "STOP_AUTOMATION") {
    automationRunning = false;
    automationPaused = false;
    console.log("Automation stopped");
  }
});

// On page load, check if we need to continue automation
window.addEventListener('load', async () => {
  console.log("Page loaded, checking for automation continuation...");
  console.log("Current URL:", window.location.href);
  
  // Check storage for automation state
  chrome.storage.local.get(["automationRunning", "isIteratingProfiles"], (result) => {
    console.log("Automation state from storage:", result.automationRunning);
    console.log("Is iterating profiles:", result.isIteratingProfiles);
    
    // If we're iterating profiles, DON'T call continueAutomation
    // The iterateProfiles function will handle the back navigation
    if (result.isIteratingProfiles) {
      console.log("Currently in profile iteration mode - skipping continuation");
      return;
    }
    
    if (result.automationRunning && (window.location.href.includes("community.pmi.org/profile") || window.location.href.includes("community.pmi.org/peopleSearch"))) {
      console.log("Automation is running and we're on community profile or peopleSearch page - continuing...");
      
      // Also get the target and delay from storage
      chrome.storage.local.get(["targetCount", "delayMs"], async (settings) => {
        console.log("Settings retrieved:", settings);
        const targetCount = settings.targetCount || 500;
        const delayMs = settings.delayMs || 1000;
        
        // Small delay to ensure DOM is fully loaded
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        await continueAutomation(targetCount, delayMs);
      });
    } else {
      console.log("Automation not running or not on correct page");
      console.log("URL includes community.pmi.org/profile?", window.location.href.includes("community.pmi.org/profile"));
      console.log("URL includes community.pmi.org/peopleSearch?", window.location.href.includes("community.pmi.org/peopleSearch"));
    }
  });
});

