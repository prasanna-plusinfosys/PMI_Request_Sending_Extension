/**
 * Excel Import Script
 * Reads Excel file with profile data and imports into PostgreSQL
 * Columns: Date, Name, Company, Location, Certifications, Open To, Profile URL, Timestamp
 */

import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';
import { Pool } from 'pg';
import 'dotenv/config.js';

// PostgreSQL Pool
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

/**
 * Parse Excel file and extract rows
 */
function readExcelFile(filePath) {
  log(`\n📂 Reading Excel file: ${filePath}`, 'cyan');

  try {
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    log(`✅ Read ${jsonData.length} rows from Excel`, 'green');
    return jsonData;
  } catch (error) {
    log(`❌ Error reading Excel file: ${error.message}`, 'red');
    throw error;
  }
}

/**
 * Validate and parse a single row
 */
function parseRow(row, rowIndex) {
  try {
    // Required fields
    if (!row['Profile URL'] || !row['Name']) {
      throw new Error('Missing required fields: Profile URL or Name');
    }

    // Parse date - handle various formats
    let dateTime = new Date();
    if (row['Date']) {
      const parsed = new Date(row['Date']);
      if (!isNaN(parsed.getTime())) {
        dateTime = parsed;
      }
    }

    // If Timestamp field exists and is valid, use it
    if (row['Timestamp']) {
      const parsed = new Date(row['Timestamp']);
      if (!isNaN(parsed.getTime())) {
        dateTime = parsed;
      }
    }

    return {
      profile_name: String(row['Name']).trim(),
      company: row['Company'] ? String(row['Company']).trim() : null,
      location: row['Location'] ? String(row['Location']).trim() : null,
      certifications: row['Certifications'] ? String(row['Certifications']).trim() : null,
      open_to: row['Open To'] ? String(row['Open To']).trim() : null,
      profile_url: String(row['Profile URL']).trim(),
      date_time_of_sending: dateTime,
    };
  } catch (error) {
    throw new Error(`Row ${rowIndex}: ${error.message}`);
  }
}

/**
 * Create table if it doesn't exist
 */
async function createTableIfNotExists() {
  const createTableQuery = `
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
      date_time_of_sending TIMESTAMP NOT NULL,
      imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CREATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UPDATED_AT TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_requests_user_sent 
      ON connection_requests(request_sending_user_id, request_sent);
    
    CREATE INDEX IF NOT EXISTS idx_requests_url 
      ON connection_requests(profile_url);
  `;

  try {
    await pool.query(createTableQuery);
    log('✅ Table connection_requests ready', 'green');
  } catch (error) {
    log(`❌ Error creating table: ${error.message}`, 'red');
    throw error;
  }
}

/**
 * Insert rows into database
 */
async function insertRows(rows, userId) {
  const successfulInserts = [];
  const failedInserts = [];

  log(`\n📥 Inserting ${rows.length} records for user: ${userId}`, 'cyan');

  for (let i = 0; i < rows.length; i++) {
    try {
      const parsed = parseRow(rows[i], i + 2); // +2 because i is 0-indexed and row 1 is header

      const insertQuery = `
        INSERT INTO connection_requests 
        (request_sending_user_id, profile_name, company, location, certifications, open_to, profile_url, date_time_of_sending)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (profile_url) DO UPDATE SET
          request_sent = true,
          date_time_of_sending = EXCLUDED.date_time_of_sending,
          updated_at = CURRENT_TIMESTAMP
        RETURNING id;
      `;

      const result = await pool.query(insertQuery, [
        userId,
        parsed.profile_name,
        parsed.company,
        parsed.location,
        parsed.certifications,
        parsed.open_to,
        parsed.profile_url,
        parsed.date_time_of_sending,
      ]);

      successfulInserts.push({
        row: i + 2,
        name: parsed.profile_name,
        id: result.rows[0].id,
      });

      // Log progress every 50 rows
      if ((i + 1) % 50 === 0) {
        log(`  ✓ Processed ${i + 1}/${rows.length} rows`, 'blue');
      }
    } catch (error) {
      failedInserts.push({
        row: i + 2,
        name: rows[i]['Name'] || 'Unknown',
        error: error.message,
      });
    }
  }

  return { successfulInserts, failedInserts };
}

/**
 * Main import function
 */
async function importExcel(filePath, userId) {
  try {
    // Create table
    await createTableIfNotExists();

    // Read Excel
    const rows = readExcelFile(filePath);

    if (rows.length === 0) {
      log('⚠️  No data found in Excel file', 'yellow');
      return;
    }

    // Insert rows
    const { successfulInserts, failedInserts } = await insertRows(rows, userId);

    // Print summary
    log(`\n========== IMPORT SUMMARY ==========`, 'cyan');
    log(`✅ Successful: ${successfulInserts.length} records`, 'green');
    log(`❌ Failed: ${failedInserts.length} records`, failedInserts.length > 0 ? 'red' : 'green');

    if (failedInserts.length > 0) {
      log(`\n⚠️  Failed Records:`, 'yellow');
      failedInserts.forEach((fail) => {
        log(`  Row ${fail.row}: ${fail.name} - ${fail.error}`, 'yellow');
      });
    }

    log(`\n📊 Total records in connection_requests table:`, 'cyan');
    const countResult = await pool.query(
      'SELECT COUNT(*) as count FROM connection_requests WHERE request_sending_user_id = $1',
      [userId]
    );
    log(`   ${countResult.rows[0].count} records for user: ${userId}`, 'green');

    log(`\n✨ Import completed successfully!`, 'green');
  } catch (error) {
    log(`\n❌ Import failed: ${error.message}`, 'red');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Command line interface
const args = process.argv.slice(2);
if (args.length < 2) {
  log('\n❌ Usage: node import-excel.js <excelFilePath> <userId>', 'red');
  log('\nExample:', 'cyan');
  log('   node import-excel.js ./data/profiles.xlsx josebaratopmp\n', 'cyan');
  process.exit(1);
}

const [excelFilePath, userId] = args;
importExcel(excelFilePath, userId);
