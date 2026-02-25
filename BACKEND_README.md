# PMI Extension Backend & Import Tools

Complete backend solution for the PMI Request Sending Extension with PostgreSQL integration and Excel data import.

## 📋 Files Overview

### Core Scripts
- **`init-database.js`** - Creates all necessary PostgreSQL tables and indexes
- **`import-excel.js`** - Imports profile data from Excel into PostgreSQL
- **`server.js`** - Express API server for extension backend operations

### Configuration
- **`.env`** - Environment variables (PostgreSQL connection string)
- **`package.json`** - Node.js dependencies

## 🚀 Quick Start

### 1. Prerequisites
- Node.js (v14 or higher)
- PostgreSQL (local or cloud)
- Excel file with profile data

### 2. Installation

```bash
# Install dependencies
npm install
```

### 3. Configure Database

Edit `.env` file with your PostgreSQL connection string:
```
DATABASE_URL=postgresql://username:password@localhost:5432/pmi_extension
```

**Examples:**
- **Local PostgreSQL:**
  ```
  DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/pmi_extension
  ```
- **Render.com (Cloud):**
  ```
  DATABASE_URL=postgresql://user:password@your-instance.onrender.com/database_name
  ```
- **AWS RDS:**
  ```
  DATABASE_URL=postgresql://user:password@your-instance.rds.amazonaws.com:5432/database_name
  ```

### 4. Initialize Database

```bash
npm run init-db
```

This creates three tables:
- `connection_requests` - Main table tracking sent requests
- `combo_progress` - Tracks visited pagination pages by industry combo
- `daily_analytics` - (Optional) Daily statistics

### 5. Import Excel Data

Prepare your Excel file with these columns:
```
Date | Name | Company | Location | Certifications | Open To | Profile URL | Timestamp
```

Run import:
```bash
npm run import path/to/your/file.xlsx yourUserId
```

**Example:**
```bash
npm run import ./data/profiles.xlsx josebaratopmp
```

The script will:
- ✅ Validate all rows
- ✅ Insert into PostgreSQL
- ✅ Handle duplicate URLs gracefully
- ✅ Show detailed progress and summary

### 6. Start API Server

```bash
npm run dev
```

Server runs on `http://localhost:3000`

## 📊 API Endpoints

### Health Check
```
GET /health
```
Returns server status.

### Check Profiles
```
POST /api/check-profiles
Content-Type: application/json

{
  "request_sending_user_id": "josebaratopmp",
  "profile_urls": [
    "https://community.pmi.org/profile/user1",
    "https://community.pmi.org/profile/user2"
  ]
}
```

**Response:**
```json
{
  "visited": ["https://community.pmi.org/profile/user1"],
  "unvisited": ["https://community.pmi.org/profile/user2"],
  "count": { "visited": 1, "unvisited": 1 }
}
```

### Log Sent Request
```
POST /api/requests
Content-Type: application/json

{
  "request_sending_user_id": "josebaratopmp",
  "profile_name": "Toby Lees",
  "company": "Stantec",
  "location": "Steamboat Springs, Co, United States",
  "certifications": "PMP",
  "open_to": "Project Manager Roles",
  "profile_url": "https://community.pmi.org/profile/tobylees"
}
```

### Get Combo Progress
```
GET /api/combo-progress/:userId/:combo

Example:
GET /api/combo-progress/josebaratopmp/Construction%7CFinance%7CMining
```

### Update Combo Progress
```
PUT /api/combo-progress
Content-Type: application/json

{
  "request_sending_user_id": "josebaratopmp",
  "industry_combo": "Construction|Finance|Mining",
  "visited_pages": [1, 2, 3, 5, 7]
}
```

### Get User Requests
```
GET /api/requests/:userId?status=sent|accepted|all

Example:
GET /api/requests/josebaratopmp?status=sent
```

### Mark Request as Accepted
```
PUT /api/requests/:requestId/accept
```

## 🗄️ Database Schema

### connection_requests
```sql
id                      SERIAL PRIMARY KEY
request_sending_user_id VARCHAR(255) NOT NULL
profile_name            VARCHAR(255) NOT NULL
company                 VARCHAR(255)
location                VARCHAR(255)
certifications          TEXT
open_to                 TEXT
profile_url             VARCHAR(500) UNIQUE
request_sent            BOOLEAN DEFAULT true
connection_accepted     BOOLEAN DEFAULT false
date_time_of_sending    TIMESTAMP NOT NULL
imported_at             TIMESTAMP DEFAULT NOW()
created_at              TIMESTAMP DEFAULT NOW()
updated_at              TIMESTAMP DEFAULT NOW()

INDEXES:
- idx_requests_user_sent (user_id, request_sent)
- idx_requests_url (profile_url)
- idx_requests_user_accepted (user_id, connection_accepted)
```

### combo_progress
```sql
id                      SERIAL PRIMARY KEY
request_sending_user_id VARCHAR(255) NOT NULL
industry_combo          VARCHAR(500) NOT NULL
visited_pages           JSONB DEFAULT '[]'  -- e.g., [1,2,5,7]
last_visited            TIMESTAMP
created_at              TIMESTAMP DEFAULT NOW()
updated_at              TIMESTAMP DEFAULT NOW()

UNIQUE(request_sending_user_id, industry_combo)
INDEX: idx_combo_progress_user (user_id)
```

## 📝 Excel Import Details

### Column Mapping
| Excel Column | Database Column | Required | Notes |
|---|---|---|---|
| Name | profile_name | ✓ | Full name of profile |
| Profile URL | profile_url | ✓ | Must be unique |
| Company | company | | Company/Industry name |
| Location | location | | Geographic location |
| Certifications | certifications | | Comma-separated |
| Open To | open_to | | Job preferences |
| Date | date_time_of_sending | | Parsed automatically |
| Timestamp | date_time_of_sending | | Overrides Date if present |

### Error Handling
- ✅ Duplicate URLs are merged (updated)
- ✅ Missing optional fields handled gracefully
- ✅ Invalid dates default to current timestamp
- ✅ Detailed error logs for each failed row

## 🧪 Testing the Import

### Sample Excel Data
Create a test file `profiles.xlsx`:

```
Date           | Name        | Company  | Location     | Certifications | Open To | Profile URL                    | Timestamp
2024-01-15     | John Smith  | XYZ Inc  | New York, NY | PMP, CAPM      | PM Role | https://pmi.org/john-smith     | 2024-01-15 10:30
2024-01-16     | Jane Doe    | ABC Corp | Boston, MA   | PMP            | Manager | https://pmi.org/jane-doe       | 2024-01-16 14:45
```

Then import:
```bash
npm run import ./profiles.xlsx testuser
```

## 🔧 Troubleshooting

### Connection Errors
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```
- Ensure PostgreSQL is running
- Check DATABASE_URL in .env
- Verify credentials

### Table Already Exists
Scripts use `CREATE TABLE IF NOT EXISTS` - safe to run multiple times

### Import Script Issues

**No profiles imported:**
- Verify Excel column headers match exactly
- Check that Profile Name and Profile URL are not empty

**Only some rows imported:**
- Check console output for specific row errors
- CSV may have formatting issues

## 📈 Usage in Extension

Extension will call these endpoints to:
1. **On start:** Check if profiles on current page already visited
2. **After request:** Log the request to database
3. **Page load:** Update combo progress with visited pages

See updated extension code for integration details.

## 🛠️ Next Steps

1. ✅ Set up PostgreSQL database
2. ✅ Configure .env with connection string
3. ✅ Run `npm install`
4. ✅ Run `npm run init-db`
5. ✅ Prepare Excel file and import data
6. ✅ Run `npm run dev` to start API server
7. ⏭️ Modify extension to call API endpoints
8. ⏭️ Deploy API to production server

---

**Questions?** Check the API endpoint examples or refer to specific error messages in the console.
