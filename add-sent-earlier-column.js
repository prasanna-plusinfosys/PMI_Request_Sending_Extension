/**
 * Migration Script: Add sent_earlier column
 * 
 * Cases:
 * - sent_earlier = false: Fresh request sent TODAY (when user clicks Connect button)
 * - sent_earlier = true: Everything else (imported, existing connections, past requests)
 */

import { Pool } from 'pg';
import 'dotenv/config.js';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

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

async function addSentEarlierColumn() {
  try {
    log('\n🔧 Adding sent_earlier column...', 'cyan');

    // Step 1: Add the column with default value true
    const addColumnQuery = `
      ALTER TABLE connection_requests
      ADD COLUMN IF NOT EXISTS sent_earlier BOOLEAN DEFAULT true;
    `;

    await pool.query(addColumnQuery);
    log('✅ Column sent_earlier added', 'green');

    // Step 2: Set rows 0-6243 to sent_earlier = false (for fresh requests)
    const updateSpecificRowsQuery = `
      UPDATE connection_requests
      SET sent_earlier = false
      WHERE id BETWEEN 1 AND 6243;
    `;

    const result = await pool.query(updateSpecificRowsQuery);
    log(`✅ Updated ${result.rowCount} rows (IDs 1-6243) to sent_earlier = false`, 'green');

    // Step 3: Set all rows AFTER 6243 to sent_earlier = true (historical/imported)
    const updateRemainingQuery = `
      UPDATE connection_requests
      SET sent_earlier = true
      WHERE id > 6243;
    `;

    const remainingResult = await pool.query(updateRemainingQuery);
    log(`✅ Updated ${remainingResult.rowCount} rows (IDs > 6243) to sent_earlier = true`, 'green');

    // Step 4: Verify the column exists and show stats
    const statsQuery = `
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN sent_earlier = true THEN 1 END) as sent_earlier_true,
        COUNT(CASE WHEN sent_earlier = false THEN 1 END) as sent_earlier_false,
        COUNT(CASE WHEN sent_earlier IS NULL THEN 1 END) as sent_earlier_null
      FROM connection_requests;
    `;

    const statsResult = await pool.query(statsQuery);
    const stats = statsResult.rows[0];

    log('\n📊 Column Statistics:', 'cyan');
    log(`   Total records: ${stats.total}`, 'blue');
    log(`   sent_earlier = true: ${stats.sent_earlier_true}`, 'green');
    log(`   sent_earlier = false: ${stats.sent_earlier_false}`, 'yellow');
    log(`   sent_earlier = NULL: ${stats.sent_earlier_null}`, 'yellow');

    log('\n✨ Migration completed successfully!', 'green');
    log('\n📝 How sent_earlier works:', 'cyan');
    log('   • false: Fresh request sent TODAY via extension (user clicked Connect)', 'blue');
    log('   • true: Historical request (imported, existing connections, past requests)', 'blue');
    log('\n');

  } catch (error) {
    log(`\n❌ Error: ${error.message}`, 'red');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

addSentEarlierColumn();
