/**
 * API Manager for PMI Extension
 * Handles all communication with PostgreSQL backend
 * Falls back to Chrome local storage if API unavailable
 */

// Configuration
const API_BASE_URL = 'http://localhost:3000'; // Change this for production
const API_TIMEOUT = 5000; // 5 second timeout

// Debug logging
const DEBUG_API = true;  // Changed to true for debugging
function apiLog(...args) {
  if (DEBUG_API) console.log('[API Manager]', ...args);
}

/**
 * Helper: Fetch with timeout
 */
async function fetchWithTimeout(url, options = {}, timeout = API_TIMEOUT) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * API Manager Object
 */
const APIManager = {
  /**
   * Check if API is available
   */
  async isAvailable() {
    try {
      const response = await fetchWithTimeout(`${API_BASE_URL}/health`, {}, 2000);
      return response.ok;
    } catch (error) {
      apiLog('API unavailable:', error.message);
      return false;
    }
  },

  /**
   * Get visited pages for a combo
   * Returns: { combo: string, visited_pages: number[], last_visited: datetime }
   */
  async getComboProgress(userId, industryCombo) {
    apiLog(`📍 getComboProgress(${userId}, ${industryCombo})`);

    try {
      const encodedCombo = encodeURIComponent(industryCombo);
      const url = `${API_BASE_URL}/api/combo-progress/${userId}/${encodedCombo}`;
      const response = await fetchWithTimeout(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      apiLog('✅ Got combo progress:', data);
      return data;
    } catch (error) {
      apiLog('❌ Failed to get combo progress:', error.message);
      // Fallback to localStorage
      return await this._getComboProgressFallback(userId, industryCombo);
    }
  },

  /**
   * Update visited pages for a combo
   * Returns: { success: true, combo: string, visited_pages: number[] }
   */
  async updateComboProgress(userId, industryCombo, visitedPages) {
    apiLog(`📝 updateComboProgress(${userId}, ${industryCombo}, [${visitedPages}])`);

    try {
      const url = `${API_BASE_URL}/api/combo-progress`;
      const response = await fetchWithTimeout(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_sending_user_id: userId,
          industry_combo: industryCombo,
          visited_pages: visitedPages,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      apiLog('✅ Updated combo progress:', data);
      return data;
    } catch (error) {
      apiLog('❌ Failed to update combo progress:', error.message);
      // Fallback to localStorage
      return await this._updateComboProgressFallback(userId, industryCombo, visitedPages);
    }
  },

  /**
   * Check which profiles have been visited
   * Returns: { visited: string[], unvisited: string[], count: { visited: number, unvisited: number } }
   */
  async checkProfiles(userId, profileUrls) {
    apiLog(`🔍 checkProfiles(${userId}, [${profileUrls.length} urls])`);
    console.log('Profile URLs being checked:', profileUrls);
    console.log(
      'profile urls', profileUrls
    )
    try {
      const url = `${API_BASE_URL}/api/check-profiles`;
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_sending_user_id: userId,
          profile_urls: profileUrls,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ Profile check result:', data);
      apiLog(`✅ Profile check: ${data.count.visited} visited, ${data.count.unvisited} unvisited`);
      return data;
    } catch (error) {
      apiLog('❌ Failed to check profiles:', error.message);
      // Return empty visited (process all as unvisited) if API fails
      return {
        visited: [],
        unvisited: profileUrls,
        count: { visited: 0, unvisited: profileUrls.length },
      };
    }
  },

  /**
   * Log a sent connection request to database
   * Returns: { success: true, id: number, timestamp: datetime }
   */
  async logRequest(userId, profileData) {
    apiLog(`💾 logRequest(${userId}, ${profileData.profile_name})`);
    apiLog(`   Full profileData:`, profileData);

    try {
      const url = `${API_BASE_URL}/api/requests`;
      const body = JSON.stringify({
        request_sending_user_id: userId,
        profile_name: profileData.profile_name,
        company: profileData.company || null,
        location: profileData.location || null,
        certifications: profileData.certifications || null,
        open_to: profileData.open_to || null,
        profile_url: profileData.profile_url,
      });
      
      apiLog(`   Request body being sent:`, body);
      
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
      });

      apiLog(`   Response status: ${response.status}, ok: ${response.ok}`);
      
      if (!response.ok) {
        const errorText = await response.text();
        apiLog(`   Response error body:`, errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = await response.json();
      apiLog('✅ Request logged:', data);
      return data;
    } catch (error) {
      apiLog('❌ Failed to log request:', error.message);
      // Still log to localStorage as fallback
      await this._logRequestFallback(userId, profileData);
      return { success: false, error: error.message };
    }
  },

  /**
   * Get user's sent requests (for future use)
   * status: 'sent' | 'accepted' | 'all'
   */
  async getUserRequests(userId, status = 'sent') {
    apiLog(`📋 getUserRequests(${userId}, ${status})`);

    try {
      const url = `${API_BASE_URL}/api/requests/${userId}?status=${status}`;
      const response = await fetchWithTimeout(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      apiLog(`✅ Got ${data.count} requests for user`);
      return data;
    } catch (error) {
      apiLog('❌ Failed to get user requests:', error.message);
      return { user_id: userId, count: 0, requests: [] };
    }
  },

  /**
   * Mark a request as accepted
   */
  async markAccepted(requestId) {
    apiLog(`✅ markAccepted(${requestId})`);

    try {
      const url = `${API_BASE_URL}/api/requests/${requestId}/accept`;
      const response = await fetchWithTimeout(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      apiLog('✅ Marked as accepted:', data);
      return data;
    } catch (error) {
      apiLog('❌ Failed to mark as accepted:', error.message);
      return { success: false, error: error.message };
    }
  },

  // ==================== FALLBACK METHODS (Local Storage) ====================

  /**
   * Fallback: Get combo progress from localStorage
   */
  _getComboProgressFallback(userId, industryCombo) {
    return new Promise((resolve) => {
      chrome.storage.local.get(['comboProgress'], (result) => {
        const comboProgress = result.comboProgress || {};
        const data = comboProgress[industryCombo] || {
          visitedPages: [],
          lastVisited: null,
        };

        resolve({
          combo: industryCombo,
          visited_pages: data.visitedPages || [],
          last_visited: data.lastVisited,
        });
      });
    });
  },

  /**
   * Fallback: Update combo progress in localStorage
   */
  _updateComboProgressFallback(userId, industryCombo, visitedPages) {
    return new Promise((resolve) => {
      chrome.storage.local.get(['comboProgress'], (result) => {
        const comboProgress = result.comboProgress || {};
        comboProgress[industryCombo] = {
          visitedPages: visitedPages,
          lastVisited: new Date().toISOString(),
          totalRequests: comboProgress[industryCombo]?.totalRequests || 0,
        };

        chrome.storage.local.set({ comboProgress }, () => {
          resolve({
            success: true,
            combo: industryCombo,
            visited_pages: visitedPages,
            last_visited: new Date().toISOString(),
          });
        });
      });
    });
  },

  /**
   * Fallback: Log request to localStorage
   */
  _logRequestFallback(userId, profileData) {
    return new Promise((resolve) => {
      chrome.storage.local.get(['dailyAnalytics'], (result) => {
        const dailyAnalytics = result.dailyAnalytics || {};
        const today = new Date().toISOString().split('T')[0];

        if (!dailyAnalytics[today]) {
          dailyAnalytics[today] = {
            profilesVisited: 0,
            requestsSent: 0,
            sentTo: [],
            startTime: new Date().toISOString(),
            lastUpdated: new Date().toISOString(),
          };
        }

        dailyAnalytics[today].sentTo.push({
          name: profileData.profile_name,
          profileUrl: profileData.profile_url,
          company: profileData.company || '',
          location: profileData.location || '',
          certifications: profileData.certifications || '',
          openTo: profileData.open_to || '',
          timestamp: new Date().toISOString(),
        });

        dailyAnalytics[today].requestsSent++;
        dailyAnalytics[today].profilesVisited++;
        dailyAnalytics[today].lastUpdated = new Date().toISOString();

        chrome.storage.local.set({ dailyAnalytics }, resolve);
      });
    });
  },
};

// Export for use in content.js
if (typeof window !== 'undefined') {
  window.APIManager = APIManager;
}
