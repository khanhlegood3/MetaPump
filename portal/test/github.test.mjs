/**
 * Adapter GitHub: mô phỏng mặc định, thật khi bật rõ ràng.
 * Không test nào ở đây chạm mạng — dùng `fetchImpl` giả.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  githubMode, repoFromEnv, createBranch, openPullRequest, makeGithub, pullRequestChecks,
} from '../lib/github.mjs';

describe('chế độ', () => {
  test('không có token ⇒ mô phỏng', () => {
    assert.equal(githubMode({}), 'simulated');
  });

  test('CÓ token nhưng chưa bật cờ ⇒ vẫn mô phỏng', () => {
    // Đây là quyết định then chốt: quyền ghi ra ngoài phải được bật có ý thức,
    // không tự bật chỉ vì môi trường tình cờ có token.
    assert.equal(githubMode({ GITHUB_TOKEN: 'abc' }), 'simulated');
  });

  test('có token + PORTAL_GITHUB=live ⇒ thật', () => {
    assert.equal(githubMode({ GITHUB_TOKEN: 'abc', PORTAL_GITHUB: 'live' }), 'live');
  });

  test('bật live mà không có token vẫn lùi về mô phỏng', () => {
    assert.equal(githubMode({ PORTAL_GITHUB: 'live' }), 'simulated');
  });

  test('repo đọc từ env, có mặc định', () => {
    assert.equal(repoFromEnv({}), 'lexuankhanh1612/MetaPump');
    assert.equal(repoFromEnv({ GITHUB_REPO: 'acme/x' }), 'acme/x');
  });
});

describe('createBranch — mô phỏng', () => {
  test('trả hình dạng giống bản thật, không có url', async () => {
    const r = await createBranch({ repo: 'a/b', branch: 'feat/mp-1-x', token: null });
    assert.equal(r.mode, 'simulated');
    assert.equal(r.branch, 'feat/mp-1-x');
    assert.equal(r.url, null);
    assert.match(r.sha, /^[0-9a-f]{16}$/);
  });

  test('sha ổn định với cùng đầu vào, khác nhau khi khác nhánh', async () => {
    const a = await createBranch({ branch: 'x', token: null, simulateSeed: 'MP-1' });
    const b = await createBranch({ branch: 'x', token: null, simulateSeed: 'MP-1' });
    const c = await createBranch({ branch: 'y', token: null, simulateSeed: 'MP-1' });
    assert.equal(a.sha, b.sha);
    assert.notEqual(a.sha, c.sha);
  });
});

describe('createBranch — thật (fetch giả)', () => {
  test('gọi đúng 2 endpoint: đọc ref gốc rồi tạo ref', async () => {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push({ url, method: init.method, body: init.body });
      if (init.method === 'GET') {
        return jsonRes({ object: { sha: 'basesha123' } });
      }
      return jsonRes({ object: { sha: 'basesha123' } }, 201);
    };
    const r = await createBranch({
      repo: 'acme/repo', branch: 'feat/mp-1-x', token: 'tok', fetchImpl,
    });
    assert.equal(r.mode, 'live');
    assert.equal(calls.length, 2);
    assert.match(calls[0].url, /\/repos\/acme\/repo\/git\/ref\/heads\/main$/);
    assert.equal(calls[0].method, 'GET');
    assert.match(calls[1].url, /\/repos\/acme\/repo\/git\/refs$/);
    assert.equal(calls[1].method, 'POST');
    assert.deepEqual(JSON.parse(calls[1].body), { ref: 'refs/heads/feat/mp-1-x', sha: 'basesha123' });
    assert.equal(r.url, 'https://github.com/acme/repo/tree/feat/mp-1-x');
  });

  test('token đi trong header Authorization, KHÔNG trong URL/body', async () => {
    let seen = null;
    const fetchImpl = async (url, init) => {
      seen = { url, headers: init.headers, body: init.body };
      return jsonRes({ object: { sha: 's' } });
    };
    await createBranch({ repo: 'a/b', branch: 'n', token: 'secret-token-xyz', fetchImpl });
    assert.equal(seen.headers.authorization, 'Bearer secret-token-xyz');
    assert.equal(seen.url.includes('secret-token-xyz'), false);
    assert.equal(String(seen.body || '').includes('secret-token-xyz'), false);
  });

  test('lỗi API được ném kèm mã trạng thái, không nuốt', async () => {
    const fetchImpl = async () => jsonRes({ message: 'Not Found' }, 404);
    await assert.rejects(
      () => createBranch({ repo: 'a/b', branch: 'n', token: 't', fetchImpl }),
      (err) => {
        assert.equal(err.status, 404);
        assert.match(err.message, /Not Found/);
        return true;
      },
    );
  });

  test('nhánh gốc có ký tự đặc biệt được encode trong URL', async () => {
    // Nhánh MỚI nằm trong body POST; chỉ nhánh GỐC mới đi vào URL.
    const urls = [];
    const fetchImpl = async (url, init) => {
      urls.push(url);
      return jsonRes({ object: { sha: 's' } }, init.method === 'POST' ? 201 : 200);
    };
    await createBranch({ repo: 'a/b', branch: 'feat/new', fromBranch: 'release/1.x', token: 't', fetchImpl });
    assert.equal(urls[0].includes('release%2F1.x'), true, urls[0]);
  });
});

describe('openPullRequest', () => {
  test('mô phỏng: số PR ổn định theo seed', async () => {
    const a = await openPullRequest({ repo: 'a/b', branch: 'feat/mp-1', title: 't', token: null, simulateSeed: 'MP-1' });
    const b = await openPullRequest({ repo: 'a/b', branch: 'feat/mp-1', title: 't', token: null, simulateSeed: 'MP-1' });
    assert.equal(a.number, b.number);
    assert.equal(a.mode, 'simulated');
    assert.equal(a.state, 'simulated');
  });

  test('thật: tạo PR ở dạng DRAFT — không bao giờ tạo PR sẵn sàng merge', async () => {
    let body = null;
    const fetchImpl = async (url, init) => {
      body = JSON.parse(init.body);
      return jsonRes({ number: 12, html_url: 'https://github.com/a/b/pull/12', title: body.title, state: 'open' }, 201);
    };
    const r = await openPullRequest({ repo: 'a/b', branch: 'feat/mp-1', title: 'x', body: 'y', token: 't', fetchImpl });
    assert.equal(body.draft, true, 'PR phải là draft');
    assert.equal(body.base, 'main');
    assert.equal(body.head, 'feat/mp-1');
    assert.equal(r.mode, 'live');
    assert.equal(r.number, 12);
  });

  test('không tham số nào cho phép merge', async () => {
    const fn = openPullRequest.toString();
    assert.equal(/merge/i.test(fn), false, 'openPullRequest không được nhắc tới merge');
  });
});

describe('makeGithub', () => {
  test('không có bộ merge nào được phơi ra', () => {
    const gh = makeGithub({ env: {} });
    assert.equal('merge' in gh, false);
    assert.equal('mergePullRequest' in gh, false);
  });

  test('môi trường có token nhưng không bật cờ ⇒ mọi lời gọi đi đường mô phỏng', async () => {
    const gh = makeGithub({ env: { GITHUB_TOKEN: 'tok' }, fetchImpl: async () => { throw new Error('không được gọi mạng'); } });
    assert.equal(gh.mode, 'simulated');
    const r = await gh.createBranch({ branch: 'feat/x-1' });
    assert.equal(r.mode, 'simulated');
  });

  test('pullRequestChecks mô phỏng trả mảng rỗng, không nổ', async () => {
    const gh = makeGithub({ env: {} });
    const r = await gh.pullRequestChecks({ number: 1 });
    assert.deepEqual(r, { mode: 'simulated', checks: [] });
  });
});

describe('pullRequestChecks — thật', () => {
  test('đọc sha của PR rồi lấy check-runs, chuẩn hoá 3 trường', async () => {
    const fetchImpl = async (url) => {
      if (/\/pulls\/5$/.test(url)) return jsonRes({ head: { sha: 'abc' } });
      return jsonRes({ check_runs: [{ name: 'ci', status: 'completed', conclusion: 'success', extra: 1 }] });
    };
    const r = await pullRequestChecks({ repo: 'a/b', number: 5, token: 't', fetchImpl });
    assert.equal(r.mode, 'live');
    assert.deepEqual(r.checks, [{ name: 'ci', status: 'completed', conclusion: 'success' }]);
  });
});

function jsonRes(obj, status = 200) {
  return {
    ok: status < 400,
    status,
    statusText: status === 200 ? 'OK' : 'ERR',
    text: async () => JSON.stringify(obj),
  };
}
