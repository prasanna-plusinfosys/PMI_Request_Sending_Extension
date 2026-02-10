// ========== ROLE-BASED MESSAGE TEMPLATES ==========
// Each key represents a role pattern to match against the profile's title.
// The [Name] placeholder will be replaced with the recipient's actual name.
// If no role matches, the "default" message is used.

const ROLE_MESSAGES = {
    "Project Manager": "Dear [Name],\n\nGreat to connect. I lead PMPeople—an AI-enabled EPPM platform aligned with all 40 PMI processes to simplify delivery across schedule, cost, risk, and scope. As a PM, it may help streamline execution. Happy to exchange insights. Regards, Jose https://www.pmpeople.ai/",
    "Functional Manager": "Dear [Name],\n\nI lead PMPeople, an AI-driven EPPM platform aligning all PMI processes to improve cross-functional planning, visibility, and control. It helps functional leaders support projects with better data and governance. Open to connect. Regards, Jose https://www.pmpeople.ai/",
    "Director of PM/PMO": "Dear [Name],\n\nI lead PMPeople—an AI-enabled EPPM platform aligned with all 40 PMI processes, built to strengthen PMO governance, portfolio visibility, and delivery consistency. Would value your perspective and explore synergies. Regards, Jose https://www.pmpeople.ai/",
    "PMO": "Dear [Name],\n\nI lead PMPeople, an AI-enabled EPPM platform aligned with PMI standards to help PMOs improve governance, reporting, and portfolio oversight. Thought it may align with your work. Happy to connect. Regards, Jose https://www.pmpeople.ai/",
    "Business Manager/Project Manager": "Dear [Name],\n\nI lead PMPeople—an AI-enabled EPPM platform aligning PMI processes to connect business goals with project execution. It helps managers balance delivery, cost, and value. Open to exchanging ideas. Regards, Jose https://www.pmpeople.ai/",
    "Portfolio Manager": "Dear [Name],\n\nI lead PMPeople, an AI-enabled EPPM platform aligned with PMI processes to support portfolio prioritization, risk visibility, and value realization. Thought it may be relevant to your portfolio work. Regards, Jose https://www.pmpeople.ai/",
    "PM I": "Dear [Name],\n\nI lead PMPeople—an AI-enabled EPPM platform aligned with PMI processes, designed to support growing PMs with structured planning, tracking, and learning. Thought it could be useful. Happy to connect. Regards, Jose https://www.pmpeople.ai/",
    "PM II": "Dear [Name],\n\nI lead PMPeople, an AI-driven EPPM platform aligned with all PMI processes to help PMs scale delivery, manage risk, and improve outcomes. Would be glad to connect and share insights. Regards, Jose https://www.pmpeople.ai/",
    "PM III": "Dear [Name],\n\nI lead PMPeople—an AI-enabled EPPM platform aligned with PMI standards to support complex project delivery, risk control, and governance. Your experience stood out; open to connect. Regards, Jose https://www.pmpeople.ai/",
    "PM Specialist": "Dear [Name],\n\nI lead PMPeople, an AI-enabled EPPM platform aligned with all PMI processes to support specialized PM roles across planning, risk, cost, and control. Thought it may align with your focus. Regards, Jose https://www.pmpeople.ai/",
    "Project Leader": "Dear [Name],\n\nI lead PMPeople—an AI-driven EPPM platform aligned with PMI processes to help project leaders drive clarity, accountability, and results. Would be glad to exchange perspectives. Regards, Jose https://www.pmpeople.ai/",
    "Planning Engineer": "Dear [Name],\n\nI lead PMPeople, an AI-enabled EPPM platform aligned with PMI processes, with strong focus on planning, scheduling, and control. Thought it could complement your planning work. Regards, Jose https://www.pmpeople.ai/",
    "PM Consultant": "Dear [Name],\n\nI lead PMPeople—an AI-enabled EPPM platform aligned with PMI standards that consultants can leverage to improve client delivery, governance, and insights. Open to connect and explore fit. Regards, Jose https://www.pmpeople.ai/",
    "Program Manager": "Dear [Name],\n\nI lead PMPeople, an AI-driven EPPM platform aligned with PMI processes to help manage interdependencies, risks, and value across programs. Thought it may be relevant. Regards, Jose https://www.pmpeople.ai/",
    "PMP": "Dear [Name],\n\nI lead PMPeople—an AI-enabled EPPM platform aligned with all 40 PMI processes. As a PMP, you may find it useful for structured delivery, governance, and insights. Happy to connect. Regards, Jose https://www.pmpeople.ai/",
    "Project Director": "Dear [Name],\n\nI lead PMPeople, an AI-enabled EPPM platform aligned with PMI standards to support enterprise-scale delivery, governance, and strategic alignment. Would value your perspective. Regards, Jose https://www.pmpeople.ai/",
    "CEO": "Dear [Name],\n\nI lead PMPeople—an AI-enabled EPPM platform aligned with PMI processes, built to give leadership visibility into execution, risk, and value delivery. Thought it may of interest. Regards, Jose https://www.pmpeople.ai/",
    "default": "Dear [Name],\n\nGreat to connect. I lead PMPeople, an AI-enabled EPPM platform aligning with all 40 PMI processes (schedule, cost, scope, resources, risk, etc.). As a PMP, you may find it valuable. I'd be glad to learn about your PM interests. Regards, Jose https://www.pmpeople.ai/"
};

// Match the profile role/title against ROLE_MESSAGES keys.
// Uses case-insensitive matching with word boundary awareness.
// Returns the message template string with [Name] placeholder.
function getMessageForRole(profileTitle) {
    if (!profileTitle || profileTitle.trim() === '') {
        debugLog("No profile title found - using default message");
        return ROLE_MESSAGES["default"];
    }

    const titleLower = profileTitle.toLowerCase().trim();
    debugLog(`🎯 Matching role: "${profileTitle}"`);

    // Priority 1: Exact match (case-insensitive)
    for (const [role, message] of Object.entries(ROLE_MESSAGES)) {
        if (role === "default") continue;
        if (titleLower === role.toLowerCase()) {
            debugLog(`✓ Exact match: "${role}"`);
            return message;
        }
    }

    // Priority 2: Title contains the role key (case-insensitive)
    // Sort keys by length descending to match more specific roles first
    // e.g. "Business Manager/Project Manager" should match before "Project Manager"
    const sortedRoles = Object.keys(ROLE_MESSAGES)
        .filter(r => r !== "default")
        .sort((a, b) => b.length - a.length);

    for (const role of sortedRoles) {
        const roleLower = role.toLowerCase();
        if (titleLower.includes(roleLower)) {
            debugLog(`✓ Contains match: "${role}" found in "${profileTitle}"`);
            return ROLE_MESSAGES[role];
        }
    }

    // Priority 3: Role key words found in title (partial word matching)
    // Split role keys into significant words and check if title contains them
    for (const role of sortedRoles) {
        // Split role into words, ignoring small words and special chars
        const roleWords = role.toLowerCase()
            .replace(/[\/\-]/g, ' ')  // Replace / and - with space
            .split(/\s+/)
            .filter(w => w.length > 2);  // Ignore tiny words like "of", "PM"

        if (roleWords.length === 0) continue;

        // Check if ALL significant words from the role appear in the title
        const allWordsMatch = roleWords.every(word => titleLower.includes(word));
        if (allWordsMatch && roleWords.length >= 2) {
            debugLog(`✓ Word match: all words of "${role}" found in "${profileTitle}"`);
            return ROLE_MESSAGES[role];
        }
    }

    // Priority 4: Check for common abbreviations and variations
    const abbreviationMap = {
        "pmo": "PMO",
        "pmp": "PMP",
        "ceo": "CEO",
        "project mgr": "Project Manager",
        "proj manager": "Project Manager",
        "program mgr": "Program Manager",
        "prog manager": "Program Manager",
        "portfolio mgr": "Portfolio Manager",
        "sr project manager": "PM III",
        "senior project manager": "PM III",
        "junior project manager": "PM I",
        "jr project manager": "PM I",
        "lead project manager": "Project Leader",
        "project management consultant": "PM Consultant",
        "project management specialist": "PM Specialist",
        "project management director": "Project Director",
        "director of projects": "Project Director",
        "vp of project management": "Project Director",
        "head of pmo": "Director of PM/PMO",
        "director pmo": "Director of PM/PMO",
    };

    for (const [abbrev, roleKey] of Object.entries(abbreviationMap)) {
        if (titleLower.includes(abbrev)) {
            debugLog(`✓ Abbreviation match: "${abbrev}" → "${roleKey}" for "${profileTitle}"`);
            return ROLE_MESSAGES[roleKey];
        }
    }

    // No match found - use default
    debugLog(`ℹ️ No role match for "${profileTitle}" - using default message`);
    return ROLE_MESSAGES["default"];
}
