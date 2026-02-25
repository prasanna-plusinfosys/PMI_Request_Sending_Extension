/**
 * Database Initialization Script
 * Creates all necessary tables for the PMI Extension
 */

import { Pool } from 'pg';
import 'dotenv/config.js';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
console.log('Using database connection string: ' + process.env.DATABASE_URL);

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

const SQL = `
-- Main table for connection requests
CREATE TABLE IF NOT EXISTS connection_requests (
  id SERIAL PRIMARY KEY,
  request_sending_user_id VARCHAR(255) NOT NULL,
  profile_name VARCHAR(255) NOT NULL,
  company VARCHAR(255),
  location VARCHAR(255),
  certifications TEXT,
  open_to TEXT,
  profile_url VARCHAR(500) UNIQUE NOT NULL,
  request_sent BOOLEAN DEFAULT true,
  connection_accepted BOOLEAN DEFAULT false,
  sent_earlier BOOLEAN DEFAULT true,
  date_time_of_sending TIMESTAMP NOT NULL,
  imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_requests_user_sent 
  ON connection_requests(request_sending_user_id, request_sent);

CREATE INDEX IF NOT EXISTS idx_requests_url 
  ON connection_requests(profile_url);

CREATE INDEX IF NOT EXISTS idx_requests_user_accepted
  ON connection_requests(request_sending_user_id, connection_accepted);

-- Track visited pages per industry combo
CREATE TABLE IF NOT EXISTS combo_progress (
  id SERIAL PRIMARY KEY,
  request_sending_user_id VARCHAR(255) NOT NULL,
  industry_combo VARCHAR(500) NOT NULL,
  visited_pages JSONB DEFAULT '[]',
  last_visited TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(request_sending_user_id, industry_combo)
);

CREATE INDEX IF NOT EXISTS idx_combo_progress_user 
  ON combo_progress(request_sending_user_id);

-- Optional: Daily analytics table (for future use)
CREATE TABLE IF NOT EXISTS daily_analytics (
  id SERIAL PRIMARY KEY,
  request_sending_user_id VARCHAR(255) NOT NULL,
  analytics_date DATE NOT NULL,
  profiles_visited INT DEFAULT 0,
  requests_sent INT DEFAULT 0,
  already_requested INT DEFAULT 0,
  empty_profiles INT DEFAULT 0,
  start_time TIMESTAMP,
  last_updated TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(request_sending_user_id, analytics_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_analytics_user_date
  ON daily_analytics(request_sending_user_id, analytics_date);
`;

async function initializeDatabase() {
  try {
    log('\n🔧 Initializing PostgreSQL Database...', 'cyan');
    log('Connection string: ' + process.env.DATABASE_URL, 'blue');

    // Execute all SQL statements
    await pool.query(SQL);

    log('\n✅ All tables created successfully!', 'green');

    // Verify tables exist
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);

    log('\n📊 Created Tables:', 'cyan');
    tablesResult.rows.forEach((row) => {
      log(`   ✓ ${row.table_name}`, 'green');
    });

    log('\n✨ Database initialization completed!', 'green');
  } catch (error) {
    log(`\n❌ Error initializing database: ${error.message}`, 'red');
    log(`\nDetails: ${error.detail || 'No additional details'}`, 'red');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

initializeDatabase();
