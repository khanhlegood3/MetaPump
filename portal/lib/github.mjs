/**
 * Adapter GitHub — THẬT khi có token, LÙI VỀ MÔ PHỎNG khi không.
 *
 * Quy tắc bất di bất dịch: **không bao giờ để AI merge**. Adapter này chỉ tạo
 * branch và PR; merge đi qua `can()` + người bấm. Nếu ai đó thêm
 * `merge()` vào đây, đó là lỗi thiết kế, không phải tính năng.
 *
 * Token đọc từ `process.env.GITHUB_TOKEN` — KHÔNG nhận từ request, KHÔNG log,
 * KHÔNG lưu DB. Nếu env không có, mọi hàm trả `{mode:'simulated'}`.
 */

const API = 'https://api.github.com';

/**
 * MẶC ĐỊNH LÀ MÔ PHỎNG — kể cả khi có GITHUB_TOKEN.
 *
 * Lý do: tạo nhánh/PR là thao tác GHI ra ngoài, không hoàn tác được về mặt
 * thông báo cho người khác. Một biến môi trường có sẵn không đủ để bật quyền
 * ghi. Phải bật rõ ràng bằng PORTAL_GITHUB=live.
 *
 * Đây là chủ ý "closed by default": nếu bạn quên, không có gì bị ghi nhầm.
 */
export function githubMode(env = process.env) {
  return env.PORTAL_GITHUB === 'live' && env.GITHUB_TOKEN ? 'live' : 'simulated';
}

/** Repo đích. Cấu hình được để test không bao giờ chạm repo thật. */
export function repoFromEnv(env = process.env) {
  return env.GITHUB_REPO || 'lexuankhanh1612/MetaPump';
}

async function gh(path, { method = 'GET', body, token, fetchImpl = fetch } = {}) {
  const res = await fetchImpl(`${API}${path}`, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'metapump-portal',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  if (!res.ok) {
    const err = new Error(`GitHub ${res.status}: ${(json && json.message) || res.statusText}`);
    err.status = res.status;
    throw err;
  }
  return json;
}

/**
 * Tạo nhánh mới từ nhánh gốc.
 * Trả về `{mode, branch, sha, url}`. Nếu mô phỏng thì `sha` là chuỗi giả nhưng
 * vẫn ổn định (băm nội dung) để test so sánh được.
 */
export async function createBranch({ repo, branch, fromBranch = 'main', token, fetchImpl, simulateSeed = '' }) {
  if (!token) {
    return { mode: 'simulated', branch, from: fromBranch, sha: fakeSha(simulateSeed + branch), url: null };
  }
  const base = await gh(`/repos/${repo}/git/ref/heads/${encodeURIComponent(fromBranch)}`, { token, fetchImpl });
  const created = await gh(`/repos/${repo}/git/refs`, {
    method: 'POST', token, fetchImpl,
    body: { ref: `refs/heads/${branch}`, sha: base.object.sha },
  });
  return {
    mode: 'live', branch, from: fromBranch, sha: created.object.sha,
    url: `https://github.com/${repo}/tree/${branch}`,
  };
}

/**
 * Mở PR. Nếu mô phỏng thì trả số PR giả nhưng ổn định.
 * KHÔNG có tham số nào để merge — cố ý.
 */
export async function openPullRequest({ repo, branch, base = 'main', title, body, token, fetchImpl, simulateSeed = '' }) {
  if (!token) {
    const n = 100 + (parseInt(fakeSha(simulateSeed + branch).slice(0, 4), 16) % 800);
    return {
      mode: 'simulated', number: n, url: `https://github.com/${repo}/compare/${base}...${branch}?expand=1`,
      title, state: 'simulated',
    };
  }
  const pr = await gh(`/repos/${repo}/pulls`, {
    method: 'POST', token, fetchImpl,
    body: { title, head: branch, base, body, draft: true },
  });
  return { mode: 'live', number: pr.number, url: pr.html_url, title: pr.title, state: pr.state };
}

/** Đọc trạng thái check của PR — portal chỉ cho merge khi xanh. */
export async function pullRequestChecks({ repo, number, token, fetchImpl }) {
  if (!token) return { mode: 'simulated', checks: [] };
  const ref = await gh(`/repos/${repo}/pulls/${number}`, { token, fetchImpl });
  const runs = await gh(`/repos/${repo}/commits/${ref.head.sha}/check-runs`, { token, fetchImpl });
  const checks = (runs.check_runs || []).map((c) => ({
    name: c.name, status: c.status, conclusion: c.conclusion,
  }));
  return { mode: 'live', checks };
}

function fakeSha(seed) {
  // FNV-1a 64-bit-ish, đủ để ổn định và không trùng trong test.
  let h = 0xcbf29ce484222325n;
  for (const ch of String(seed)) {
    h ^= BigInt(ch.codePointAt(0));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
}

/**
 * Lớp bọc dùng trong server: gộp "có token hay không" + ghi audit.
 * Server không được gọi thẳng `createBranch`/`openPullRequest`.
 */
export function makeGithub({ env = process.env, fetchImpl = fetch } = {}) {
  const mode = githubMode(env);
  const token = mode === 'live' ? env.GITHUB_TOKEN : null;
  const repo = repoFromEnv(env);
  return {
    mode,
    repo,
    createBranch: (args) => createBranch({ repo, token, fetchImpl, ...args }),
    openPullRequest: (args) => openPullRequest({ repo, token, fetchImpl, ...args }),
    pullRequestChecks: (args) => pullRequestChecks({ repo, token, fetchImpl, ...args }),
    /** Không có hàm merge. Nếu bạn cần merge, dùng UI + role po. */
  };
}
