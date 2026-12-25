import { normalizeProblemUrl } from './url.js';
import { toISTDateKey } from './time.js';

const LEETCODE_GRAPHQL = 'https://leetcode.com/graphql';
const CODEFORCES_API = 'https://codeforces.com/api';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function mapCodeforcesRatingToDifficulty(rating) {
  if (!rating) return 'MEDIUM';
  if (rating <= 1200) return 'EASY';
  if (rating <= 1700) return 'MEDIUM';
  return 'HARD';
}

// ==========================================
// 1. LeetCode GraphQL Fetchers
// ==========================================
async function leetcodeQuery(query, variables) {
  const res = await fetch(LEETCODE_GRAPHQL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Referer: 'https://leetcode.com',
      'User-Agent': 'Mozilla/5.0 (Project-Tracker)',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`LeetCode HTTP ${res.status}`);
  const data = await res.json();
  if (data.errors) throw new Error(data.errors[0]?.message || 'LeetCode GraphQL error');
  return data.data;
}

export async function fetchLeetCodeProfile(username) {
  const query = `
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        username
        profile { ranking }
        submitStats: submitStatsGlobal {
          acSubmissionNum { difficulty count }
        }
      }
    }
  `;
  const data = await leetcodeQuery(query, { username });
  if (!data?.matchedUser) return null;

  const stats = {};
  for (const row of data.matchedUser.submitStats?.acSubmissionNum || []) {
    stats[row.difficulty] = row.count;
  }

  return {
    username: data.matchedUser.username,
    ranking: data.matchedUser.profile?.ranking || null,
    solved: {
      ALL: stats.All || 0,
      EASY: stats.Easy || 0,
      MEDIUM: stats.Medium || 0,
      HARD: stats.Hard || 0,
    },
  };
}

export async function fetchLeetCodeQuestionDetails(titleSlug) {
  const query = `
    query questionData($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        questionFrontendId
        title
        difficulty
        topicTags { name }
      }
    }
  `;
  const data = await leetcodeQuery(query, { titleSlug });
  const q = data?.question;
  if (!q) return null;

  return {
    id: q.questionFrontendId,
    title: q.title,
    difficulty: String(q.difficulty || 'MEDIUM').toUpperCase(),
    topics: (q.topicTags || []).map((t) => t.name),
  };
}

export async function fetchLeetCodeRecentAccepted(username, limit = 20) {
  const query = `
    query recentAcSubmissions($username: String!, $limit: Int!) {
      recentAcSubmissionList(username: $username, limit: $limit) {
        id
        title
        titleSlug
        timestamp
      }
    }
  `;
  const data = await leetcodeQuery(query, { username, limit });
  const list = data?.recentAcSubmissionList || [];

  const todayKey = toISTDateKey();
  const seenSlugs = new Set();
  const results = [];

  for (const sub of list) {
    if (seenSlugs.has(sub.titleSlug)) continue;
    seenSlugs.add(sub.titleSlug);

    const solvedAt = new Date(Number(sub.timestamp) * 1000).toISOString();
    const solvedDateIST = toISTDateKey(solvedAt);

    // Fetch details only for recent / today's submissions to stay polite
    if (solvedDateIST !== todayKey) continue;

    let details = null;
    try {
      details = await fetchLeetCodeQuestionDetails(sub.titleSlug);
      await sleep(300);
    } catch {
      details = null;
    }

    const url = `https://leetcode.com/problems/${sub.titleSlug}/`;
    results.push({
      platform: 'LEETCODE',
      title: details?.title || sub.title,
      url,
      normalizedUrl: normalizeProblemUrl(url),
      difficulty: details?.difficulty || 'MEDIUM',
      topics: details?.topics || ['LeetCode'],
      solvedAt,
      notes: 'Auto-synced from LeetCode',
    });
  }

  return results;
}

// ==========================================
// 2. Codeforces Official REST API Fetchers
// ==========================================
export async function fetchCodeforcesProfile(handle) {
  const res = await fetch(
    `${CODEFORCES_API}/user.info?handles=${encodeURIComponent(handle)}`,
    { signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) throw new Error(`Codeforces HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== 'OK' || !data.result?.length) return null;

  const u = data.result[0];
  return {
    handle: u.handle,
    rating: u.rating || 0,
    maxRating: u.maxRating || 0,
    rank: u.rank || 'unrated',
    maxRank: u.maxRank || 'unrated',
  };
}

export async function fetchCodeforcesRecentAccepted(handle, count = 30) {
  const res = await fetch(
    `${CODEFORCES_API}/user.status?handle=${encodeURIComponent(handle)}&from=1&count=${count}`,
    { signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) throw new Error(`Codeforces HTTP ${res.status}`);
  const data = await res.json();
  if (data.status !== 'OK') return [];

  const todayKey = toISTDateKey();
  const seenUrls = new Set();
  const results = [];

  for (const sub of data.result || []) {
    if (sub.verdict !== 'OK' || !sub.problem?.contestId) continue;

    const solvedAt = new Date(sub.creationTimeSeconds * 1000).toISOString();
    if (toISTDateKey(solvedAt) !== todayKey) continue;

    const url = `https://codeforces.com/problemset/problem/${sub.problem.contestId}/${sub.problem.index}`;
    const normalizedUrl = normalizeProblemUrl(url);
    if (seenUrls.has(normalizedUrl)) continue;
    seenUrls.add(normalizedUrl);

    results.push({
      platform: 'CODEFORCES',
      title: `${sub.problem.index}. ${sub.problem.name}`,
      url,
      normalizedUrl,
      difficulty: mapCodeforcesRatingToDifficulty(sub.problem.rating),
      topics: sub.problem.tags?.length ? sub.problem.tags : ['Codeforces'],
      solvedAt,
      notes: sub.problem.rating
        ? `Auto-synced from Codeforces (Rating: ${sub.problem.rating})`
        : 'Auto-synced from Codeforces',
    });
  }

  return results;
}

// ==========================================
// 3. Unified DB Sync Helper (reused by API + Cron)
// ==========================================
export async function syncUserCodingPlatforms(db, user) {
  const summary = {
    leetcodeAdded: 0,
    codeforcesAdded: 0,
    leetcodeProfile: null,
    codeforcesProfile: null,
    errors: [],
  };

  const todayKey = toISTDateKey();

  const insertIfMissing = (item) => {
    const exists = db
      .prepare(
        `SELECT id, solved_at FROM coding_problems WHERE user_id = ? AND normalized_url = ? ORDER BY solved_at DESC LIMIT 1`
      )
      .get(user.id, item.normalizedUrl);

    if (exists && toISTDateKey(exists.solved_at) === todayKey) {
      return false; // Already logged today
    }

    db.prepare(`
      INSERT INTO coding_problems (user_id, title, url, normalized_url, difficulty, topics, solved_at, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      user.id,
      item.title,
      item.url,
      item.normalizedUrl,
      item.difficulty,
      JSON.stringify(item.topics),
      item.solvedAt,
      item.notes
    );
    return true;
  };

  if (user.leetcode_username) {
    try {
      summary.leetcodeProfile = await fetchLeetCodeProfile(user.leetcode_username);
      const recent = await fetchLeetCodeRecentAccepted(user.leetcode_username);
      for (const item of recent) {
        if (insertIfMissing(item)) summary.leetcodeAdded += 1;
      }
    } catch (err) {
      summary.errors.push(`LeetCode: ${err.message}`);
    }
  }

  if (user.codeforces_handle) {
    try {
      await sleep(1000); // Stay well under Codeforces 1 req / 2s limit
      summary.codeforcesProfile = await fetchCodeforcesProfile(user.codeforces_handle);
      await sleep(2000);
      const recent = await fetchCodeforcesRecentAccepted(user.codeforces_handle);
      for (const item of recent) {
        if (insertIfMissing(item)) summary.codeforcesAdded += 1;
      }
    } catch (err) {
      summary.errors.push(`Codeforces: ${err.message}`);
    }
  }

  return summary;
}