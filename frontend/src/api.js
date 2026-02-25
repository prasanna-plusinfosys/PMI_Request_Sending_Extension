/**
 * API Client for PMI Extension Analytics
 * Real data from PostgreSQL backend
 */

const API_BASE_URL = 'http://localhost:3000';

export const api = {
  // ==================== HEALTH CHECK ====================
  async isHealthy() {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      return response.ok;
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  },

  // ==================== REQUESTS ENDPOINTS ====================

  /**
   * Get all requests for a user with filtering
   */
  async getUserRequests(userId, filters = {}) {
    try {
      let url = `${API_BASE_URL}/api/requests/${userId}`;
      if (filters.status) {
        url += `?status=${filters.status}`;
      }
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch requests');
      return await response.json();
    } catch (error) {
      console.error('Error fetching user requests:', error);
      return { count: 0, requests: [] };
    }
  },

  /**
   * Get requests sent on a specific day (sent_earlier = false)
   * @param {string} userId - User ID
   * @param {string} date - Date in YYYY-MM-DD format
   */
  async getDailyRequests(userId, date) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/requests/${userId}/daily/${date}`);
      if (!response.ok) throw new Error('Failed to fetch daily requests');
      return await response.json();
    } catch (error) {
      console.error('Error fetching daily requests:', error);
      return { count: 0, requests: [], stats: { total: 0, accepted: 0, pending: 0 } };
    }
  },

  /**
   * Get detailed statistics for a user
   * Includes: overall stats, top companies, top locations, daily breakdown
   */
  async getUserStats(userId) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/requests/${userId}/stats`);
      if (!response.ok) throw new Error('Failed to fetch stats');
      return await response.json();
    } catch (error) {
      console.error('Error fetching user stats:', error);
      return {
        overall: {
          total: 0,
          accepted: 0,
          pending: 0,
          sent_today: 0,
          sent_earlier: 0,
          success_rate: 0,
          unique_companies: 0,
          unique_locations: 0,
        },
        top_companies: [],
        top_locations: [],
        daily_breakdown: [],
      };
    }
  },

  /**
   * Log a new connection request
   */
  async logRequest(userId, profileData) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_sending_user_id: userId,
          profile_name: profileData.profile_name,
          company: profileData.company || null,
          location: profileData.location || null,
          certifications: profileData.certifications || null,
          open_to: profileData.open_to || null,
          profile_url: profileData.profile_url,
          sent_earlier: profileData.sent_earlier !== undefined ? profileData.sent_earlier : true,
        }),
      });
      if (!response.ok) throw new Error('Failed to log request');
      return await response.json();
    } catch (error) {
      console.error('Error logging request:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Mark a request as accepted
   */
  async markRequestAccepted(requestId) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/requests/${requestId}/accept`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error('Failed to mark as accepted');
      return await response.json();
    } catch (error) {
      console.error('Error marking request:', error);
      return { success: false, error: error.message };
    }
  },

  /**
   * Update connection accepted status by profile URL
   */
  async updateConnectionAccepted(userId, profileUrl, accepted) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/update-connection-accepted`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_sending_user_id: userId,
          profile_url: profileUrl,
          connection_accepted: accepted,
        }),
      });
      if (!response.ok) throw new Error('Failed to update connection status');
      return await response.json();
    } catch (error) {
      console.error('Error updating connection:', error);
      return { success: false, error: error.message };
    }
  },

  // ==================== PROFILE CHECK ====================

  /**
   * Check which profiles have already been visited
   */
  async checkProfiles(userId, profileUrls) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/check-profiles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_sending_user_id: userId,
          profile_urls: profileUrls,
        }),
      });
      if (!response.ok) throw new Error('Failed to check profiles');
      return await response.json();
    } catch (error) {
      console.error('Error checking profiles:', error);
      return {
        visited: [],
        unvisited: profileUrls,
        count: { visited: 0, unvisited: profileUrls.length },
      };
    }
  },

  // ==================== COMBO PROGRESS ====================

  /**
   * Get combo progress for a specific combo
   */
  async getComboProgress(userId, combo) {
    try {
      const encodedCombo = encodeURIComponent(combo);
      const response = await fetch(`${API_BASE_URL}/api/combo-progress/${userId}/${encodedCombo}`);
      if (!response.ok) throw new Error('Failed to fetch combo progress');
      return await response.json();
    } catch (error) {
      console.error('Error fetching combo progress:', error);
      return {
        combo,
        visited_pages: [],
        last_visited: null,
      };
    }
  },

  /**
   * Get all combo progress for a user
   */
  async getAllComboProgress(userId) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/combo-progress/${userId}`);
      if (!response.ok) throw new Error('Failed to fetch combo progress');
      return await response.json();
    } catch (error) {
      console.error('Error fetching combo progress:', error);
      return {
        total_combos: 0,
        combos: [],
      };
    }
  },

  /**
   * Update combo progress with visited pages
   */
  async updateComboProgress(userId, combo, visitedPages) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/combo-progress`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_sending_user_id: userId,
          industry_combo: combo,
          visited_pages: visitedPages,
        }),
      });
      if (!response.ok) throw new Error('Failed to update combo progress');
      return await response.json();
    } catch (error) {
      console.error('Error updating combo progress:', error);
      return { success: false, error: error.message };
    }
  },

  // ==================== ANALYTICS SUMMARY ====================

  /**
   * Get quick summary for extension card
   * Uses stats endpoint but extracts just what we need
   */
  async getAnalyticsSummary(userId) {
    try {
      const stats = await this.getUserStats(userId);
      return {
        total: stats.overall.total,
        sent: stats.overall.sent_today,
        accepted: stats.overall.accepted,
        successRate: stats.overall.success_rate,
        requests: [],
      };
    } catch (error) {
      console.error('Error getting analytics summary:', error);
      return {
        total: 0,
        sent: 0,
        accepted: 0,
        successRate: 0,
        requests: [],
      };
    }
  },
};
