# PMI People Connection Automation Extension

A Chrome extension that automates sending connection requests on PMI.org's People Search, designed to help PMI members efficiently expand their professional network.

## Why This Automation is Needed

**The Manual Problem:**
- PMI.org has thousands of professionals across different industries
- Manually sending connection requests is extremely time-consuming
- Each request requires: navigating to profile → clicking Connect → writing personalized message → sending → going back → repeat
- Industry filters reset when you navigate away, making it hard to track progress
- No way to track who you've already contacted or which pages you've visited

**The Automated Solution:**
This extension automates the entire workflow while maintaining natural, human-like behavior with randomized delays and personalized messages. It tracks your progress daily, supports multiple industry combinations, and provides detailed analytics on your networking activity.

## Features

### Core Automation
- **Automated Profile Iteration** - Automatically visits and processes each profile on search results
- **Smart Connection Requests** - Detects connection status and only sends requests where appropriate
- **Personalized Messages** - Uses customizable template with recipient's name extracted from modal
- **Human-like Behavior** - Random delays (1-3 seconds) between actions to mimic natural usage
- **Auto-pagination** - Automatically moves to next page when current page is complete

### Smart Resume System
- **Industry Combination Tracking** - Tracks visited pages separately for each unique industry filter combination
  - Example: Pages visited with "Construction + Mining" filters are tracked independently from "IT + Healthcare"
- **Gap Detection** - Intelligently resumes from gaps in visited pages
  - If pages [1, 2, 5, 6] are visited, automation resumes at page 3
- **Date-based Organization** - Separate tracking for each day with automatic 30-day cleanup
- **Auto-navigation** - On start, automatically jumps to next unvisited page

### Daily Analytics & Reporting
- **Profile Visit Tracking** - Counts profiles visited by outcome (sent, already-requested, empty)
- **Detailed Person Records** - Captures and stores:
  - Name
  - Profile URL
  - Company/Industry
  - Location
  - Certifications
  - Open to (opportunities)
  - Timestamp
- **CSV Export** - One-click export of all connection requests with full profile data
- **30-day History** - Maintains analytics for the last 30 days

### User Experience
- **Start/Pause/Stop Controls** - Full control over automation with proper state management
- **Progress Tracking** - Visual progress bar showing requests sent vs target
- **Auto-scrolling** - Smoothly scrolls to keep current profile in view
- **Status Indicators** - Real-time status updates in popup
- **Request Counter** - Persistent counter that tracks total requests across sessions

### Safety Features
- **Skip Already Requested** - Detects existing connection requests and skips without delay
- **Empty Profile Handling** - Identifies profiles without Connect button and skips
- **Pause Functionality** - Can pause mid-automation and resume exactly where you left off
- **Error Handling** - Graceful error recovery with detailed console logging
- **404 Auto-Navigation** - Automatically detects broken links (404 pages) and moves back to search results
- **Manual Auth ID Fallback** - Professional prompt for User ID if automatic extraction fails

## Installation


1. **Download the Extension**
   - Clone or download this repository
   - Locate the extension folder at `c:\Users\Dell\Desktop\PMI_Extension`

2. **Load in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right)
   - Click "Load unpacked"
   - Select the `PMI_Extension` folder

3. **Verify Installation**
   - You should see "PMI Request Bot" in your extensions list
   - Click the extension icon to open the popup

## Usage

### Basic Workflow

1. **Navigate to PMI People Search**
   - Go to [https://community.pmi.org/network/members](https://community.pmi.org/network/members)
   - Sign in if needed

2. **Select Industry Filters** (Optional)
   - Click "Find new connections"
   - Select desired industries (e.g., Construction, Mining, IT)
   - The extension will remember which pages you've visited for this specific combination

3. **Set Target Count**
   - Open the extension popup
   - Set your target number of requests (default: 500)
   - Click "Start"

4. **Monitor Progress**
   - Watch the progress bar fill up
   - Current status shows what the bot is doing
   - Use Pause to temporarily stop, Resume to continue

5. **Export Analytics**
   - Click "Export CSV" to download your connection data
   - CSV includes all profile details captured during automation

### Smart Resume Examples

**Scenario 1: Same Day, Same Industries**
- Visit pages 1-5 with Construction + Mining filters
- Stop automation
- Restart → Automatically resumes at page 6

**Scenario 2: Different Industry Combinations**
- Visit pages 1-3 with Construction + Mining
- Stop and change filters to IT + Healthcare
- Start → Begins at page 1 (different combination)
- Switch back to Construction + Mining → Resumes at page 4

**Scenario 3: Gap Detection**
- Manually mark pages [1, 2, 5, 6] as visited in storage
- Start automation → Jumps to page 3 (first gap)

## Storage Structure

### Daily Progress
```javascript
dailyProgress: {
  "2026-02-05": {
    "Construction/Architecture/Engineering|Mining/Oil/Gas": {
      visitedPages: [1, 2, 3, 5],
      lastPage: 5,
      lastUpdated: "2026-02-05T10:30:00.000Z"
    },
    "IT/Software|Healthcare": {
      visitedPages: [1, 2],
      lastPage: 2,
      lastUpdated: "2026-02-05T11:00:00.000Z"
    }
  }
}
```

### Daily Analytics
```javascript
dailyAnalytics: {
  "2026-02-05": {
    profilesVisited: 15,
    requestsSent: 8,
    alreadyRequested: 5,
    emptyProfiles: 2,
    sentTo: [
      {
        name: "John Doe",
        profileUrl: "https://community.pmi.org/profile/...",
        company: "ABC Corp | Construction",
        location: "New York, USA",
        certifications: "PMP, PMI-ACP",
        openTo: "Job opportunities, Expertise requests",
        timestamp: "2026-02-05T10:15:00.000Z"
      }
      // ... more entries
    ],
    startTime: "2026-02-05T10:00:00.000Z",
    lastUpdated: "2026-02-05T10:30:00.000Z"
  }
}
```

## Technical Details

### Files
- **manifest.json** - Extension configuration and permissions
- **content.js** - Main automation logic and page interaction
- **popup.html** - Extension popup UI
- **popup.js** - Popup controls and state management
- **styles.css** - Popup styling

### Key Functions

**Automation Core:**
- `handlePeopleSearchAutomation()` - Main automation orchestrator
- `iterateProfiles()` - Loops through profiles on current page
- `handleProfileVisit()` - Processes individual profile pages
- `sendConnectionRequest()` - Sends connection request with personalized message
- `checkAndHandle404()` - Detects broken pages and navigates back
- `ensureAuthUserId()` - Unified helper to get User ID (Memory → Storage → Prompt)
- `showAuthIdPrompt()` - UI modal for manual User ID entry

**Smart Resume:**

- `getIndustryComboFromURL()` - Extracts industry filters from URL
- `getNextUnvisitedPage()` - Finds next unvisited page with gap detection
- `initDailyTracking()` - Initializes tracking for current combo
- `markPageAsVisited()` - Marks page as visited for current combo

**Analytics:**
- `initDailyAnalytics()` - Initializes analytics for the day
- `trackProfileVisit()` - Tracks profile visit by outcome
- `trackRequestSent()` - Captures full profile details when request sent
- `exportAnalyticsToCSV()` - Exports analytics data to CSV file

### Permissions Required
- `storage` - Save progress and analytics data
- `activeTab` - Interact with current PMI.org tab
- Host permission for `https://community.pmi.org/*`

## Console Logs

When running, you'll see detailed logs in the browser console (F12):

```
=== PEOPLE SEARCH AUTOMATION STARTED ===
Initializing tracking for combo: "Construction/Architecture/Engineering|Mining/Oil/Gas"
🔍 Checking for next unvisited page - combo: "...", current page: 5
📋 Visited pages for this combo: [1, 2, 3, 4]
✓ Current page 5 is next unvisited - continuing...

=== HANDLING PROFILE VISIT ===
📊 Extracting profile details from page...
Extracted profile data:
  Name: John Doe
  Company/Industry: ABC Corp | Construction
  Location: New York, USA
  Certifications: PMP
  Open To: Job opportunities

✅ Connection request sent! Total requests: 1
✓ Marked page 1 as visited for combo: Construction|Mining
```

## Customization

### Modify Connection Message Template
Edit the message in `content.js` around line 690:
```javascript
const message = `Hi ${recipientName}, I'd like to connect with you...`;
```

### Change Industry Filters
Edit line 474 in `content.js`:
```javascript
await selectIndustries(["Mining/Oil/Gas", "Construction/Architecture/Engineering"], delayMs);
```

### Adjust Random Delays
Modify `getRandomDelay()` function in `content.js`:
```javascript
function getRandomDelay() {
  return Math.floor(Math.random() * 2000) + 1000; // 1-3 seconds
}
```

## Phase 3: PostgreSQL Backend Migration (February 2026)

Major architecture update moving from Chrome LocalStorage to a persistent PostgreSQL backend with API integration.

### What Changed

#### 1. Database Infrastructure
- **PostgreSQL Database**: Added persistent storage at `postgresql://postgres:radha@localhost:6739/PMPeople-Request-Sending`
- **Schema**: Three main tables:
  - `connection_requests` - Tracks all profile interactions (6400+ records)
  - `combo_progress` - Tracks visited pages per industry combination
  - `daily_analytics` - Analytics snapshots per day

#### 2. New `connection_requests` Table Columns
| Column | Type | Purpose |
|--------|------|---------|
| `id` | SERIAL PRIMARY KEY | Unique identifier |
| `request_sending_user_id` | VARCHAR | PMI username (auto-extracted from notification link) |
| `profile_name` | VARCHAR | Full name of connected person |
| `company` | VARCHAR | Company/Industry information |
| `location` | VARCHAR | Location from profile |
| `certifications` | TEXT | Certifications listed |
| `open_to` | TEXT | Opportunity preferences |
| `profile_url` | VARCHAR UNIQUE | Direct link to profile |
| `request_sent` | BOOLEAN | Whether connection was sent |
| `connection_accepted` | BOOLEAN | Whether person accepted connection |
| **`sent_earlier`** | **BOOLEAN** | **Distinguishes request age** |
| `date_time_of_sending` | TIMESTAMP | When request sent |
| `created_at` / `updated_at` | TIMESTAMP | Record timestamps |

#### 3. The `sent_earlier` Field Explained

This critical field tracks whether a connection request was fresh (today) or historical:

- **`sent_earlier = false`** (6,244 records)
  - Fresh requests sent TODAY via the automation
  - Only set when user clicks Connect button in current session
  - Used for daily statistics to get accurate "requests sent today" count
  - These are new outreach attempts

- **`sent_earlier = true`** (156 records)
  - Everything else (imported, past requests, already connected)
  - Set for: connection-requested status, accepted connections, empty profiles
  - Used to distinguish historical data from today's activity
  - Prevents double-counting stats

**Why This Matters:**
Without this field, daily stats would count both old historical requests AND today's fresh requests, making it impossible to know actual daily activity. With `sent_earlier`, daily statistics can accurately show only today's new outreach.

#### 4. Connection Status Detection

The extension now detects and logs **4 profile states**:

1. **Already Connected** - `[data-testid="connected"]` element found
   - Logs with `sent_earlier = true`, updates `connection_accepted = true`
   
2. **Connection Requested** - `[data-testid="connection-requested"]` element found
   - Logs with `sent_earlier = true`, request already sent
   
3. **Ready to Connect** - "Connect" button available
   - Automation sends request via `sendConnectionRequest()`
   - Logs with `sent_earlier = false` (fresh request TODAY)
   
4. **Empty Profile** - No button or pending status
   - Logs profile data with `sent_earlier = true`

#### 5. Express.js API Server
**Location**: `server.js` - Runs on `http://localhost:3000`

**Endpoints**:
```
GET  /health
POST /api/requests                      (Log new request)
POST /api/check-profiles               (Check which profiles visited)
POST /api/update-connection-accepted    (Mark profile as connected)
GET  /api/combo-progress/:userId/:combo
PUT  /api/combo-progress               (Track visited pages)
GET  /api/requests/:userId             (Retrieve user's requests)
PUT  /api/requests/:requestId/accept   (Accept connection)
```

#### 6. Auto-extracted User ID

The extension automatically extracts `authUserid` from the PMI notification banner:
```javascript
// Pattern: https://community.pmi.org/profile/USERNAME/tab=connections
const match = href.match(/\/profile\/([^\/]+)/);
authUserid = match[1]; // e.g., "josebaratopmp"
```

Falls back to Chrome `storage.local` if notification unavailable.

#### 7. Smart Skip Logic (3 Cases)

**Before visiting a page:**
1. **Case 1: All profiles visited** → Skip entire page, move to next
2. **Case 2: Page visited, but new profiles available** → Visit only new profiles
3. **Case 3: Page not visited** → Visit all profiles

Prevents re-processing already-visited profiles, saving significant time.

#### 8. API Manager with Fallback

`api-manager.js` handles all backend communication:
- Attempts PostgreSQL storage via API
- Falls back to Chrome `localStorage` if API unavailable
- 5-second timeout to prevent extension freezes
- Full debug logging available (set `DEBUG_API = true`)

### Files Modified/Created

**New Files:**
- `server.js` - Express API server with PostgreSQL integration
- `init-database.js` - Database schema initialization
- `api-manager.js` - Client-side API wrapper with localStorage fallback
- `add-sent-earlier-column.js` - Migration script for sent_earlier field
- `.env` - Database connection credentials (local development)

**Modified Files:**
- `content.js` - Integrated with API, auto-extract authUserid, added 4-state detection
- `manifest.json` - Updated to ES modules, added api-manager.js dependency
- `popup.js` - API integration for analytics display

### Database Data

**Current State (6,400 records for user: josebaratopmp)**
- First 6,244 records: `sent_earlier = false` (fresh/today)
- Last 156 records: `sent_earlier = true` (historical)

#### 9. Database Integrity Fix (March 2026)
To prevent record collisions when multiple users visit the same profiles, the database uses a composite unique constraint on `(profile_url, request_sending_user_id)`.

**Schema Update:**
```sql
CREATE UNIQUE INDEX unique_profile_user 
ON connection_requests (profile_url, request_sending_user_id);
```

**Upsert Logic:**
The API server uses `ON CONFLICT (profile_url, request_sending_user_id) DO UPDATE` to ensure stats are updated for the correct user-profile pair without creating duplicates.

**Migration Path:**

```bash
# Start server
npm start

# Initialize database (one-time)
node init-database.js

# Import test data
npm run import db_1.xlsx josebaratopmp

# Apply sent_earlier field
node add-sent-earlier-column.js
```

### Testing the Integration

1. **Check API health:**
   ```bash
   curl http://localhost:3000/health
   ```

2. **Verify database:**
   ```bash
   npm run test-db
   ```

3. **Monitor API calls:**
   Enable `DEBUG_API = true` in `api-manager.js` and check browser console

4. **Check profile detection:**
   Visit a profile manually and verify console logs show detected state

### Benefits of PostgreSQL Backend

✅ **Persistent Data** - No more lost data when Chrome resets  
✅ **Cross-device** - Access same data from any device  
✅ **Better Reporting** - Accurate daily/weekly/monthly statistics  
✅ **Data Integrity** - Database constraints prevent corruption  
✅ **Scalability** - Ready for multiple users/profiles  
✅ **Accurate Counting** - `sent_earlier` field prevents double-counting  
✅ **Fallback Support** - Works offline via localStorage if database down  

### Known Limitations

- Requires Node.js and PostgreSQL running locally for full functionality
- API endpoint is hardcoded to `http://localhost:3000` (update for production)
- Database credentials in `.env` file (security: use environment variables in production)
- First 6,244 records marked fresh (one-time import, reset `sent_earlier` as real data comes in)

## Future Enhancements

- [ ] Add UI to display current industry combo being tracked
- [ ] Show visited pages list in popup
- [ ] Progress dashboard with daily/weekly statistics
- [ ] Export options (JSON, Excel)
- [ ] Multiple message templates with rotation
- [ ] Configurable delay ranges
- [ ] Notification when target reached
- [ ] Filter by location, certifications, etc.

## Troubleshooting

**Extension not working:**
- Check if you're logged into PMI.org
- Verify you're on the People Search page
- Reload the extension from `chrome://extensions/`

**Requests not being sent:**
- Check browser console (F12) for errors
- Verify the Connect button selector is still valid
- Ensure you haven't hit PMI's daily limit

**Smart resume not working:**
- Check Extension Storage (DevTools → Application → Storage)
- Look for `dailyProgress` key with nested combo structure
- Verify industry combo is being extracted correctly (check console logs)

**Analytics data missing:**
- Race condition was fixed on 2026-02-05
- Ensure you reloaded the extension after the fix
- Check for `✅ Saved! sentTo count: X` message in console

## Contributing

This is a personal automation tool. If you find bugs or have suggestions:
1. Document the issue with console logs
2. Note the specific page/URL where the issue occurred
3. Check if selectors have changed on PMI.org

## Disclaimer

This extension is for personal use to streamline networking on PMI.org. Please use responsibly:
- Respect PMI's terms of service
- Don't send spam or generic messages
- Be mindful of rate limits
- Personalize your connection message template
- Only connect with people relevant to your network

**v3.0** (2026-03-03)
- **404 Page Handling**: Automatic detection and back-navigation for broken profile links
- **Manual Auth ID Prompt**: Professional UI fallback for User ID collection ("Fixes it forever")
- **Unified Auth Logic**: Shared validation across search and profile pages
- **DB Integrity**: Composite unique constraint on `(profile_url, request_sending_user_id)`

**v2.0** (2026-02-05)
- Added smart resume with industry combination tracking
- Implemented analytics with CSV export
- Fixed race condition in storage
- Added gap detection in visited pages

**v1.0** (2026-02-04)
- Initial release
- Basic automation with randomized delays
- Start/Pause/Stop controls
- Daily page tracking
- Auto-scrolling

