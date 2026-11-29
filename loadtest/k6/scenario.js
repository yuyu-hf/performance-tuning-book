import http from 'k6/http';
import { Counter, Trend } from 'k6/metrics';

// 負荷試験の設定値。
//
// | 設定値 | 値 | 意味 |
// | --- | --- | --- |
// | run.start_users | 10 | 負荷試験の開始時に同時に操作するユーザー数 |
// | run.target_users | 200 | 負荷試験の終了時に同時に操作するユーザー数 |
// | run.duration_sec | 180 | 負荷試験の時間（秒） |
// | run.max_vus | 3000 | 同時に動かせる仮想ユーザーの上限 |
// | run.pre_allocated_vus | 500 | 最初に確保する仮想ユーザー |
// | users.count | 3000 | サインインするユーザー数 |
// | timeouts.http_request_get_timeout_ms | 5000 | GET のタイムアウト（ミリ秒） |
// | timeouts.http_request_post_timeout_ms | 5000 | POST のタイムアウト（ミリ秒） |
// | charge.amount | 10000 | コインが足りないときの1回のチャージ額 |
// | charge.max_times_per_flow | 5 | 1回のユースケースでチャージする回数の上限 |
// | event_draw.event_gacha_name | イベントガチャ | イベントガチャの名前 |
// | event_draw.event_gacha_share_pct | 90 | イベントガチャを引く割合（%） |
// | event_draw.draw_count_mix[1] | 70 | 1連の割合 |
// | event_draw.draw_count_mix[10] | 25 | 10連の割合 |
// | event_draw.draw_count_mix[100] | 5 | 100連の割合 |
// | usecase_mix.usecaseForDrawGacha | 70 | ガチャを引く割合 |
// | usecase_mix.usecaseForGachaDetail | 10 | ガチャの詳細を見る割合 |
// | usecase_mix.usecaseForGachaResults | 10 | 獲得した景品の一覧を見る割合 |
// | usecase_mix.usecaseForCoinHistories | 10 | コイン履歴を見る割合 |
const config = {
  run: {
    start_users: 10,
    target_users: 200,
    duration_sec: 180,
    max_vus: 3000,
    pre_allocated_vus: 500,
  },
  users: {
    count: 3000,
  },
  timeouts: {
    http_request_get_timeout_ms: 5000,
    http_request_post_timeout_ms: 5000,
  },
  charge: {
    amount: 10000,
    max_times_per_flow: 5,
  },
  event_draw: {
    event_gacha_name: 'イベントガチャ',
    event_gacha_share_pct: 90,
    draw_count_mix: {
      1: 70,
      10: 25,
      100: 5,
    },
  },
  usecase_mix: {
    usecaseForDrawGacha: 70,
    usecaseForGachaDetail: 10,
    usecaseForGachaResults: 10,
    usecaseForCoinHistories: 10,
  },
};

const baseUrl = 'http://127.0.0.1:8080';

// ユースケースごとに記録する内容
const scoreLatencyMs = 1000;
const usecaseRows = [
  ['ガチャを引く', 'draw_gacha', 10],
  ['ガチャの詳細を見る', 'gacha_detail', 3],
  ['景品の獲得履歴を見る', 'gacha_results', 3],
  ['コイン履歴を見る', 'coin_histories', 3],
].map(([label, slug, points]) => ({
  label,
  points,
  attempt: new Counter(`usecase_attempt_${slug}`),
  success: new Counter(`usecase_success_${slug}`),
  slow: new Counter(`usecase_slow_${slug}`),
  score: new Counter(`usecase_score_${slug}`),
  attemptName: `usecase_attempt_${slug}`,
  successName: `usecase_success_${slug}`,
  slowName: `usecase_slow_${slug}`,
  scoreName: `usecase_score_${slug}`,
}));
const usecaseByLabel = {};
for (const row of usecaseRows) usecaseByLabel[row.label] = row;

// エンドポイントごとに記録する内容
const endpointRows = [
  ['GET /gachas', 'get_gachas'],
  ['GET /gachas/:id', 'get_gachas_id'],
  ['GET /profiles', 'get_profiles'],
  ['POST /charge', 'post_charge'],
  ['POST /gachas/:id/start', 'post_gachas_id_start'],
  ['POST /gachas/results/refund', 'post_gachas_results_refund'],
  ['GET /gachas/results', 'get_gachas_results'],
  ['GET /coin_histories', 'get_coin_histories'],
].map(([label, slug]) => ({
  label,
  attempt: new Counter(`endpoint_attempt_${slug}`),
  success: new Counter(`endpoint_success_${slug}`),
  unacceptable: new Counter(`endpoint_unacceptable_${slug}`),
  latency: new Trend(`endpoint_latency_${slug}`, true),
  attemptName: `endpoint_attempt_${slug}`,
  successName: `endpoint_success_${slug}`,
  unacceptableName: `endpoint_unacceptable_${slug}`,
  latencyName: `endpoint_latency_${slug}`,
}));
const endpointByLabel = {};
for (const row of endpointRows) endpointByLabel[row.label] = row;

function isUnacceptable(res) {
  if (res.status === 0) return true;
  return res.status >= 500 || res.status === 401 || res.status === 403;
}

function recordEndpointStatus(usecase, endpoint, res, expectedStatus) {
  const row = endpointByLabel[endpoint];
  row.attempt.add(1);
  if (res.status === expectedStatus) row.success.add(1);
  if (isUnacceptable(res)) row.unacceptable.add(1);
  row.latency.add(res.timings.duration);
  if (res.timings.duration > scoreLatencyMs && !usecase.slow) {
    usecase.slow = true;
    usecaseByLabel[usecase.label].slow.add(1);
  }
  return res.status === expectedStatus && res.timings.duration <= scoreLatencyMs;
}

function awardScore(label) {
  const row = usecaseByLabel[label];
  row.score.add(row.points);
}

// k6 が試験の開始前に読む実行設定
export const options = {
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(50)', 'p(95)', 'p(99)'],
  scenarios: {
    draw_gacha: {
      executor: 'ramping-arrival-rate',
      startRate: config.run.start_users,
      timeUnit: '1s',
      preAllocatedVUs: config.run.pre_allocated_vus,
      maxVUs: config.run.max_vus,
      stages: [
        { duration: `${config.run.duration_sec}s`, target: config.run.target_users },
      ],
      gracefulStop: '30s',
    },
  },
};

// 負荷試験の前に1回だけ実行する。
//
// 1. ユーザー数からメールアドレスを作り、全ユーザーでサインインしてアクセストークンを控える。
// 2. ガチャ一覧からイベントガチャの id を取る。
export function setup() {
  const tokens = [];

  // 1. ユーザー数からメールアドレスを作り、全ユーザーでサインインしてアクセストークンを控える。
  for (let n = 1; n <= config.users.count; n += 1) {
    const email = `loadtest-${String(n).padStart(4, '0')}@example.com`;
    const res = http.post(
      `${baseUrl}/auth/signin`,
      JSON.stringify({ email }),
      { headers: { 'Content-Type': 'application/json' }, timeout: '30s' },
    );
    if (res.status !== 200) {
      throw new Error(`setup signin failed for ${email}: ${res.status} ${res.body}`);
    }
    tokens.push({ email, token: res.json().access_token });
  }

  // 2. ガチャ一覧からイベントガチャの id を取る。
  const listRes = http.get(`${baseUrl}/gachas`, { timeout: '120s' });
  if (listRes.status !== 200) {
    throw new Error(`setup list gachas failed: ${listRes.status}`);
  }
  let eventGachaId = null;
  for (const gacha of listRes.json().gachas) {
    if (gacha.name === config.event_draw.event_gacha_name) eventGachaId = gacha.id;
  }
  if (!eventGachaId) {
    throw new Error(`setup: event gacha '${config.event_draw.event_gacha_name}' not found`);
  }

  return {
    tokens,
    eventGachaId,
  };
}

// ガチャを引く。
//
// 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
// 2. ガチャ一覧を取得する。
// 3. 残り口数があるガチャを選ぶ。
// 4. コインが足りなければチャージする。
// 5. ガチャを引く。
// 6. 還元する景品があれば還元する。
// 7. 還元後の残高を確認する。
function usecaseForDrawGacha(data) {
  const usecaseLabel = 'ガチャを引く';
  usecaseByLabel[usecaseLabel].attempt.add(1);
  const usecase = { label: usecaseLabel, slow: false };
  let requestsScored = true;
  // 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
  const token = data.tokens[Math.floor(Math.random() * data.tokens.length)].token;

  // 2. ガチャ一覧を取得する。
  const listRes = http.get(`${baseUrl}/gachas`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /gachas', listRes, 200) && requestsScored;
  if (listRes.status !== 200) return;

  // 3. 残り口数があるガチャを選ぶ。
  const availableGachas = listRes.json().gachas.filter((gacha) => gacha.remaining_slots > 0);
  const eventGacha = availableGachas.find((gacha) => gacha.id === data.eventGachaId);
  const otherGachas = availableGachas.filter((gacha) => gacha.id !== data.eventGachaId);
  let gacha = null;
  if (eventGacha && Math.random() * 100 < config.event_draw.event_gacha_share_pct) {
    gacha = eventGacha;
  } else if (otherGachas.length > 0) {
    gacha = otherGachas[Math.floor(Math.random() * otherGachas.length)];
  } else {
    gacha = eventGacha;
  }
  if (!gacha) return;
  const gachaId = gacha.id;
  const detailRes = http.get(`${baseUrl}/gachas/${gachaId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /gachas/:id', detailRes, 200) && requestsScored;
  if (detailRes.status !== 200) return;
  const detail = detailRes.json();

  // 4. コインが足りなければチャージする。
  const drawCountEntries = Object.entries(config.event_draw.draw_count_mix);
  const drawCountTotal = drawCountEntries.reduce((sum, [, weight]) => sum + weight, 0);
  let drawCountCursor = Math.random() * drawCountTotal;
  let drawCount = parseInt(drawCountEntries[0][0], 10);
  for (const [count, weight] of drawCountEntries) {
    drawCountCursor -= weight;
    if (drawCountCursor <= 0) {
      drawCount = parseInt(count, 10);
      break;
    }
  }
  const needed = detail.draw_coin * drawCount;
  const profileRes = http.get(`${baseUrl}/profiles`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /profiles', profileRes, 200) && requestsScored;
  if (profileRes.status !== 200) return;
  let balance = profileRes.json().coin_balance;
  if (balance == null) return;
  let topups = 0;
  while (balance < needed && topups < config.charge.max_times_per_flow) {
    const chargeRes = http.post(
      `${baseUrl}/charge`,
      JSON.stringify({ amount: config.charge.amount }),
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: `${config.timeouts.http_request_post_timeout_ms}ms`,
      },
    );
    requestsScored = recordEndpointStatus(usecase, 'POST /charge', chargeRes, 204) && requestsScored;
    if (chargeRes.status !== 204) return;
    const chargedProfileRes = http.get(`${baseUrl}/profiles`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
    });
    requestsScored = recordEndpointStatus(usecase, 'GET /profiles', chargedProfileRes, 200) && requestsScored;
    if (chargedProfileRes.status !== 200) return;
    balance = chargedProfileRes.json().coin_balance;
    if (balance == null) return;
    topups += 1;
  }
  if (balance < needed) return;

  // 5. ガチャを引く。
  const drawRes = http.post(
    `${baseUrl}/gachas/${gachaId}/start`,
    JSON.stringify({ count: drawCount }),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: `${config.timeouts.http_request_post_timeout_ms}ms`,
    },
  );
  requestsScored = recordEndpointStatus(usecase, 'POST /gachas/:id/start', drawRes, 201) && requestsScored;
  if (drawRes.status !== 201) return;
  const drawn = drawRes.json();
  if (!drawn || !Array.isArray(drawn.gacha_results)) return;

  // 6. 還元する景品があれば還元する。
  const beforeRefundRes = http.get(`${baseUrl}/profiles`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /profiles', beforeRefundRes, 200) && requestsScored;
  if (beforeRefundRes.status !== 200) return;
  const balanceBeforeRefund = beforeRefundRes.json().coin_balance;
  if (balanceBeforeRefund == null) return;
  const refundIds = [];
  let expectedCoin = 0;
  // S賞は残す。A賞は20%、B賞は70%、それ以外は還元する。
  for (const result of drawn.gacha_results) {
    if (result.id == null) continue;
    const prize = result.prize;
    let refund = true;
    if (!prize || prize === 'S賞') refund = false;
    else if (prize === 'A賞') refund = Math.random() >= 0.8;
    else if (prize === 'B賞') refund = Math.random() < 0.7;
    if (!refund) continue;
    refundIds.push(result.id);
    expectedCoin += result.exchangeable_coin ?? 0;
  }
  if (refundIds.length > 0) {
    const refundRes = http.post(
      `${baseUrl}/gachas/results/refund`,
      JSON.stringify({ gacha_result_ids: refundIds }),
      {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        timeout: `${config.timeouts.http_request_post_timeout_ms}ms`,
      },
    );
    requestsScored = recordEndpointStatus(usecase, 'POST /gachas/results/refund', refundRes, 204) && requestsScored;
    if (refundRes.status !== 204) return;
  }

  // 7. 還元後の残高を確認する。
  const afterRefundRes = http.get(`${baseUrl}/profiles`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /profiles', afterRefundRes, 200) && requestsScored;
  if (afterRefundRes.status !== 200) return;
  if (requestsScored) awardScore(usecaseLabel);
  const balanceAfterRefund = afterRefundRes.json().coin_balance;
  if (balanceAfterRefund == null) return;
  if (expectedCoin === 0 && balanceAfterRefund !== balanceBeforeRefund) return;
  if (expectedCoin > 0 && balanceAfterRefund < balanceBeforeRefund + expectedCoin) return;
  if (requestsScored) usecaseByLabel[usecaseLabel].success.add(1);
}

// ガチャの詳細を見る。
//
// 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
// 2. ガチャ一覧を取得する。
// 3. 残り口数があるガチャを1つ選び、詳細を取得する。
function usecaseForGachaDetail(data) {
  const usecaseLabel = 'ガチャの詳細を見る';
  usecaseByLabel[usecaseLabel].attempt.add(1);
  const usecase = { label: usecaseLabel, slow: false };
  let requestsScored = true;
  // 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
  const token = data.tokens[Math.floor(Math.random() * data.tokens.length)].token;

  // 2. ガチャ一覧を取得する。
  const listRes = http.get(`${baseUrl}/gachas`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /gachas', listRes, 200) && requestsScored;
  if (listRes.status !== 200) return;

  // 3. 残り口数があるガチャを1つ選び、詳細を取得する。
  const availableGachas = listRes.json().gachas.filter((gacha) => gacha.remaining_slots > 0);
  if (availableGachas.length === 0) return;
  const gachaId = availableGachas[Math.floor(Math.random() * availableGachas.length)].id;
  const detailRes = http.get(`${baseUrl}/gachas/${gachaId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /gachas/:id', detailRes, 200) && requestsScored;
  if (detailRes.status !== 200) return;
  if (requestsScored) {
    awardScore(usecaseLabel);
    usecaseByLabel[usecaseLabel].success.add(1);
  }
}

// 景品の獲得履歴を見る。
//
// 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
// 2. ガチャ一覧を取得する。
// 3. 獲得した景品の一覧を取得する。
function usecaseForGachaResults(data) {
  const usecaseLabel = '景品の獲得履歴を見る';
  usecaseByLabel[usecaseLabel].attempt.add(1);
  const usecase = { label: usecaseLabel, slow: false };
  let requestsScored = true;
  // 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
  const token = data.tokens[Math.floor(Math.random() * data.tokens.length)].token;

  // 2. ガチャ一覧を取得する。
  const listRes = http.get(`${baseUrl}/gachas`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /gachas', listRes, 200) && requestsScored;
  if (listRes.status !== 200) return;

  // 3. 獲得した景品の一覧を取得する。
  const resultsRes = http.get(`${baseUrl}/gachas/results?limit=20&offset=0`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /gachas/results', resultsRes, 200) && requestsScored;
  if (resultsRes.status !== 200) return;
  if (requestsScored) {
    awardScore(usecaseLabel);
    usecaseByLabel[usecaseLabel].success.add(1);
  }
}

// コイン履歴を見る。
//
// 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
// 2. ガチャ一覧を取得する。
// 3. コイン履歴を取得する。
function usecaseForCoinHistories(data) {
  const usecaseLabel = 'コイン履歴を見る';
  usecaseByLabel[usecaseLabel].attempt.add(1);
  const usecase = { label: usecaseLabel, slow: false };
  let requestsScored = true;
  // 1. サインイン済みのユーザーから1人を選び、アクセストークンを取得する。
  const token = data.tokens[Math.floor(Math.random() * data.tokens.length)].token;

  // 2. ガチャ一覧を取得する。
  const listRes = http.get(`${baseUrl}/gachas`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /gachas', listRes, 200) && requestsScored;
  if (listRes.status !== 200) return;

  // 3. コイン履歴を取得する。
  const historiesRes = http.get(`${baseUrl}/coin_histories?limit=20&offset=0`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: `${config.timeouts.http_request_get_timeout_ms}ms`,
  });
  requestsScored = recordEndpointStatus(usecase, 'GET /coin_histories', historiesRes, 200) && requestsScored;
  if (historiesRes.status !== 200) return;
  if (requestsScored) {
    awardScore(usecaseLabel);
    usecaseByLabel[usecaseLabel].success.add(1);
  }
}

export default function (data) {
  const usecaseForDrawGachaWeight = config.usecase_mix.usecaseForDrawGacha;
  const usecaseForGachaDetailWeight = config.usecase_mix.usecaseForGachaDetail;
  const usecaseForGachaResultsWeight = config.usecase_mix.usecaseForGachaResults;
  const usecaseForCoinHistoriesWeight = config.usecase_mix.usecaseForCoinHistories;
  let cursor = Math.random() * (usecaseForDrawGachaWeight + usecaseForGachaDetailWeight + usecaseForGachaResultsWeight + usecaseForCoinHistoriesWeight);
  if (cursor < usecaseForDrawGachaWeight) {
    usecaseForDrawGacha(data);
    return;
  }
  cursor -= usecaseForDrawGachaWeight;
  if (cursor < usecaseForGachaDetailWeight) {
    usecaseForGachaDetail(data);
    return;
  }
  cursor -= usecaseForGachaDetailWeight;
  if (cursor < usecaseForGachaResultsWeight) {
    usecaseForGachaResults(data);
    return;
  }
  usecaseForCoinHistories(data);
}

function metricCount(metrics, name) {
  const metric = metrics[name];
  return metric && metric.values && metric.values.count ? metric.values.count : 0;
}

function metricP99(metrics, name) {
  const metric = metrics[name];
  if (!metric || !metric.values || metric.values['p(99)'] == null) return null;
  return Math.round(metric.values['p(99)']);
}

function errorRate(failure, total) {
  if (!total) return '0.0%';
  return `${((failure / total) * 100).toFixed(1)}%`;
}

function formatTable(title, header, rows, leftAligned) {
  const widths = header.map((cell) => cell.length);
  for (const row of rows) {
    row.forEach((cell, i) => {
      widths[i] = Math.max(widths[i], String(cell).length);
    });
  }
  const line = (cells) => cells.map((cell, i) => {
    const text = String(cell);
    const pad = ' '.repeat(widths[i] - text.length);
    return leftAligned[i] ? text + pad : pad + text;
  }).join('  ');
  return [title, line(header), ...rows.map((row) => line(row))].join('\n');
}

function summaryTables(metrics) {
  const usecases = usecaseRows.map((row) => ({
    usecase: row.label,
    attempts: metricCount(metrics, row.attemptName),
    successes: metricCount(metrics, row.successName),
    over_1s: metricCount(metrics, row.slowName),
    score: metricCount(metrics, row.scoreName),
  }));
  const score = usecases.reduce((sum, row) => sum + row.score, 0);
  const endpoints = endpointRows.map((row) => {
    const requests = metricCount(metrics, row.attemptName);
    const unacceptable = metricCount(metrics, row.unacceptableName);
    return {
      endpoint: row.label,
      requests,
      successes: metricCount(metrics, row.successName),
      unacceptable_errors: unacceptable,
      unacceptable_error_rate: errorRate(unacceptable, requests),
      p99_ms: metricP99(metrics, row.latencyName),
    };
  });
  const text = [
    `スコア: ${score}`,
    '',
    formatTable(
      'ユースケースごとの結果',
      ['ユースケース', '試行', '成功'],
      usecases.map((row) => [row.usecase, row.attempts, row.successes]),
      [true, false, false],
    ),
    '',
    formatTable(
      'エンドポイントごとの結果',
      ['エンドポイント', '試行', '成功', '許容できないエラー率（数）', 'p99（ms）'],
      endpoints.map((row) => [
        row.endpoint,
        row.requests,
        row.successes,
        `${row.unacceptable_error_rate}（${row.unacceptable_errors}）`,
        row.p99_ms == null ? '—' : row.p99_ms,
      ]),
      [true, false, false, false, false],
    ),
  ].join('\n');
  return { score, usecases, endpoints, text };
}

const metricsPath = __ENV.METRICS_PATH || 'loadtest/results/run-metrics.json';

export function handleSummary(data) {
  const tables = summaryTables(data.metrics);
  return {
    stdout: `${tables.text}\n`,
    [metricsPath]: JSON.stringify({
      score: tables.score,
      usecases: tables.usecases,
      endpoints: tables.endpoints,
    }, null, 2),
  };
}
