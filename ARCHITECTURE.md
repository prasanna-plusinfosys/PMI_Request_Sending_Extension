# System Architecture & Data Flow

## Current Architecture (Chrome Local Storage)

```
┌─────────────────────────────────────────────────────────────┐
│                    Chrome Extension                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              content.js & popup.js                   │   │
│  └──────────────────────┬───────────────────────────────┘   │
│                         │                                     │
│                    Read/Write                               │
│                         │                                     │
│                         ▼                                     │
│  ┌──────────────────────────────────────────────────────┐   │
│  │           Chrome Local Storage API                   │   │
│  │  - comboProgress {}                                  │   │
│  │  - dailyAnalytics {}                                │   │
│  │  - requestCount                                      │   │
│  │  - automationState                                   │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘

❌ Issues:
  - Not reliable across browser sessions
  - Limited storage space (10MB)
  - No persistent data after uninstall
  - No cross-device sync
```

---

## New Architecture (PostgreSQL + API)

```
┌────────────────────────────────────────────────────────────────┐
│                    Chrome Extension                            │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  content.js & popup.js (Modified)                       │  │
│  │  - HTTP requests to API instead of localStorage         │  │
│  │  - ✅ Checks if profiles visited via API               │  │
│  │  - ✅ Logs requests to API                             │  │
│  │  - ✅ Syncs combo_progress with API                    │  │
│  └────────┬─────────────────────────────────────────────────┘  │
│           │                                                      │
│      HTTP │ (Axios/Fetch)                                      │
│           │                                                      │
│           ▼                                                      │
│   http://localhost:3000                                        │
│   (or production URL)                                          │
└────────────────────────────────────────────────────────────────┘
           │
           │ (Network)
           │
           ▼
┌────────────────────────────────────────────────────────────────┐
│                   Express API Server                           │
│  (server.js on Node.js)                                        │
│                                                                │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  7 API Endpoints:                                        │  │
│  │  - POST   /api/requests                                 │  │
│  │  - POST   /api/check-profiles                           │  │
│  │  - GET    /api/combo-progress/:userId/:combo            │  │
│  │  - PUT    /api/combo-progress                           │  │
│  │  - GET    /api/requests/:userId                         │  │
│  │  - PUT    /api/requests/:id/accept                      │  │
│  │  - GET    /health                                       │  │
│  └────────┬────────────────────────────────────────────────┘  │
│           │                                                     │
│      SQL  │ (pg client)                                       │
│           │                                                     │
│           ▼                                                     │
│   ┌─────────────────────────────────────────────────────────┐  │
│   │     PostgreSQL Database                                 │  │
│   │  Tables:                                                │  │
│   │  - connection_requests (500k+ profiles)                │  │
│   │  - combo_progress (visited pages tracking)             │  │
│   │  - daily_analytics (optional statistics)               │  │
│   │  - Indexes for fast lookups                            │  │
│   └─────────────────────────────────────────────────────────┘  │
│                                                                │
└────────────────────────────────────────────────────────────────┘

✅ Advantages:
  - Reliable persistent storage
  - Unlimited data
  - Cross-device sync possible
  - Fast queries with indexes
  - Easy backups & monitoring
  - Scalable to millions of profiles
```

---

## Data Flow: Profile Processing

### Step 1: Extension Opens on PMI.org
```
┌─────────────────┐
│ Extension Start │
└────────┬────────┘
         │
         ▼
    Get current page:
    "peopleSearch?filters[Construction|Finance|Mining]"
         │
         ▼
    Extract combo: "Construction|Finance|Mining"
    Extract page: 2
         │
         ▼
    GET /api/combo-progress/josebaratopmp/Construction%7CFinance%7CMining
         │
         ├─→ Response: visited_pages: [1, 5]
         │
         ▼
    Page 2 not in visited_pages → CONTINUE
```

### Step 2: Process Profiles on Current Page
```
Page shows 10 profiles:
[Profile_1, Profile_2, ..., Profile_10]
         │
         ▼
    Extract profile URLs
    POST /api/check-profiles
    {
      "request_sending_user_id": "josebaratopmp",
      "profile_urls": [
        "https://pmi.org/user1",
        "https://pmi.org/user2",
        ...
      ]
    }
         │
         ├─→ Response: {
         │      visited: ["https://pmi.org/user3", "https://pmi.org/user7"],
         │      unvisited: ["https://pmi.org/user1", "https://pmi.org/user2", ...],
         │      count: { visited: 2, unvisited: 8 }
         │    }
         │
         ▼
    Skip visited profiles (user3, user7)
    Process 8 unvisited profiles
```

### Step 3: Send Request & Log to Database
```
For each unvisited profile:
┌───────────────────┐
│ Open profile page │
└────────┬──────────┘
         │
         ▼
    Extract profile details:
    - Name: "John Smith"
    - Company: "ABC Corp"
    - Location: "New York, NY"
    - Certifications: "PMP"
    - Open To: "PM Roles"
         │
         ▼
    Send connection request manually
    (Wait for modal, fill message, send)
         │
         ▼
    POST /api/requests
    {
      "request_sending_user_id": "josebaratopmp",
      "profile_name": "John Smith",
      "company": "ABC Corp",
      "location": "New York, NY",
      "certifications": "PMP",
      "open_to": "PM Roles",
      "profile_url": "https://pmi.org/johnsmith"
    }
         │
         ├─→ Response: { success: true, id: 12345 }
         │
         ▼
    Database Record Created:
    ┌────────────────────────────────────────┐
    │ id: 12345                              │
    │ request_sending_user_id: josebaratopmp│
    │ profile_name: John Smith               │
    │ company: ABC Corp                      │
    │ location: New York, NY                 │
    │ certifications: PMP                    │
    │ open_to: PM Roles                      │
    │ profile_url: https://pmi.org/johnsmith │
    │ request_sent: true                     │
    │ connection_accepted: false             │
    │ date_time_of_sending: 2024-02-25 14:30│
    │ created_at: 2024-02-25 14:30           │
    └────────────────────────────────────────┘
```

### Step 4: Page Complete - Update Combo Progress
```
All profiles on page 2 processed
         │
         ▼
    PUT /api/combo-progress
    {
      "request_sending_user_id": "josebaratopmp",
      "industry_combo": "Construction|Finance|Mining",
      "visited_pages": [1, 2, 5]  // Added page 2
    }
         │
         ├─→ Database Updated
         │
         ▼
    Next time this combo is accessed:
    GET /api/combo-progress/:userId/:combo
    → Returns: [1, 2, 5]
    → Knows to skip these pages!
```

---

## Import From Excel

```
┌──────────────────────┐
│  Excel File          │
│  profiles.xlsx       │
│                      │
│  500 rows of data:   │
│  - Name              │
│  - Company           │
│  - Location          │
│  - Certifications    │
│  - Profile URL       │
│  - Date              │
└──────────┬───────────┘
           │
      npm run import ./profiles.xlsx josebaratopmp
           │
           ▼
┌──────────────────────────────────────────────────┐
│  import-excel.js                                 │
│  - Reads Excel file                              │
│  - Validates each row                            │
│  - Maps columns to database fields               │
│  - Handles duplicates (ON CONFLICT UPDATE)       │
│  - Reports progress & summary                    │
└──────────┬───────────────────────────────────────┘
           │
           ▼
    INSERT into connection_requests
    (request_sending_user_id, profile_name, company, ...)
    ON CONFLICT (profile_url) DO UPDATE...
           │
           ▼
┌──────────────────────────────────────────────────┐
│  PostgreSQL                                      │
│  connection_requests table                       │
│  - 500 rows inserted for user                    │
│  - Indexed by profile_url                        │
│  - Ready for fast queries                        │
└──────────────────────────────────────────────────┘
```

---

## Query Performance

### Old Way (Chrome Storage)
```
Get combo progress:        ⚡ O(1)   Instant
Check 10 profiles:         ❌ N/A    Not tracked per URL
Find next unvisited page:  🔍 O(n)   Linear scan
                           
⚠️ Limited by local storage (10MB limit)
⚠️ Not searchable by profile URL
```

### New Way (PostgreSQL with Indexes)
```
Get combo progress:        ⚡ O(log n)  < 1ms
  - Index: (user_id, industry_combo)

Check 10 profiles:         ⚡ O(log n)  ~10ms
  - Query: WHERE profile_url IN (...)
  - Index: (profile_url)
  
Find if page visited:      ⚡ O(1)      < 1ms
  - Direct lookup by combo
  
✅ Unlimited storage
✅ Multiple users
✅ Analytics & reporting
✅ Backups & recovery
```

---

## Data Volume Example

```
Scenario: Processing 500 profiles across 3 industry combos (5 pages each)

Old System (Chrome Storage):
- comboProgress size: ~2KB
- dailyAnalytics size: ~5KB
- Total in localStorage: ~7KB (out of 10MB limit)

New System (PostgreSQL):
- connection_requests: 500 rows × ~500 bytes = 250KB
- combo_progress: 3 rows × 1KB = 3KB
- Total: ~253KB (unlimited growth)
- Queries: < 10ms avg
- Can handle 1M+ profiles with same performance
```

---

## Next Phase: Extension Integration

Current extension changes needed:

```javascript
// OLD - Chrome Storage
chrome.storage.local.get(['comboProgress'], (result) => {
  const progress = result.comboProgress;
});

// NEW - API Call
fetch('http://localhost:3000/api/combo-progress/userId/combo')
  .then(r => r.json())
  .then(data => {
    const progress = data.visited_pages;
  });
```

Details in Phase 2 implementation document.

---

## Deployment Targets

### Development
```
Database: localhost:5432 (local PostgreSQL)
API: http://localhost:3000 (local Node.js)
Extension: points to localhost
```

### Production
```
Database: Cloud PostgreSQL (Render, AWS RDS, etc.)
API: Deployed on cloud (Railway, Heroku, AWS Lambda, etc.)
Extension: points to production URL
```

More deployment details coming in Phase 2!
