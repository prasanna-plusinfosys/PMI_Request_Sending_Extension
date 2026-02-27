/**
 * Express API Server for PMI Extension Backend
 * Handles database operations for the Chrome extension
 */

import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import 'dotenv/config.js';

const app = express();
const PORT = process.env.PORT || 3000;

// PostgreSQL Pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Middleware
app.use(cors({
    origin: '*', // Allow all origins (for development). In production, specify your frontend URL.
}));
app.use(express.json());

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// ==================== ROUTES ====================

/**
 * Health check endpoint
 */
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

/**
 * POST /api/requests
 * Log a newly sent connection request
 * Body: {
 *   request_sending_user_id: string,
 *   profile_name: string,
 *   company?: string,
 *   location?: string,
 *   certifications?: string,
 *   open_to?: string,
 *   profile_url: string
 * }
 */
app.post('/api/requests', async (req, res) => {
  try {
    log(`\n📨 POST /api/requests received`, 'yellow');
    log(`Headers: ${JSON.stringify(req.headers)}`, 'blue');
    log(`Raw body: ${JSON.stringify(req.body)}`, 'blue');
    
    const {
      request_sending_user_id,
      profile_name,
      company,
      location,
      certifications,
      open_to,
      profile_url,
      sent_earlier,
    } = req.body;

    log(`Extracted fields:`, 'blue');
    log(`  - request_sending_user_id: ${request_sending_user_id}`, 'blue');
    log(`  - profile_name: ${profile_name}`, 'blue');
    log(`  - profile_url: ${profile_url}`, 'blue');
    log(`  - company: ${company}`, 'blue');
    log(`  - location: ${location}`, 'blue');
    log(`  - sent_earlier: ${sent_earlier !== undefined ? sent_earlier : 'not specified (default: true)'}`,'blue');

    // Validate required fields
    if (!request_sending_user_id || !profile_name || !profile_url) {
      log(`❌ Validation failed:`, 'red');
      log(`  - request_sending_user_id: ${!!request_sending_user_id}`, 'red');
      log(`  - profile_name: ${!!profile_name}`, 'red');
      log(`  - profile_url: ${!!profile_url}`, 'red');
      return res.status(400).json({
        error: 'Missing required fields: request_sending_user_id, profile_name, profile_url',
        received: { request_sending_user_id, profile_name, profile_url },
      });
    }

    const query = `
      INSERT INTO connection_requests 
      (request_sending_user_id, profile_name, company, location, certifications, open_to, profile_url, sent_earlier, date_time_of_sending)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      ON CONFLICT (profile_url) DO UPDATE SET
        request_sent = true,
        sent_earlier = COALESCE(EXCLUDED.sent_earlier, connection_requests.sent_earlier),
        date_time_of_sending = NOW(),
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, created_at, updated_at;
    `;

    const result = await pool.query(query, [
      request_sending_user_id,
      profile_name,
      company || null,
      location || null,
      certifications || null,
      open_to || null,
      profile_url,
      sent_earlier !== undefined ? sent_earlier : true,
    ]);

    res.json({
      success: true,
      id: result.rows[0].id,
      timestamp: result.rows[0].created_at,
    });
  } catch (error) {
    log(`❌ Error in POST /api/requests: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/check-profiles
 * Check which profiles have already been sent requests to
 * Body: {
 *   request_sending_user_id: string,
 *   profile_urls: string[]  // Array of profile URLs to check
 * }
 * Response: {
 *   visited: string[],         // URLs that have been visited
 *   unvisited: string[],       // URLs that haven't been visited
 *   count: { visited: number, unvisited: number }
 * }
 */
app.post('/api/check-profiles', async (req, res) => {
  try {
    const { request_sending_user_id, profile_urls } = req.body;

   

    if (!request_sending_user_id || !Array.isArray(profile_urls) || profile_urls.length === 0) {
      return res.status(400).json({
        error: 'Missing or invalid fields: request_sending_user_id, profile_urls (array)',
      });
    }

    // Query for visited profiles
    const query = `
      SELECT profile_url 
      FROM connection_requests 
      WHERE request_sending_user_id = $1 
        AND profile_url = ANY($2)
        AND request_sent = true;
    `;
    

    const result = await pool.query(query, [request_sending_user_id, profile_urls]);
    
    // log(`Query returned ${result.rows.length} matching rows`, 'green');
    
    const visited = result.rows.map((row) => row.profile_url);
    const unvisited = profile_urls.filter((url) => !visited.includes(url));
    
    
    res.json({
      visited,
      unvisited,
      count: {
        visited: visited.length,
        unvisited: unvisited.length,
      },
    });
  } catch (error) {
    log(`❌ Error in POST /api/check-profiles: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/combo-progress/:userId/:combo
 * Get visited pages for a specific combo
 * Response: {
 *   combo: string,
 *   visited_pages: number[],
 *   last_visited: datetime
 * }
 */
app.get('/api/combo-progress/:userId/:combo', async (req, res) => {
  try {
    const { userId, combo } = req.params;

    // Decode combo if URL-encoded
    const decodedCombo = decodeURIComponent(combo);

    const query = `
      SELECT industry_combo, visited_pages, last_visited 
      FROM combo_progress 
      WHERE request_sending_user_id = $1 
        AND industry_combo = $2;
    `;

    const result = await pool.query(query, [userId, decodedCombo]);

    if (result.rows.length === 0) {
      return res.json({
        combo: decodedCombo,
        visited_pages: [],
        last_visited: null,
      });
    }

    const row = result.rows[0];
    res.json({
      combo: row.industry_combo,
      visited_pages: row.visited_pages || [],
      last_visited: row.last_visited,
    });
  } catch (error) {
    log(`❌ Error in GET /api/combo-progress: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/combo-progress
 * Update visited pages for a combo
 * Body: {
 *   request_sending_user_id: string,
 *   industry_combo: string,
 *   visited_pages: number[]  // e.g., [1,2,5,7]
 * }
 */
app.put('/api/combo-progress', async (req, res) => {
  try {
    const { request_sending_user_id, industry_combo, visited_pages } = req.body;

    if (!request_sending_user_id || !industry_combo || !Array.isArray(visited_pages)) {
      return res.status(400).json({
        error: 'Missing required fields: request_sending_user_id, industry_combo, visited_pages (array)',
      });
    }

    const query = `
      INSERT INTO combo_progress (request_sending_user_id, industry_combo, visited_pages)
      VALUES ($1, $2, $3)
      ON CONFLICT (request_sending_user_id, industry_combo) DO UPDATE SET
        visited_pages = $3,
        last_visited = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, visited_pages, last_visited;
    `;

    const result = await pool.query(query, [
      request_sending_user_id,
      industry_combo,
      JSON.stringify(visited_pages),
    ]);

    res.json({
      success: true,
      combo: industry_combo,
      visited_pages: result.rows[0].visited_pages,
      last_visited: result.rows[0].last_visited,
    });
  } catch (error) {
    log(`❌ Error in PUT /api/combo-progress: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/requests/:userId
 * Get all requests for a user
 * Query params: ?status=sent|accepted|all
 */
app.get('/api/requests/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.query;

    let query = `
      SELECT * FROM connection_requests 
      WHERE request_sending_user_id = $1
    `;
    const params = [userId];

    if (status === 'sent') {
      query += ' AND request_sent = true AND connection_accepted = false';
    } else if (status === 'accepted') {
      query += ' AND connection_accepted = true';
    }

    query += ' ORDER BY date_time_of_sending DESC LIMIT 100;';

    const result = await pool.query(query, params);

    res.json({
      user_id: userId,
      count: result.rows.length,
      requests: result.rows,
    });
  } catch (error) {
    log(`❌ Error in GET /api/requests: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/requests/:requestId/accept
 * Mark a request as accepted
 */
app.put('/api/requests/:requestId/accept', async (req, res) => {
  try {
    const { requestId } = req.params;

    const query = `
      UPDATE connection_requests 
      SET connection_accepted = true, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING id, connection_accepted;
    `;

    const result = await pool.query(query, [requestId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Request not found' });
    }

    res.json({
      success: true,
      request_id: result.rows[0].id,
      connection_accepted: result.rows[0].connection_accepted,
    });
  } catch (error) {
    log(`❌ Error in PUT /api/requests/:requestId/accept: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/update-connection-accepted
 * Update connection_accepted for a profile by URL
 * Body: {
 *   request_sending_user_id: string,
 *   profile_url: string,
 *   connection_accepted: boolean
 * }
 */
app.post('/api/update-connection-accepted', async (req, res) => {
  try {
    const { request_sending_user_id, profile_url, connection_accepted } = req.body;

    if (!request_sending_user_id || !profile_url) {
      return res.status(400).json({
        error: 'Missing required fields: request_sending_user_id, profile_url',
      });
    }

    const query = `
      UPDATE connection_requests 
      SET connection_accepted = $1, updated_at = CURRENT_TIMESTAMP
      WHERE profile_url = $2 AND request_sending_user_id = $3
      RETURNING id, profile_url, connection_accepted;
    `;

    const result = await pool.query(query, [connection_accepted, profile_url, request_sending_user_id]);

    if (result.rows.length === 0) {
      log(`⚠️ No record found for update: ${profile_url}`, 'yellow');
      return res.status(404).json({ error: 'Profile not found for this user' });
    }

    log(`✅ Updated connection_accepted for profile: ${profile_url}`, 'green');
    res.json({
      success: true,
      profile_url: result.rows[0].profile_url,
      connection_accepted: result.rows[0].connection_accepted,
    });
  } catch (error) {
    log(`❌ Error in POST /api/update-connection-accepted: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/requests/:userId/daily/:date
 * Get all requests sent on a specific day (sent_earlier = false)
 * Date format: YYYY-MM-DD
 */
app.get('/api/requests/:userId/daily/:date', async (req, res) => {
  try {
    const { userId, date } = req.params;

    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD' });
    }

    const query = `
      SELECT * FROM connection_requests
      WHERE request_sending_user_id = $1
        AND DATE(date_time_of_sending) = $2
        AND sent_earlier = false
      ORDER BY date_time_of_sending DESC;
    `;

    const result = await pool.query(query, [userId, date]);

    res.json({
      date,
      user_id: userId,
      count: result.rows.length,
      requests: result.rows,
      stats: {
        total: result.rows.length,
        accepted: result.rows.filter(r => r.connection_accepted).length,
        pending: result.rows.filter(r => r.request_sent && !r.connection_accepted).length,
      }
    });
  } catch (error) {
    log(`❌ Error in GET /api/requests/:userId/daily/:date: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/requests/:userId/stats
 * Get detailed statistics for a user
 */
app.get('/api/requests/:userId/stats', async (req, res) => {
  try {
    const { userId } = req.params;

    // Overall statistics
    const statsQuery = `
      SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN connection_accepted = true THEN 1 END) as accepted,
      COUNT(CASE WHEN request_sent = true AND connection_accepted = false THEN 1 END) as pending,
      COUNT(CASE WHEN sent_earlier = false AND DATE(date_time_of_sending) = CURRENT_DATE THEN 1 END) as sent_today,
      COUNT(CASE WHEN sent_earlier = true THEN 1 END) as sent_earlier,
      COUNT(DISTINCT company) as unique_companies,
      COUNT(DISTINCT location) as unique_locations,
      MIN(date_time_of_sending) as first_request,
      MAX(date_time_of_sending) as last_request
      FROM connection_requests
      WHERE request_sending_user_id = $1;
    `;

    const statsResult = await pool.query(statsQuery, [userId]);
    const stats = statsResult.rows[0];

    // Top companies
    const companiesQuery = `
      SELECT company, COUNT(*) as count
      FROM connection_requests
      WHERE request_sending_user_id = $1 AND company IS NOT NULL
      GROUP BY company
      ORDER BY count DESC
      LIMIT 10;
    `;

    const companiesResult = await pool.query(companiesQuery, [userId]);

    // Top locations
    const locationsQuery = `
      SELECT location, COUNT(*) as count
      FROM connection_requests
      WHERE request_sending_user_id = $1 AND location IS NOT NULL
      GROUP BY location
      ORDER BY count DESC
      LIMIT 10;
    `;

    const locationsResult = await pool.query(locationsQuery, [userId]);

    // Daily breakdown (last 30 days)
    const dailyQuery = `
      SELECT 
        DATE(date_time_of_sending) as date,
        COUNT(*) as total,
        COUNT(CASE WHEN sent_earlier = false THEN 1 END) as sent_today,
        COUNT(CASE WHEN connection_accepted = true THEN 1 END) as accepted
      FROM connection_requests
      WHERE request_sending_user_id = $1
        AND date_time_of_sending >= NOW() - INTERVAL '30 days'
      GROUP BY DATE(date_time_of_sending)
      ORDER BY date DESC;
    `;

    const dailyResult = await pool.query(dailyQuery, [userId]);

    res.json({
      user_id: userId,
      overall: {
        total: parseInt(stats.total),
        accepted: parseInt(stats.accepted),
        pending: parseInt(stats.pending),
        sent_today: parseInt(stats.sent_today),
        sent_earlier: parseInt(stats.sent_earlier),
        success_rate: stats.total > 0 ? Math.round((stats.accepted / stats.total) * 100) : 0,
        unique_companies: parseInt(stats.unique_companies),
        unique_locations: parseInt(stats.unique_locations),
        first_request: stats.first_request,
        last_request: stats.last_request,
      },
      top_companies: companiesResult.rows.map(r => ({
        company: r.company,
        count: parseInt(r.count),
      })),
      top_locations: locationsResult.rows.map(r => ({
        location: r.location,
        count: parseInt(r.count),
      })),
      daily_breakdown: dailyResult.rows.map(r => ({
        date: r.date,
        total: parseInt(r.total),
        sent_today: parseInt(r.sent_today),
        accepted: parseInt(r.accepted),
      })),
    });
  } catch (error) {
    log(`❌ Error in GET /api/requests/:userId/stats: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/combo-progress/:userId
 * Get all combo progress for a user
 */
app.get('/api/combo-progress/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const query = `
      SELECT industry_combo, visited_pages, last_visited
      FROM combo_progress
      WHERE request_sending_user_id = $1
      ORDER BY last_visited DESC;
    `;

    const result = await pool.query(query, [userId]);

    const combos = result.rows.map(row => ({
      combo: row.industry_combo,
      visited_pages: row.visited_pages || [],
      last_visited: row.last_visited,
      page_count: (row.visited_pages || []).length,
    }));

    res.json({
      user_id: userId,
      total_combos: combos.length,
      combos,
    });
  } catch (error) {
    log(`❌ Error in GET /api/combo-progress/:userId: ${error.message}`, 'red');
    res.status(500).json({ error: error.message });
  }
});

// ==================== ERROR HANDLING ====================

app.use((err, req, res, next) => {
  log(`❌ Unhandled Error: ${err.message}`, 'red');
  res.status(500).json({ error: 'Internal Server Error' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// ==================== START SERVER ====================

app.listen(PORT, () => {
  log(`\n🚀 Server running on http://localhost:${PORT}`, 'cyan');
  log(`📊 Database: ${process.env.DATABASE_URL}`, 'blue');
  log(`\n📋 Available Endpoints:`, 'cyan');
  log('   GET  /health', 'green');
  log('   POST /api/requests', 'green');
  log('   POST /api/check-profiles', 'green');
  log('   POST /api/update-connection-accepted', 'green');
  log('   GET  /api/combo-progress/:userId/:combo', 'green');
  log('   GET  /api/combo-progress/:userId', 'green');
  log('   PUT  /api/combo-progress', 'green');
  log('   GET  /api/requests/:userId', 'green');
  log('   GET  /api/requests/:userId/daily/:date', 'green');
  log('   GET  /api/requests/:userId/stats', 'green');
  log('   PUT  /api/requests/:requestId/accept', 'green');
  log('');
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  log('\n\n🛑 Shutting down...', 'yellow');
  await pool.end();
  process.exit(0);
});
