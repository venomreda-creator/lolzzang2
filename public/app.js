"use strict";

(() => {
  const QUEUE_GROUPS = {
    solo: [420],
    flex: [440],
    normal: [400, 430, 490],
  };
  const ALL_QUEUE_IDS = new Set(Object.values(QUEUE_GROUPS).flat());
  const STORAGE = {
    accounts: "riftlab.accounts.v1",
    queues: "riftlab.queues.v1",
    draft: "riftlab.draft.v1",
  };
  const DD_BASE = "https://ddragon.leagueoflegends.com";
  const FALLBACK_PATCH = "오프라인";

  const KOREAN_NAMES = {
    Ahri: "아리",
    Ashe: "애쉬",
    Garen: "가렌",
    Jinx: "징크스",
    LeeSin: "리 신",
    Leona: "레오나",
    Lux: "럭스",
    Syndra: "신드라",
    Yasuo: "야스오",
  };

  const DAMAGE_TAGS = {
    Ahri: { passive: "피해 없음", q: "마법·고정 피해", w: "마법 피해", e: "마법 피해", r: "마법 피해" },
    Ashe: { passive: "물리 피해", q: "물리 피해", w: "물리 피해", e: "피해 없음", r: "마법 피해" },
    Garen: { passive: "피해 없음", q: "물리 피해", w: "피해 없음", e: "물리 피해", r: "고정 피해" },
    Jinx: { passive: "피해 없음", q: "물리 피해", w: "물리 피해", e: "마법 피해", r: "물리 피해" },
    LeeSin: { passive: "피해 없음", q: "물리 피해", w: "피해 없음", e: "마법 피해", r: "물리 피해" },
    Leona: { passive: "마법 피해", q: "물리 피해", w: "마법 피해", e: "마법 피해", r: "마법 피해" },
    Lux: { passive: "마법 피해", q: "마법 피해", w: "피해 없음", e: "마법 피해", r: "마법 피해" },
    Syndra: { passive: "피해 없음", q: "마법 피해", w: "마법 피해", e: "마법 피해", r: "마법 피해" },
    Yasuo: { passive: "피해 없음", q: "물리 피해", w: "피해 없음", e: "물리 피해", r: "물리 피해" },
  };

  const POSITION_LABELS = {
    TOP: "탑",
    JUNGLE: "정글",
    MIDDLE: "미드",
    BOTTOM: "바텀",
    UTILITY: "서포터",
    UNKNOWN: "포지션 미확인",
  };
  const ROLE_TAG_LABELS = {
    Assassin: "암살자",
    Fighter: "전사",
    Mage: "마법사",
    Marksman: "원거리 딜러",
    Support: "서포터",
    Tank: "탱커",
  };
  const ROLE_FIT = {
    TOP: { Fighter: 3, Tank: 2, Mage: -2, Assassin: -1, Marksman: -3, Support: -3 },
    JUNGLE: { Fighter: 3, Assassin: 2, Tank: 2, Mage: 0, Marksman: -2, Support: -2 },
    MIDDLE: { Mage: 3, Assassin: 2, Fighter: 1, Marksman: -3, Tank: -2, Support: -2 },
    BOTTOM: { Marksman: 4, Mage: 1, Fighter: -2, Assassin: -3, Tank: -3, Support: -3 },
    UTILITY: { Support: 4, Tank: 2, Mage: 1, Fighter: -2, Assassin: -3, Marksman: -3 },
  };

  const FALLBACK_CHAMPIONS = [
    makeFallbackChampion("Ahri", "103", "아리", "구미호", ["Mage", "Assassin"]),
    makeFallbackChampion("Lux", "99", "럭스", "광명의 소녀", ["Mage", "Support"]),
    makeFallbackChampion("Yasuo", "157", "야스오", "용서받지 못한 자", ["Fighter", "Assassin"]),
    makeFallbackChampion("Jinx", "222", "징크스", "난폭한 말괄량이", ["Marksman"]),
  ];

  const DEMO_PICKS = [
    { id: "Ahri", key: 103, games: 9, wins: 6, kills: 7, deaths: 4, assists: 10, cs: 181, duration: 29 },
    { id: "Jinx", key: 222, games: 7, wins: 5, kills: 8, deaths: 4, assists: 8, cs: 205, duration: 31 },
    { id: "Syndra", key: 134, games: 6, wins: 3, kills: 6, deaths: 5, assists: 9, cs: 192, duration: 30 },
    { id: "LeeSin", key: 64, games: 5, wins: 2, kills: 6, deaths: 6, assists: 11, cs: 143, duration: 28 },
    { id: "Ashe", key: 22, games: 4, wins: 3, kills: 5, deaths: 4, assists: 13, cs: 198, duration: 32 },
    { id: "Leona", key: 89, games: 3, wins: 1, kills: 2, deaths: 7, assists: 15, cs: 42, duration: 27 },
  ];

  const state = {
    accounts: loadAccounts(),
    selectedQueues: loadQueues(),
    draft: loadDraftState(),
    draftEditing: null,
    draftPositionFilter: "ALL",
    draftClassFilter: "ALL",
    draftSearch: "",
    apiConfigured: false,
    serverAvailable: false,
    actualStats: null,
    champions: FALLBACK_CHAMPIONS,
    championById: new Map(),
    patch: FALLBACK_PATCH,
    selectedChampionId: "Ahri",
    championDetailCache: new Map(),
    passiveDetailCache: new Map(),
    passiveDetailLoading: new Set(),
    passiveDetailErrors: new Map(),
    spellDetailCache: new Map(),
    spellDetailLoading: new Set(),
    spellDetailErrors: new Map(),
    currentSummary: null,
    currentCoaching: null,
    currentSource: "demo",
    itemCatalog: null,
    runeCatalog: null,
    advisoryCatalogPromise: null,
    advisoryCatalogFailed: false,
    activeView: "overview",
    loadingStats: false,
    currentPeriod: "week",
    weeklyStats: null,
    monthlyStats: null,
  };
  let observedWeekStart = getKstWeekBounds().start;
  let observedMonthStart = getKstMonthBounds().start;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function makeFallbackChampion(id, key, name, title, tags) {
    const missing = "Data Dragon에 연결하면 최신 한국어 스킬 설명을 표시합니다.";
    return {
      id,
      key,
      name,
      title,
      tags,
      image: { full: "" },
      passive: { name: "패시브", description: missing, image: { full: "" } },
      spells: ["Q", "W", "E", "R"].map((slot) => ({
        name: `${slot} 스킬`,
        description: missing,
        cooldown: [],
        cooldownBurn: "",
        range: [],
        rangeBurn: "",
        image: { full: "" },
      })),
    };
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  function plainText(value) {
    return String(value ?? "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&ndash;/gi, "–")
      .replace(/&mdash;/gi, "—")
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/{{[^}]*}}/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function loadAccounts() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE.accounts) || "[]");
      if (!Array.isArray(value)) return [];
      return value
        .filter((account) =>
          account &&
          typeof account.gameName === "string" &&
          typeof account.tagLine === "string" &&
          ["kr", "jp1"].includes(String(account.region).toLowerCase())
        )
        .slice(0, 10)
        .map((account) => ({
          gameName: account.gameName.trim(),
          tagLine: account.tagLine.trim(),
          region: String(account.region).toLowerCase(),
        }))
        .filter((account) => account.gameName && account.tagLine);
    } catch {
      return [];
    }
  }

  function saveAccounts() {
    try {
      localStorage.setItem(STORAGE.accounts, JSON.stringify(state.accounts));
    } catch {
      showNotice("error", "브라우저 저장 실패", "브라우저 저장 공간을 확인한 뒤 다시 시도해 주세요.");
    }
  }

  function loadQueues() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE.queues) || "null");
      if (!Array.isArray(stored)) return new Set(ALL_QUEUE_IDS);
      return new Set(stored.map(Number).filter((queueId) => ALL_QUEUE_IDS.has(queueId)));
    } catch {
      return new Set(ALL_QUEUE_IDS);
    }
  }

  function saveQueues() {
    try {
      localStorage.setItem(STORAGE.queues, JSON.stringify([...state.selectedQueues]));
    } catch {
      // Queue filters remain usable for this session when storage is unavailable.
    }
  }

  function loadDraftState() {
    const empty = { role: "MIDDLE", allies: Array(4).fill(""), enemies: Array(5).fill("") };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE.draft) || "null");
      if (!saved || typeof saved !== "object") return empty;
      const roles = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"];
      return {
        role: roles.includes(saved.role) ? saved.role : "MIDDLE",
        allies: Array.from({ length: 4 }, (_, index) =>
          typeof saved.allies?.[index] === "string" ? saved.allies[index] : ""
        ),
        enemies: Array.from({ length: 5 }, (_, index) =>
          typeof saved.enemies?.[index] === "string" ? saved.enemies[index] : ""
        ),
      };
    } catch {
      return empty;
    }
  }

  function saveDraftState() {
    try {
      localStorage.setItem(STORAGE.draft, JSON.stringify(state.draft));
    } catch {
      // Draft input is still usable for the current session.
    }
  }

  function getKstWeekBounds(now = new Date()) {
    const shifted = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const weekday = shifted.getUTCDay();
    const daysSinceMonday = (weekday + 6) % 7;
    const kstMidnightAsUtc = Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate() - daysSinceMonday,
    );
    const start = kstMidnightAsUtc - 9 * 60 * 60 * 1000;
    const end = start + 7 * 24 * 60 * 60 * 1000;
    return { start, end };
  }

  function getKstMonthBounds(now = new Date()) {
    const shifted = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    const monthStartAsUtc = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1);
    const nextMonthAsUtc = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 1);
    return {
      start: monthStartAsUtc - 9 * 60 * 60 * 1000,
      end: nextMonthAsUtc - 9 * 60 * 60 * 1000,
    };
  }

  function getPeriodBounds(period = state.currentPeriod) {
    return period === "month" ? getKstMonthBounds() : getKstWeekBounds();
  }

  function periodNoun(period = state.currentPeriod) {
    return period === "month" ? "월간" : "주간";
  }

  function periodFrame(period = state.currentPeriod) {
    return period === "month" ? "이번 달" : "이번 주";
  }

  function kstDateParts(date) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    return Object.fromEntries(parts.map((part) => [part.type, part.value]));
  }

  function kstDateKey(timestamp) {
    const parts = kstDateParts(new Date(timestamp));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function formatShortDate(timestamp) {
    const parts = kstDateParts(new Date(timestamp));
    return `${Number(parts.month)}.${Number(parts.day)}`;
  }

  function getKstWeekdayIndex(timestamp = Date.now()) {
    const shifted = new Date(timestamp + 9 * 60 * 60 * 1000);
    return (shifted.getUTCDay() + 6) % 7;
  }

  function updateWeekLabels() {
    const { start, end } = getKstWeekBounds();
    const startLabel = formatShortDate(start);
    const endLabel = formatShortDate(end - 1);
    const range = `${startLabel} — ${endLabel}`;
    $("#weekRangeLabel").textContent = range;
    $("#sidebarWeekLabel").textContent = range;

    const resetDate = new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      month: "numeric",
      day: "numeric",
    }).format(new Date(end));
    $("#nextResetLabel").textContent = `다음 초기화 ${resetDate} 월요일 00:00`;

    const progress = Math.max(0, Math.min(100, ((Date.now() - start) / (end - start)) * 100));
    $("#weekProgress").style.width = `${progress}%`;
    $("#weekProgressText").textContent = `${Math.floor(progress)}%`;

    const monthBounds = getKstMonthBounds();
    const monthResetLabel = new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      month: "long",
      day: "numeric",
    }).format(new Date(monthBounds.end));
    $("#nextMonthResetLabel").textContent = `다음 초기화 ${monthResetLabel} 00:00`;
  }

  function checkWeekBoundary() {
    const currentWeekStart = getKstWeekBounds().start;
    const currentMonthStart = getKstMonthBounds().start;
    const weekChanged = currentWeekStart !== observedWeekStart;
    const monthChanged = currentMonthStart !== observedMonthStart;
    if (!weekChanged && !monthChanged) return;
    if (weekChanged) {
      observedWeekStart = currentWeekStart;
      state.weeklyStats = null;
    }
    if (monthChanged) {
      observedMonthStart = currentMonthStart;
      state.monthlyStats = null;
    }
    updateWeekLabels();
    const activeChanged = state.currentPeriod === "week" ? weekChanged : monthChanged;
    if (!activeChanged) return;
    state.actualStats = null;
    renderOverview(getDemoStats(), "demo");
    if (state.currentPeriod === "month") {
      showNotice("info", "새 달이 시작됐어요", "월간 전적을 초기화했습니다. 이번 달 데이터를 불러옵니다.");
    } else {
      showNotice("info", "새 주가 시작됐어요", "주간 전적을 초기화했습니다. 이번 주 데이터를 불러옵니다.");
    }
    if (state.apiConfigured && state.accounts.length) refreshStats();
  }

  function scheduleWeekBoundaryCheck() {
    const nextBoundary = Math.min(getKstWeekBounds().end, getKstMonthBounds().end);
    window.setTimeout(() => {
      checkWeekBoundary();
      scheduleWeekBoundaryCheck();
    }, Math.max(1000, nextBoundary - Date.now() + 100));
  }

  function getDemoMatches(period = state.currentPeriod) {
    const { start, end } = getPeriodBounds(period);
    const totalDays = Math.round((end - start) / 86400000);
    const elapsedDays = Math.max(1, Math.min(totalDays, Math.floor((Date.now() - start) / 86400000) + 1));
    const queueCycle = [420, 440, 400, 430, 490];
    const rows = [];
    let matchIndex = 0;

    for (const pick of DEMO_PICKS) {
      for (let index = 0; index < pick.games; index += 1) {
        const dayOffset = matchIndex % elapsedDays;
        const timestamp = start + dayOffset * 86400000 + 10 * 3600000 + (matchIndex % 12) * 18 * 60000;
        const win = index < pick.wins;
        const deaths = Math.max(0, pick.deaths + ((index % 3) - 1));
        rows.push({
          championId: pick.key,
          championKey: pick.id,
          win,
          kills: Math.max(0, pick.kills + ((index % 3) - 1)),
          deaths,
          assists: Math.max(0, pick.assists + ((index % 5) - 2)),
          cs: Math.max(0, pick.cs + ((index % 5) - 2) * 6),
          duration: (pick.duration + ((index % 3) - 1)) * 60,
          timestamp,
          queueId: queueCycle[matchIndex % queueCycle.length],
        });
        matchIndex += 1;
      }
    }
    return rows;
  }

  function summarizeMatches(matches) {
    const championStats = new Map();
    const days = new Map();
    let wins = 0;
    let kills = 0;
    let deaths = 0;
    let assists = 0;
    let cs = 0;
    let duration = 0;

    for (const match of matches) {
      if (match.win) wins += 1;
      kills += Number(match.kills) || 0;
      deaths += Number(match.deaths) || 0;
      assists += Number(match.assists) || 0;
      cs += Number(match.cs) || 0;
      duration += Number(match.duration) || 0;

      const championKey = String(match.championId ?? match.championKey ?? "unknown");
      if (!championStats.has(championKey)) {
        championStats.set(championKey, {
          championId: match.championId ?? null,
          championKey: match.championKey ?? "",
          games: 0,
          wins: 0,
          losses: 0,
          kills: 0,
          deaths: 0,
          assists: 0,
          cs: 0,
          duration: 0,
        });
      }
      const champion = championStats.get(championKey);
      champion.games += 1;
      champion.wins += match.win ? 1 : 0;
      champion.losses += match.win ? 0 : 1;
      champion.kills += Number(match.kills) || 0;
      champion.deaths += Number(match.deaths) || 0;
      champion.assists += Number(match.assists) || 0;
      champion.cs += Number(match.cs) || 0;
      champion.duration += Number(match.duration) || 0;

      const dayKey = kstDateKey(match.timestamp || Date.now());
      if (!days.has(dayKey)) days.set(dayKey, { date: dayKey, games: 0, wins: 0 });
      const day = days.get(dayKey);
      day.games += 1;
      day.wins += match.win ? 1 : 0;
    }

    const games = matches.length;
    const toRate = (won, played) => played ? (won / played) * 100 : 0;
    const championRows = [...championStats.values()]
      .map((champion) => ({
        championId: champion.championId,
        championKey: champion.championKey,
        games: champion.games,
        wins: champion.wins,
        losses: champion.losses,
        winRate: toRate(champion.wins, champion.games),
        kills: champion.kills,
        deaths: champion.deaths,
        assists: champion.assists,
        kda: champion.deaths ? (champion.kills + champion.assists) / champion.deaths : null,
        kdaPerfect: champion.games > 0 && champion.deaths === 0,
        avgCs: champion.games ? champion.cs / champion.games : null,
        avgDuration: champion.games ? champion.duration / champion.games : null,
      }))
      .sort((a, b) => b.games - a.games || String(a.championKey).localeCompare(String(b.championKey)));

    return {
      games,
      wins,
      losses: games - wins,
      winRate: toRate(wins, games),
      kills,
      deaths,
      assists,
      kda: deaths ? (kills + assists) / deaths : null,
      kdaPerfect: games > 0 && deaths === 0,
      avgCs: games ? cs / games : null,
      avgDuration: games ? duration / games : null,
      championCount: championRows.length,
      champions: championRows,
      days: [...days.values()],
    };
  }

  function getDemoStats() {
    const matches = getDemoMatches().filter((match) => state.selectedQueues.has(match.queueId));
    return summarizeMatches(matches);
  }

  function renderSourceBadge(source) {
    const badge = $("#sourceBadge");
    badge.className = `source-badge ${source === "riot" ? "live" : source === "loading" ? "loading" : "demo"}`;
    const label = source === "riot" ? "Riot API" : source === "loading" ? "조회 중" : "샘플 데이터";
    badge.innerHTML = `<span class="source-dot"></span>${label}`;
  }

  function showNotice(type, title, message) {
    const region = $("#noticeRegion");
    const icon = type === "error" ? "!" : type === "warning" ? "!" : "i";
    region.className = `notice-region ${type === "error" ? "error" : type === "info" ? "info" : ""}`;
    region.innerHTML =
      `<span class="notice-icon">${icon}</span>` +
      `<span class="notice-copy"><strong>${escapeHTML(title)}</strong> ${escapeHTML(message)}</span>`;
    region.hidden = false;
  }

  function clearNotice() {
    $("#noticeRegion").hidden = true;
    $("#noticeRegion").textContent = "";
  }

  function formatWinRate(rate, games) {
    if (!games) return "—";
    return `${Number(rate || 0).toFixed(1)}%`;
  }

  function formatKda(summary) {
    if (!summary || !summary.games) return "—";
    if (summary.kdaPerfect) return "∞";
    return Number(summary.kda || 0).toFixed(2);
  }

  function formatAverageCs(value, games) {
    if (!games || value == null) return "—";
    return Number(value).toFixed(1);
  }

  function formatDuration(seconds, games) {
    if (!games || seconds == null) return "—";
    const total = Math.round(Number(seconds));
    const minutes = Math.floor(total / 60);
    const remainder = total % 60;
    return remainder ? `${minutes}분 ${String(remainder).padStart(2, "0")}초` : `${minutes}분`;
  }

  function findChampion(champion) {
    const id = String(champion.championKey || "");
    const key = String(champion.championId ?? "");
    return state.champions.find((entry) => entry.id === id || String(entry.key) === key);
  }

  function championName(champion) {
    const meta = findChampion(champion);
    return meta?.name || KOREAN_NAMES[champion.championKey] || champion.championKey || "알 수 없음";
  }

  function championImageUrl(champion) {
    const meta = findChampion(champion);
    if (!state.patch || state.patch === FALLBACK_PATCH || !meta?.image?.full) return "";
    return `${DD_BASE}/cdn/${encodeURIComponent(state.patch)}/img/champion/${encodeURIComponent(meta.image.full)}`;
  }

  function renderChampionRows(summary) {
    const body = $("#championRows");
    const empty = $("#championEmpty");
    const table = $(".performance-table");

    if (!summary.champions.length) {
      body.innerHTML = "";
      empty.hidden = false;
      table.hidden = true;
      return;
    }

    empty.hidden = true;
    table.hidden = false;
    body.innerHTML = summary.champions.map((champion) => {
      const name = championName(champion);
      const image = championImageUrl(champion);
      const title = findChampion(champion)?.title || champion.championKey || "픽";
      const icon = image
        ? `<img class="champion-avatar" src="${escapeHTML(image)}" alt="" loading="lazy" data-fallback="${escapeHTML(name.slice(0, 1))}" />`
        : `<span class="champion-avatar fallback">${escapeHTML(name.slice(0, 1))}</span>`;
      const winRate = Math.max(0, Math.min(100, Number(champion.winRate) || 0));
      return `<tr>
        <td><div class="champion-cell">${icon}<span><span class="champion-name">${escapeHTML(name)}</span><span class="champion-subname">${escapeHTML(title)}</span></span></div></td>
        <td>${champion.games} <span class="table-muted">판</span></td>
        <td class="winrate-cell">
          <div class="winrate-value-row"><span class="winrate-value">${formatWinRate(champion.winRate, champion.games)}</span><span class="winrate-record">${champion.wins}W ${champion.losses}L</span></div>
          <div class="winrate-track"><span style="width:${winRate}%"></span></div>
        </td>
        <td>${formatKda(champion)}</td>
        <td>${formatAverageCs(champion.avgCs, champion.games)}</td>
      </tr>`;
    }).join("");
  }

  function renderActivityChart(summary) {
    const container = $("#weekChart");
    const daysByDate = new Map((summary.days || []).map((day) => [day.date, day]));

    let slots;
    let currentIndex;
    if (state.currentPeriod === "month") {
      const { start, end } = getKstMonthBounds();
      const weekCount = Math.round((end - start) / (7 * 86400000));
      const labels = ["1주", "2주", "3주", "4주", "5주", "6주"].slice(0, weekCount);
      slots = labels.map((label, index) => {
        const weekStart = start + index * 7 * 86400000;
        const weekEnd = Math.min(end, weekStart + 7 * 86400000);
        let games = 0;
        for (const [date, day] of daysByDate) {
          const timestamp = new Date(`${date}T00:00:00+09:00`).getTime();
          if (timestamp >= weekStart && timestamp < weekEnd) games += day.games;
        }
        return { label, games };
      });
      currentIndex = slots.findIndex((_, index) => {
        const weekStart = start + index * 7 * 86400000;
        const weekEnd = Math.min(end, weekStart + 7 * 86400000);
        return Date.now() >= weekStart && Date.now() < weekEnd;
      });
    } else {
      const { start } = getKstWeekBounds();
      const labels = ["월", "화", "수", "목", "금", "토", "일"];
      slots = labels.map((label, index) => {
        const date = start + index * 86400000;
        const key = kstDateKey(date);
        return { label, date, key, games: daysByDate.get(key)?.games || 0 };
      });
      currentIndex = getKstWeekdayIndex();
    }

    const max = Math.max(1, ...slots.map((day) => day.games));
    container.innerHTML = slots.map((day, index) => {
      const height = day.games ? Math.max(4, (day.games / max) * 55) : 2;
      const isCurrent = index === currentIndex;
      return `<div class="chart-day" title="${escapeHTML(`${day.label} · ${day.games}경기`)}">
        <div class="chart-bar-area"><span class="chart-bar${isCurrent ? " today" : ""}" style="height:${height}px"></span></div>
        <span class="chart-day-label${isCurrent ? " today" : ""}">${day.label}</span>
      </div>`;
    }).join("");
  }

  function loadAdvisoryCatalog() {
    if (state.itemCatalog || state.advisoryCatalogFailed || state.advisoryCatalogPromise) return;
    if (!state.patch || state.patch === FALLBACK_PATCH) return;

    const version = state.patch;
    state.advisoryCatalogPromise = Promise.all([
      fetch(`${DD_BASE}/cdn/${encodeURIComponent(version)}/data/ko_KR/item.json`).then((response) => {
        if (!response.ok) throw new Error("아이템 이름을 불러오지 못했습니다.");
        return response.json();
      }),
      fetch(`${DD_BASE}/cdn/${encodeURIComponent(version)}/data/ko_KR/runesReforged.json`).then((response) => {
        if (!response.ok) throw new Error("룬 이름을 불러오지 못했습니다.");
        return response.json();
      }),
    ]).then(([items, runeStyles]) => {
      state.itemCatalog = new Map(
        Object.entries(items.data || {}).map(([id, item]) => [Number(id), item]),
      );
      state.runeCatalog = new Map();
      for (const style of Array.isArray(runeStyles) ? runeStyles : []) {
        state.runeCatalog.set(Number(style.id), { name: style.name, icon: style.icon });
        for (const slot of style.slots || []) {
          for (const rune of slot.runes || []) {
            state.runeCatalog.set(Number(rune.id), { name: rune.name, icon: rune.icon });
          }
        }
      }
    }).catch(() => {
      state.itemCatalog = new Map();
      state.runeCatalog = new Map();
      state.advisoryCatalogFailed = true;
    }).finally(() => {
      state.advisoryCatalogPromise = null;
      if (state.currentSummary && state.currentCoaching) {
        renderCoaching(state.currentSummary, state.currentCoaching, state.currentSource);
      }
    });
  }

  function coachingCard({ kind, label, title, body, action = "", sample = "" }) {
    return { kind, label, title, body, action, sample };
  }

  function buildCoachingCards(summary, coaching, source) {
    const cards = [];
    const champions = Array.isArray(summary.champions) ? summary.champions : [];
    const reliablePicks = champions.filter((champion) => champion.games >= 5);
    const sortedPicks = [...reliablePicks].sort((a, b) => b.winRate - a.winRate);
    const bestPick = sortedPicks[0];
    const needsReview = [...reliablePicks]
      .filter((champion) => champion.winRate < 50 && champion.championId !== bestPick?.championId)
      .sort((a, b) => a.winRate - b.winRate)[0];

    if (bestPick) {
      const name = championName(bestPick);
      cards.push(coachingCard({
        kind: "pick",
        label: "주력 픽 후보",
        title: `${name} 숙련도를 이어가세요`,
        body: `${bestPick.games}판 ${formatWinRate(bestPick.winRate, bestPick.games)} 승률입니다. 다음 주에도 같은 챔피언으로 표본을 더 모아 추세를 확인해 보세요.`,
        action: `${bestPick.wins}승 ${bestPick.losses}패`,
        sample: `${bestPick.games}판`,
      }));
    } else if (summary.games) {
      cards.push(coachingCard({
        kind: "sample",
        label: "표본 수집",
        title: "챔피언별 기록을 더 모아보세요",
        body: "챔피언별 5판 이상 플레이하면 승률을 바탕으로 주력 픽과 복습 후보를 제안합니다.",
        sample: `${summary.games}경기`,
      }));
    }

    if (needsReview) {
      cards.push(coachingCard({
        kind: "review",
        label: "복습 후보",
        title: `${championName(needsReview)} 경기를 돌아보세요`,
        body: `${needsReview.games}판 ${formatWinRate(needsReview.winRate, needsReview.games)} 승률입니다. 다음 3판은 교전 전 스킬 쿨다운과 라인 우선권을 확인해 보세요.`,
        action: `${needsReview.wins}승 ${needsReview.losses}패`,
        sample: `${needsReview.games}판`,
      }));
    }

    if (source === "demo") {
      const averageCsPerMinute = summary.avgCs && summary.avgDuration
        ? summary.avgCs / (summary.avgDuration / 60)
        : null;
      if (averageCsPerMinute != null) {
        cards.push(coachingCard({
          kind: "farm",
          label: "파밍 참고치",
          title: `평균 약 ${averageCsPerMinute.toFixed(1)} CS/분`,
          body: "평균 CS와 평균 경기 시간을 이용한 샘플 추정치입니다. 실제 역할별 기록으로 바꾸면 더 정확한 목표를 제안할 수 있어요.",
          sample: "샘플",
        }));
      }
      return cards.slice(0, 4);
    }

    const lane = (coaching?.laneByRole || []).find((entry) =>
      (entry.at10?.games || 0) >= 2 || (entry.at14?.games || 0) >= 2
    );
    if (lane) {
      const minute = (lane.at10?.games || 0) >= 2 ? 10 : 14;
      const phase = lane[`at${minute}`];
      const roleName = POSITION_LABELS[lane.role] || lane.role;
      const goldDiff = Number(phase.avgGoldDiff) || 0;
      const csDiff = Number(phase.avgCsDiff) || 0;
      const behind = goldDiff <= -300 || csDiff <= -8;
      cards.push(coachingCard({
        kind: behind ? "lane" : "progress",
        label: `${roleName} 라인전`,
        title: `${minute}분 지표를 점검하세요`,
        body: `${phase.games}경기에서 상대 ${roleName} 대비 평균 CS ${csDiff > 0 ? "+" : ""}${csDiff.toFixed(1)}, 골드 ${goldDiff > 0 ? "+" : ""}${Math.round(goldDiff)} 차이였습니다. ${behind ? "첫 귀환과 웨이브 정리 타이밍을 복기해 보세요." : "현재 라인전 흐름을 유지해 보세요."}`,
        sample: `${phase.games}판`,
      }));
    }

    const deathReview = coaching?.deathReview;
    if (deathReview?.deathsBeforeEnemyObjective > 0) {
      cards.push(coachingCard({
        kind: "objective",
        label: "오브젝트 타이밍",
        title: "용·바론 전 사망을 복기하세요",
        body: `분석한 최근 경기에서 사망 후 60초 안에 상대가 드래곤 또는 바론을 처치한 장면이 ${deathReview.deathsBeforeEnemyObjective}회 있었습니다. 오브젝트 1분 전 귀환과 시야 확보를 목표로 해보세요.`,
        sample: `${coaching.timelineGames}개 타임라인`,
      }));
    } else if (deathReview?.soloDeaths >= 3) {
      cards.push(coachingCard({
        kind: "safety",
        label: "생존 점검",
        title: "혼자 끊긴 장면을 복기하세요",
        body: `최근 타임라인 분석에서 단독 사망이 ${deathReview.soloDeaths}회 확인됐습니다. 시야가 없는 구역에 들어가기 전 팀 위치를 확인해 보세요.`,
        sample: `${coaching.timelineGames}개 타임라인`,
      }));
    }

    const weakMatchup = (coaching?.matchups || [])
      .filter((matchup) => matchup.games >= 3 && matchup.winRate < 45)
      .sort((a, b) => a.winRate - b.winRate)[0];
    if (weakMatchup) {
      const opponentName = championName({
        championId: weakMatchup.opponentChampionId,
        championKey: weakMatchup.opponentChampionKey,
      });
      const roleName = POSITION_LABELS[weakMatchup.role] || weakMatchup.role;
      cards.push(coachingCard({
        kind: "matchup",
        label: "상성 복습",
        title: `${opponentName} 상대 기록`,
        body: `${roleName}에서 ${weakMatchup.games}판 ${formatWinRate(weakMatchup.winRate, weakMatchup.games)} 승률입니다. 상대 스킬 사거리와 첫 귀환 타이밍을 복습해 보세요.`,
        sample: `${weakMatchup.games}판`,
      }));
    }

    if (!deathReview?.deathsBeforeEnemyObjective && deathReview?.objectiveParticipations > 0) {
      cards.push(coachingCard({
        kind: "objective",
        label: "오브젝트 참여",
        title: "목표물 교전 참여를 기록했어요",
        body: `분석한 최근 경기에서 드래곤·전령·바론 처치 이벤트에 ${deathReview.objectiveParticipations}회 참여했습니다. 다음에는 오브젝트 생성 전 시야 준비를 이어가 보세요.`,
        sample: `${coaching.timelineGames}개 타임라인`,
      }));
    }

    const mainRole = (coaching?.roles || []).find((entry) =>
      entry.games >= 3 && entry.role !== "UNKNOWN" && entry.role !== "NONE"
    );
    if (mainRole) {
      const roleName = POSITION_LABELS[mainRole.role] || mainRole.role;
      const csPerMinute = mainRole.avgCsPerMinute;
      if (csPerMinute != null && !["UTILITY", "JUNGLE"].includes(mainRole.role) && csPerMinute < 5.5) {
        cards.push(coachingCard({
          kind: "farm",
          label: `${roleName} 파밍`,
          title: `평균 ${csPerMinute.toFixed(1)} CS/분`,
          body: `같은 포지션 ${mainRole.games}경기 기준입니다. 다음 경기에는 라인전 종료 전 미니언 웨이브를 놓치지 않는 목표를 세워보세요.`,
          sample: `${mainRole.games}판`,
        }));
      } else if (mainRole.avgVisionScore != null) {
        cards.push(coachingCard({
          kind: "vision",
          label: `${roleName} 시야`,
          title: `평균 시야 점수 ${mainRole.avgVisionScore.toFixed(1)}`,
          body: `와드 설치 ${Number(mainRole.avgWardsPlaced || 0).toFixed(1)}개, 제어 와드 ${Number(mainRole.avgControlWardsPlaced || 0).toFixed(1)}개/경기입니다. 주요 오브젝트 생성 전 시야 점검을 루틴으로 만들어 보세요.`,
          sample: `${mainRole.games}판`,
        }));
      }
      if (mainRole.avgKillParticipation != null && mainRole.avgKillParticipation < 0.35) {
        cards.push(coachingCard({
          kind: "team",
          label: "팀 교전",
          title: `킬 관여율 ${Math.round(mainRole.avgKillParticipation * 100)}%`,
          body: `${roleName} 경기에서 팀 교전 참여가 낮게 나타났습니다. 무리한 합류보다는 오브젝트 타이밍에 맞춘 위치 선정을 복기해 보세요.`,
          sample: `${mainRole.games}판`,
        }));
      }
    }

    const buildChampion = (coaching?.builds || []).find((entry) => entry.games >= 5);
    if (buildChampion && state.itemCatalog) {
      const item = (buildChampion.items || []).find((entry) => entry.games >= 3);
      const keystone = (buildChampion.keystones || []).find((entry) => entry.games >= 3);
      if (item) {
        const itemName = state.itemCatalog.get(Number(item.id))?.name || `아이템 ${item.id}`;
        cards.push(coachingCard({
          kind: "build",
          label: "빌드 관찰",
          title: `${championName(buildChampion)} · ${itemName}`,
          body: `${item.games}경기에서 선택했고 그중 ${item.wins}승(${formatWinRate(item.winRate, item.games)})입니다. 자주 등장한 구매 패턴일 뿐, 승패의 원인으로 단정하지 않습니다.`,
          sample: `${item.games}판`,
        }));
      } else if (keystone) {
        const runeName = state.runeCatalog?.get(Number(keystone.id))?.name || `룬 ${keystone.id}`;
        cards.push(coachingCard({
          kind: "build",
          label: "룬 선택 관찰",
          title: `${championName(buildChampion)} · ${runeName}`,
          body: `${keystone.games}경기에서 선택했고 그중 ${keystone.wins}승(${formatWinRate(keystone.winRate, keystone.games)})입니다. 결과와 함께 나타난 패턴으로 참고해 주세요.`,
          sample: `${keystone.games}판`,
        }));
      }
    }

    return cards.slice(0, 6);
  }

  function renderCoaching(summary, coaching, source) {
    const list = $("#coachingList");
    if (!list) return;
    state.currentSummary = summary;
    state.currentCoaching = coaching || null;
    state.currentSource = source;

    if (source === "riot" && coaching?.builds?.length && !state.itemCatalog && !state.advisoryCatalogFailed) {
      loadAdvisoryCatalog();
    }

    const cards = summary?.games ? buildCoachingCards(summary, coaching, source) : [];
    $("#coachingCoverage").textContent = source === "riot"
      ? `${summary?.games || 0}경기 · 타임라인 ${coaching?.timelineGames || 0}개`
      : "샘플 분석";
    list.innerHTML = cards.length
      ? cards.map((card) => `<article class="coaching-card ${escapeHTML(card.kind)}">
          <div class="coaching-card-meta"><span class="coaching-card-mark">✦</span><span>${escapeHTML(card.label)}</span><small>${escapeHTML(card.sample || "")}</small></div>
          <h3>${escapeHTML(card.title)}</h3>
          <p>${escapeHTML(card.body)}</p>
          ${card.action ? `<div class="coaching-card-action">${escapeHTML(card.action)}</div>` : ""}
        </article>`).join("")
      : `<div class="coaching-empty">${summary?.games ? "현재 표본으로 만들 수 있는 조언이 부족합니다. 경기를 더 플레이하면 분석이 구체화됩니다." : `${periodFrame()} 경기를 불러오면 연습 조언을 보여드립니다.`}</div>`;

    $("#coachingFootnote").textContent = source === "riot"
      ? `전적 ${summary.games}경기 기준. 라인전·사망 타이밍은 계정별 최근 ${coaching?.timelineLimitPerAccount || 3}경기 타임라인을 분석하며, 패턴은 인과관계가 아닌 복습 단서입니다.`
      : "샘플 데이터를 이용한 미리보기입니다. 실제 Riot 전적을 연결하면 개인 기록에 맞춘 조언으로 바뀝니다.";
  }

  function loadAdvisoryCatalog() {
    if (state.itemCatalog || state.advisoryCatalogFailed || state.advisoryCatalogPromise) return;
    if (!state.patch || state.patch === FALLBACK_PATCH) return;
    const version = state.patch;
    state.advisoryCatalogPromise = Promise.all([
      fetch(`${DD_BASE}/cdn/${encodeURIComponent(version)}/data/ko_KR/item.json`).then((response) => {
        if (!response.ok) throw new Error("아이템 이름을 불러오지 못했습니다.");
        return response.json();
      }),
      fetch(`${DD_BASE}/cdn/${encodeURIComponent(version)}/data/ko_KR/runesReforged.json`).then((response) => {
        if (!response.ok) throw new Error("룬 이름을 불러오지 못했습니다.");
        return response.json();
      }),
    ]).then(([items, runeStyles]) => {
      state.itemCatalog = new Map(Object.entries(items.data || {}).map(([id, item]) => [Number(id), item]));
      state.runeCatalog = new Map();
      for (const style of Array.isArray(runeStyles) ? runeStyles : []) {
        state.runeCatalog.set(Number(style.id), { name: style.name, icon: style.icon });
        for (const slot of style.slots || []) {
          for (const rune of slot.runes || []) {
            state.runeCatalog.set(Number(rune.id), { name: rune.name, icon: rune.icon });
          }
        }
      }
    }).catch(() => {
      state.itemCatalog = new Map();
      state.runeCatalog = new Map();
      state.advisoryCatalogFailed = true;
    }).finally(() => {
      state.advisoryCatalogPromise = null;
      if (state.currentSummary && state.currentCoaching) {
        renderCoaching(state.currentSummary, state.currentCoaching, state.currentSource);
      }
    });
  }

  function getAccountKey(account) {
    return `${String(account.gameName).toLocaleLowerCase()}#${String(account.tagLine).toLocaleLowerCase()}@${String(account.region).toLowerCase()}`;
  }

  function renderAccountList() {
    $("#accountCount").textContent = `${state.accounts.length} / 10`;
    const list = $("#accountList");
    if (!state.accounts.length) {
      list.innerHTML = `<div class="account-empty"><span class="account-empty-icon">＋</span><span><strong>아직 등록된 계정이 없어요</strong><span>Riot ID를 추가하면 실제 전적을 불러올 수 있어요.</span></span></div>`;
      return;
    }

    const liveByKey = new Map(
      (state.actualStats?.accounts || []).map((account) => [
        `${String(account.gameName).toLocaleLowerCase()}#${String(account.tagLine).toLocaleLowerCase()}@${String(account.region).toLowerCase()}`,
        account,
      ]),
    );

    list.innerHTML = state.accounts.map((account, index) => {
      const summary = liveByKey.get(getAccountKey(account));
      const region = account.region === "jp1" ? "JP1 · 일본" : "KR · 한국";
      const displayName = `${account.gameName}#${account.tagLine}`;
      const metric = summary?.error
        ? `<span class="account-chip-metrics account-chip-error">조회 오류</span>`
        : summary
          ? `<span class="account-chip-metrics" title="${summary.games}판 · ${summary.wins}승 ${summary.losses}패">
              <strong>${summary.games}판</strong>
              <span class="account-chip-winrate">${formatWinRate(summary.winRate, summary.games)}</span>
              <small>${summary.wins}W ${summary.losses}L</small>
            </span>`
          : `<span class="account-chip-metrics account-chip-pending">조회 대기</span>`;
      return `<div class="account-chip">
        <span class="account-avatar">${escapeHTML(account.gameName.slice(0, 1).toUpperCase())}</span>
        <span class="account-chip-copy"><span class="account-chip-name" title="${escapeHTML(displayName)}">${escapeHTML(displayName)}</span><span class="account-chip-region">${region}</span></span>
        ${metric}
        <button type="button" class="account-remove" data-remove-account="${index}" aria-label="${escapeHTML(displayName)} 계정 삭제" title="계정 삭제">×</button>
      </div>`;
    }).join("");
  }

  function renderPeriodLabels() {
    const { start, end } = getPeriodBounds();
    $("#weekRangeLabel").textContent = `${formatShortDate(start)} — ${formatShortDate(end - 1)}`;
    $("#weekPillSmall").textContent = `${periodNoun()} 집계 기간`;
    $("#overviewPeriodWord").textContent = periodFrame();
    $("#coachingTitle").textContent = `${periodFrame()} 연습 조언`;
    $("#coachingKicker").textContent = state.currentPeriod === "month" ? "MONTHLY COACHING" : "WEEKLY COACHING";
    $("#activityKicker").textContent = state.currentPeriod === "month" ? "MONTHLY ACTIVITY" : "WEEKLY ACTIVITY";
    $("#activityGamesLabel").textContent = `${periodFrame()} 경기`;
    $("#championEmptyCopy").textContent = `${periodFrame()} 경기를 플레이하면 챔피언 통계가 여기에 표시됩니다.`;
    $("#weekChart").setAttribute("aria-label", state.currentPeriod === "month" ? "주차별 경기 수" : "요일별 경기 수");
  }

  function renderOverview(summary, source = "demo", coaching = null) {
    state.currentSummary = summary;
    state.currentCoaching = coaching;
    state.currentSource = source;
    renderPeriodLabels();
    $("#metricGames").textContent = Number(summary.games || 0).toLocaleString("ko-KR");
    $("#metricWinrate").textContent = formatWinRate(summary.winRate, summary.games);
    $("#metricWins").textContent = Number(summary.wins || 0).toLocaleString("ko-KR");
    $("#metricLosses").textContent = Number(summary.losses || 0).toLocaleString("ko-KR");
    $("#metricChampionCount").textContent = Number(summary.championCount ?? summary.champions?.length ?? 0).toLocaleString("ko-KR");
    $("#metricGamesFoot").textContent = state.selectedQueues.size ? "선택 모드 기준" : "선택된 게임 모드 없음";
    $("#metricWinrateFoot").textContent = `${Number(summary.wins || 0)}승 / ${Number(summary.games || 0)}경기`;
    $("#metricRecordFoot").textContent = summary.games ? `${periodFrame()} 전적` : "경기 기록 없음";
    $("#metricChampionFoot").textContent = summary.championCount ? `${summary.championCount}개 챔피언 사용` : "아직 플레이한 챔피언이 없어요";
    $("#activityGames").textContent = Number(summary.games || 0).toLocaleString("ko-KR");
    $("#activityTrend").textContent = `KST · ${formatShortDate(getPeriodBounds().start)} 시작`;
    $("#qualityKda").textContent = formatKda(summary);
    $("#qualityCs").textContent = formatAverageCs(summary.avgCs, summary.games);
    $("#qualityDuration").textContent = formatDuration(summary.avgDuration, summary.games);
    $("#qualityFooter").textContent = summary.games
      ? `총 ${summary.games}경기의 평균 지표 · 계정별 합산`
      : `${periodFrame()} 경기를 플레이하면 요약을 계산합니다.`;
    renderChampionRows(summary);
    renderActivityChart(summary);
    renderSourceBadge(source);
    renderAccountList();
    renderCoaching(summary, coaching, source);
  }

  function renderQueueFilters() {
    $$(".queue-chip[data-queue-group]").forEach((button) => {
      const group = button.dataset.queueGroup;
      const selected = QUEUE_GROUPS[group].some((queueId) => state.selectedQueues.has(queueId));
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function renderPeriodChips() {
    $$(".period-chip[data-period]").forEach((button) => {
      const selected = button.dataset.period === state.currentPeriod;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function switchPeriod(period) {
    if (!["week", "month"].includes(period) || period === state.currentPeriod) return;
    state.currentPeriod = period;
    renderPeriodChips();
    const cached = period === "month" ? state.monthlyStats : state.weeklyStats;
    if (cached) {
      state.actualStats = cached;
      renderOverview(cached.total || summarizeMatches([]), "riot", cached.coaching);
      if (cached.warnings?.length) {
        showNotice("warning", "조회 결과를 확인해 주세요", cached.warnings.join(" "));
      } else if (cached.errors?.length) {
        const first = cached.errors[0];
        const extra = cached.errors.length > 1 ? ` 외 ${cached.errors.length - 1}개 계정` : "";
        showNotice("warning", "일부 계정을 조회하지 못했어요", `${first.riotId || "계정"}${extra}: ${first.message} 나머지 조회 결과는 표시 중입니다.`);
      }
    } else if (!state.apiConfigured || !state.accounts.length || !state.selectedQueues.size) {
      state.actualStats = null;
      renderOverview(getDemoStats(), "demo");
    } else {
      refreshStats();
    }
  }

  function regionLabel(region) {
    return region === "jp1" ? "JP1 · 일본" : "KR · 한국";
  }

  function openAccountDialog() {
    const dialog = $("#accountDialog");
    $("#dialogError").hidden = true;
    $("#riotIdInput").value = "";
    $("#accountRegion").value = "kr";
    if (state.accounts.length >= 10) {
      showNotice("warning", "계정 한도에 도달했어요", "Riot ID는 최대 10개까지 등록할 수 있습니다. 기존 계정을 삭제한 뒤 추가해 주세요.");
      return;
    }
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    $("#riotIdInput").focus();
  }

  function closeAccountDialog() {
    const dialog = $("#accountDialog");
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
  }

  function setDialogError(message) {
    const error = $("#dialogError");
    error.textContent = message;
    error.hidden = false;
  }

  function parseRiotId(value) {
    const separator = value.lastIndexOf("#");
    if (separator <= 0 || separator === value.length - 1) return null;
    const gameName = value.slice(0, separator).trim();
    const tagLine = value.slice(separator + 1).trim();
    if (!gameName || !tagLine) return null;
    return { gameName, tagLine };
  }

  function handleAddAccount(event) {
    event.preventDefault();
    const parsed = parseRiotId($("#riotIdInput").value.trim());
    if (!parsed) {
      setDialogError("Riot ID를 게임이름#태그라인 형식으로 입력해 주세요.");
      return;
    }
    if (state.accounts.length >= 10) {
      setDialogError("계정은 최대 10개까지 등록할 수 있습니다.");
      return;
    }
    const account = {
      ...parsed,
      region: $("#accountRegion").value,
    };
    if (state.accounts.some((existing) => getAccountKey(existing) === getAccountKey(account))) {
      setDialogError("같은 Riot ID와 지역이 이미 등록되어 있습니다.");
      return;
    }

    state.accounts.push(account);
    saveAccounts();
    state.actualStats = null;
    renderOverview(getDemoStats(), "demo");
    closeAccountDialog();

    if (state.apiConfigured) {
      showNotice("info", "계정을 추가했어요", "현재 전적을 Riot API에서 불러옵니다.");
      refreshStats();
    } else {
      showNotice("info", "계정을 저장했어요", "실제 전적 조회를 위해 프로젝트의 .env에 RIOT_API_KEY를 설정한 뒤 서버를 다시 실행해 주세요. 현재 수치는 샘플 데이터입니다.");
    }
  }

  function handleRemoveAccount(index) {
    const account = state.accounts[index];
    if (!account) return;
    state.accounts.splice(index, 1);
    saveAccounts();
    state.actualStats = null;
    renderAccountList();
    if (state.apiConfigured && state.accounts.length) {
      refreshStats();
    } else {
      renderOverview(getDemoStats(), "demo");
      showNotice("info", "계정을 삭제했어요", "삭제한 Riot ID는 이 브라우저의 계정 목록에서 제거했습니다.");
    }
  }

  async function checkServerStatus() {
    try {
      const response = await fetch("/api/status", { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("서버 상태를 확인할 수 없습니다.");
      const status = await response.json();
      state.serverAvailable = true;
      state.apiConfigured = Boolean(status.apiConfigured);
      return status;
    } catch {
      state.serverAvailable = false;
      state.apiConfigured = false;
      return null;
    }
  }

  async function refreshStats() {
    if (state.loadingStats) return;
    if (!state.selectedQueues.size) {
      state.actualStats = null;
      renderOverview(summarizeMatches([]), "demo");
      showNotice("info", "게임 모드를 선택해 주세요", "통계를 보려면 솔로·듀오, 자유 랭크, 일반 게임 중 하나 이상을 선택하세요.");
      return;
    }
    if (!state.accounts.length) {
      state.actualStats = null;
      renderOverview(getDemoStats(), "demo");
      showNotice("info", "Riot ID를 먼저 등록해 주세요", "계정 관리에서 최대 10개의 Riot ID를 추가할 수 있습니다. 현재 화면은 샘플 데이터입니다.");
      return;
    }
    if (!state.apiConfigured) {
      state.actualStats = null;
      renderOverview(getDemoStats(), "demo");
      const detail = state.serverAvailable
        ? "프로젝트의 .env에 RIOT_API_KEY를 설정하고 서버를 다시 실행하면 실제 전적을 조회할 수 있습니다. 현재 화면은 샘플 데이터입니다."
        : "npm start로 로컬 서버를 실행하고 .env에 RIOT_API_KEY를 설정하면 실제 전적을 조회할 수 있습니다. 현재 화면은 샘플 데이터입니다.";
      showNotice("info", "Riot API 키가 설정되지 않았어요", detail);
      return;
    }

    state.loadingStats = true;
    const requestedPeriod = state.currentPeriod;
    const requestedPeriodStart = getPeriodBounds().start;
    const refreshButton = $("#refreshButton");
    refreshButton.disabled = true;
    refreshButton.classList.add("is-spinning");
    renderSourceBadge("loading");
    clearNotice();
    try {
      const endpoint = requestedPeriod === "month" ? "/api/monthly-stats" : "/api/weekly-stats";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          accounts: state.accounts,
          queueIds: [...state.selectedQueues],
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(result.error || "전적을 불러오지 못했습니다.");
        error.errors = result.errors;
        throw error;
      }
      if (requestedPeriodStart !== getPeriodBounds(requestedPeriod).start) return;
      if (requestedPeriod === "month") state.monthlyStats = result;
      else state.weeklyStats = result;
      state.actualStats = result;
      renderOverview(result.total || summarizeMatches([]), "riot", result.coaching);
      if (result.errors?.length) {
        const first = result.errors[0];
        const extra = result.errors.length > 1 ? ` 외 ${result.errors.length - 1}개 계정` : "";
        showNotice("warning", "일부 계정을 조회하지 못했어요", `${first.riotId || "계정"}${extra}: ${first.message} 나머지 조회 결과는 표시 중입니다.`);
      } else if (result.warnings?.length) {
        showNotice("warning", "조회 결과를 확인해 주세요", result.warnings.join(" "));
      }
    } catch (error) {
      state.actualStats = null;
      renderOverview(getDemoStats(), "demo");
      const details = Array.isArray(error.errors) && error.errors.length
        ? `${error.message} ${error.errors[0].message || ""}`
        : error.message;
      showNotice("error", "전적을 불러오지 못했어요", `${details} API 키와 Riot ID를 확인한 뒤 새로고침을 눌러 다시 시도해 주세요. 현재 표시는 샘플 데이터입니다.`);
    } finally {
      state.loadingStats = false;
      refreshButton.disabled = false;
      refreshButton.classList.remove("is-spinning");
      if (requestedPeriodStart !== getPeriodBounds(requestedPeriod).start) {
        checkWeekBoundary();
      }
    }
  }

  function setView(viewName) {
    if (!["overview", "champions", "draft"].includes(viewName)) return;
    state.activeView = viewName;
    $("#overviewView").hidden = viewName !== "overview";
    $("#championsView").hidden = viewName !== "champions";
    $("#draftView").hidden = viewName !== "draft";
    $$(".nav-link[data-view]").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === viewName);
    });
    $("#breadcrumbTitle").textContent = viewName === "champions"
      ? "스킬 도감"
      : viewName === "draft" ? "픽 추천" : "전적 분석";
    if (viewName === "champions") {
      $("#championSearch").focus({ preventScroll: true });
      selectChampion(state.selectedChampionId);
    } else if (viewName === "draft") {
      renderDraftInputs();
      renderDraftRecommendations();
    }
  }

  function dataDragonImage(kind, full) {
    if (!full || !state.patch || state.patch === FALLBACK_PATCH) return "";
    return `${DD_BASE}/cdn/${encodeURIComponent(state.patch)}/img/${kind}/${encodeURIComponent(full)}`;
  }

  function getDamageLabel(championId, key) {
    return DAMAGE_TAGS[championId]?.[key.toLowerCase()] || "피해 유형 미확인";
  }

  function damageClass(label) {
    if (label.includes("미확인")) return "type-unknown";
    if (label.includes("고정") && (label.includes("마법") || label.includes("물리"))) return "type-mixed";
    if (label.includes("고정")) return "type-true";
    if (label.includes("물리") && label.includes("마법")) return "type-mixed";
    if (label.includes("물리")) return "type-physical";
    if (label.includes("마법")) return "type-magic";
    return "type-unknown";
  }

  function formatCooldown(spell) {
    if (spell?.cooldownBurn && spell.cooldownBurn !== "0") {
      return plainText(spell.cooldownBurn).replace(/\s*\/\s*/g, " / ");
    }
    const values = Array.isArray(spell?.cooldown) ? spell.cooldown.filter((value) => Number(value) > 0) : [];
    if (!values.length) return "";
    return values.map((value) => {
      const number = Number(value);
      return Number.isInteger(number) ? String(number) : number.toFixed(1).replace(/\.0$/, "");
    }).join(" / ");
  }

  function formatRange(spell) {
    const values = Array.isArray(spell?.range) ? spell.range.filter((value) => Number(value) > 0) : [];
    const unique = [...new Set(values.map(Number))];
    if (unique.length) return unique.map((value) => String(value)).join(" / ");
    const burn = plainText(spell?.rangeBurn || "");
    if (burn && burn !== "0") return burn;
    return "";
  }

  function hasNumberAtLeast(value, threshold) {
    return (String(value || "").match(/\d+(?:\.\d+)?/g) || [])
      .map(Number)
      .some((number) => number >= threshold);
  }

  function renderDetailBlock(details, loading, error) {
    if (!details && !loading && !error) return "";
    if (details?.available) {
      const detailText = String(details.description || "").trim();
      const extraLines = [];
      if (details.cooldown && !/(재사용|쿨다운)/.test(detailText)) {
        extraLines.push(`내부 재사용 대기시간: ${details.cooldown}.`);
      }
      if (details.range && !/사거리/.test(detailText)) {
        extraLines.push(`표시 사거리: ${details.range} 게임 거리.`);
      }
      if (details.cost && !/소모/.test(detailText)) {
        extraLines.push(`자원 소모: ${details.cost}.`);
      }
      const fullText = [detailText, ...extraLines].filter(Boolean).join("\n\n");
      return `<div class="passive-detail-panel">
        <div class="passive-detail-heading">
          <span><i class="passive-detail-dot"></i>숫자 포함 상세 설명</span>
          <small>${escapeHTML(details.source || "최신 게임 데이터")}</small>
        </div>
        <p class="passive-detail-copy">${escapeHTML(fullText || "상세 설명을 제공하지 않습니다.")}</p>
      </div>`;
    }

    if (loading) {
      return `<div class="passive-detail-panel passive-loading">
        <div class="passive-detail-heading"><span><i class="passive-detail-dot"></i>수치 상세 불러오는 중</span><small>최신 게임 데이터</small></div>
        <div class="passive-loading-track"><span></span></div>
      </div>`;
    }

    const message = error || details?.message || "기본 설명만 표시 중입니다. 연결을 확인한 뒤 챔피언을 다시 선택해 주세요.";
    return `<div class="passive-detail-panel passive-unavailable">
      <div class="passive-detail-heading"><span>수치 상세를 불러오지 못했습니다</span><small>기본 설명 표시 중</small></div>
      <p class="passive-detail-copy">${escapeHTML(message)}</p>
    </div>`;
  }

  function createSkillCard({
    key,
    spell,
    championId,
    passive = false,
    passiveDetails = null,
    passiveLoading = false,
    passiveError = "",
    spellDetails = null,
    spellLoading = false,
    spellError = "",
  }) {
    const slot = passive ? "passive" : key.toLowerCase();
    const damage = getDamageLabel(championId, slot);
    const imageUrl = dataDragonImage(passive ? "passive" : "spell", spell?.image?.full);
    const icon = imageUrl
      ? `<img class="skill-icon" src="${escapeHTML(imageUrl)}" alt="" loading="lazy" data-fallback="${escapeHTML(passive ? "P" : key)}" />`
      : `<span class="skill-icon">${escapeHTML(passive ? "P" : key)}</span>`;
    const abilityName = plainText(spell?.name || (passive ? "패시브" : `${key} 스킬`));
    const description = plainText(spell?.description || "설명을 제공하지 않는 스킬입니다.");
    const range = passive ? "" : formatRange(spell);
    const cooldown = passive ? "" : formatCooldown(spell);
    const damageTag = `<span class="skill-tag ${damageClass(damage)}">${escapeHTML(damage)}</span>`;
    const rangeWarning = !passive && hasNumberAtLeast(range, 650);
    const cooldownWarning = !passive && hasNumberAtLeast(cooldown, 10);
    const safeDescription = escapeHTML(description || "스킬 설명을 제공하지 않습니다.");
    const details = passive ? passiveDetails : spellDetails;
    const detailLoading = passive ? passiveLoading : spellLoading;
    const detailError = passive ? passiveError : spellError;
    const descriptionMarkup = details?.available
      ? ""
      : passive
        ? `<p class="skill-desc">${safeDescription}</p>`
        : `<details class="skill-description-disclosure">
            <summary class="skill-description-toggle">
              <span class="skill-disclosure-label"><span class="label-closed">자세히 보기</span><span class="label-open">접기</span></span>
            </summary>
            <p class="skill-desc">${safeDescription}</p>
          </details>`;
    const skillTags = !passive
      ? `<div class="skill-tags">
          <span class="skill-tag${rangeWarning ? " is-warning" : ""}">${escapeHTML(range ? `사거리 ${range}` : "사거리 미확인")}</span>
          <span class="skill-tag${cooldownWarning ? " is-warning" : ""}">${escapeHTML(cooldown ? `재사용 ${cooldown}초` : "재사용 미확인")}</span>
          ${damageTag}
        </div>`
      : "";
    const detailBlock = renderDetailBlock(details, detailLoading, detailError);

    return `<article class="skill-card${passive ? " passive-card" : ""}">
      <div class="skill-card-head">
        ${icon}
        <span class="skill-key${passive ? " passive-key" : ""}">${passive ? "PASSIVE" : key}</span>
        <span class="skill-name-wrap"><h3>${escapeHTML(abilityName)}</h3><span>${passive ? "기본 지속 효과" : `${key} 스킬 · ${key === "R" ? "최대 3레벨" : "최대 5레벨"}`}</span></span>
      </div>
       ${descriptionMarkup}
       ${skillTags}
       ${detailBlock}
     </article>`;
  }

  function renderChampionDetails(champion) {
    if (!champion) return;
    $("#skillHeadingTitle").textContent = `${champion.name || "챔피언"} 스킬 정보`;

    const passive = champion.passive || { name: "패시브", description: "" };
    const spells = Array.isArray(champion.spells) ? champion.spells : [];
    const passiveDetails = state.passiveDetailCache.get(champion.id);
    const passiveError = state.passiveDetailErrors.get(champion.id);
    const spellCache = state.spellDetailCache.get(champion.id);
    const abilityCards = [
      createSkillCard({
        key: "P",
        spell: passive,
        championId: champion.id,
        passive: true,
        passiveDetails,
        passiveLoading: state.passiveDetailLoading.has(champion.id),
        passiveError,
      }),
      ...["Q", "W", "E", "R"].map((key, index) =>
        createSkillCard({
          key,
          spell: spells[index] || {},
          championId: champion.id,
          spellDetails: spellCache?.[key] || null,
          spellLoading: state.spellDetailLoading.has(`${champion.id}:${key}`),
          spellError: state.spellDetailErrors.get(`${champion.id}:${key}`) || "",
        })
      ),
    ];
    $("#skillGrid").innerHTML = abilityCards.join("");
  }

  function renderChampionList(search = $("#championSearch").value) {
    const normalized = String(search || "").trim().toLocaleLowerCase();
    const filtered = state.champions.filter((champion) =>
      `${champion.name} ${champion.id} ${champion.title || ""}`.toLocaleLowerCase().includes(normalized)
    );
    $("#championTotal").textContent = state.champions.length;
    const list = $("#championList");
    if (!filtered.length) {
      list.innerHTML = `<div class="champion-list-empty">검색 결과가 없습니다.</div>`;
      return;
    }

    list.innerHTML = filtered.map((champion) => {
      const image = dataDragonImage("champion", champion.image?.full);
      const icon = image
        ? `<img src="${escapeHTML(image)}" alt="" loading="lazy" data-fallback="${escapeHTML(champion.name.slice(0, 1))}" />`
        : `<span class="option-fallback">${escapeHTML(champion.name.slice(0, 1))}</span>`;
      const selected = champion.id === state.selectedChampionId;
      return `<button type="button" class="champion-option${selected ? " selected" : ""}" role="option" aria-selected="${selected}" data-champion-id="${escapeHTML(champion.id)}">
        ${icon}<span>${escapeHTML(champion.name)}</span><span class="option-check">✓</span>
      </button>`;
    }).join("");
  }

  function renderDraftInputs() {
    const renderSlots = (team, picks, slotLabel) => picks.map((selectedId, index) => {
      const champion = draftChampion(selectedId);
      const image = champion ? dataDragonImage("champion", champion.image?.full) : "";
      const avatar = image
        ? `<img src="${escapeHTML(image)}" alt="" loading="lazy" data-fallback="${escapeHTML(champion.name.slice(0, 1))}" />`
        : `<span class="draft-slot-placeholder">${champion ? escapeHTML(champion.name.slice(0, 1)) : "＋"}</span>`;
      const tags = champion
        ? (champion.tags || []).map((tag) => ROLE_TAG_LABELS[tag] || tag).join(" · ")
        : "챔피언 선택";
      return `<div class="draft-pick-slot">
        <span class="draft-slot-label">${slotLabel} ${index + 1}</span>
        <div class="draft-pick-control">
          <button type="button" class="draft-pick-button${champion ? " selected" : ""}" data-open-draft-picker data-draft-team="${team}" data-draft-index="${index}" aria-label="${slotLabel} ${index + 1} 챔피언 선택">
            ${avatar}
            <span class="draft-pick-copy"><strong>${escapeHTML(champion?.name || "챔피언 선택")}</strong><small>${escapeHTML(tags)}</small></span>
            <span class="draft-pick-caret">⌄</span>
          </button>
          ${champion ? `<button type="button" class="draft-clear-button" data-clear-draft data-draft-team="${team}" data-draft-index="${index}" aria-label="${slotLabel} ${index + 1} 선택 해제" title="선택 해제">×</button>` : ""}
        </div>
      </div>`;
    }).join("");

    $("#allySlots").innerHTML = renderSlots("allies", state.draft.allies, "아군");
    $("#enemySlots").innerHTML = renderSlots("enemies", state.draft.enemies, "상대");
    $("#draftRole").value = state.draft.role;
    $("#allyCount").textContent = `${state.draft.allies.filter(Boolean).length} / 4`;
    $("#enemyCount").textContent = `${state.draft.enemies.filter(Boolean).length} / 5`;
  }

  function draftRoleScore(champion, role) {
    const weights = ROLE_FIT[role] || {};
    const tags = champion.tags || [];
    const primaryScore = weights[tags[0]] || 0;
    const secondaryScore = tags.slice(1).reduce((score, tag) => score + (weights[tag] || 0) * 0.35, 0);
    return primaryScore + secondaryScore;
  }

  function matchesDraftPosition(champion, role) {
    if (role === "ALL") return true;
    const minimum = role === "BOTTOM" ? 1 : 1.5;
    return draftRoleScore(champion, role) >= minimum;
  }

  function renderDraftFilters() {
    const positions = [
      ["ALL", "전체"],
      ["TOP", "탑"],
      ["JUNGLE", "정글"],
      ["MIDDLE", "미드"],
      ["BOTTOM", "바텀"],
      ["UTILITY", "서포터"],
    ];
    const classes = [
      ["ALL", "전체"],
      ["Fighter", "전사"],
      ["Tank", "탱커"],
      ["Mage", "마법사"],
      ["Assassin", "암살자"],
      ["Marksman", "원거리 딜러"],
      ["Support", "서포터"],
    ];
    $("#draftPositionFilters").innerHTML = positions.map(([value, label]) =>
      `<button type="button" class="draft-filter-chip${state.draftPositionFilter === value ? " selected" : ""}" data-draft-position-filter="${value}" aria-pressed="${state.draftPositionFilter === value}">${label}</button>`
    ).join("");
    $("#draftClassFilters").innerHTML = classes.map(([value, label]) =>
      `<button type="button" class="draft-filter-chip${state.draftClassFilter === value ? " selected" : ""}" data-draft-class-filter="${value}" aria-pressed="${state.draftClassFilter === value}">${label}</button>`
    ).join("");
  }

  function renderDraftChampionGrid() {
    const search = state.draftSearch.trim().toLocaleLowerCase();
    const selected = state.draftEditing
      ? state.draft[state.draftEditing.team][state.draftEditing.index]
      : "";
    const champions = state.champions.filter((champion) => {
      const nameMatches = `${champion.name} ${champion.id}`.toLocaleLowerCase().includes(search);
      const positionMatches = matchesDraftPosition(champion, state.draftPositionFilter);
      const classMatches = state.draftClassFilter === "ALL" || (champion.tags || []).includes(state.draftClassFilter);
      return nameMatches && positionMatches && classMatches;
    });

    $("#draftResultCount").textContent = `${champions.length}명`;
    $("#draftChampionGrid").innerHTML = champions.length
      ? champions.map((champion) => {
        const image = dataDragonImage("champion", champion.image?.full);
        const icon = image
          ? `<img src="${escapeHTML(image)}" alt="" loading="lazy" data-fallback="${escapeHTML(champion.name.slice(0, 1))}" />`
          : `<span class="draft-picker-fallback">${escapeHTML(champion.name.slice(0, 1))}</span>`;
        const tags = (champion.tags || []).map((tag) => ROLE_TAG_LABELS[tag] || tag).join(" · ");
        const isSelected = champion.id === selected;
        return `<button type="button" class="draft-champion-option${isSelected ? " selected" : ""}" role="option" aria-selected="${isSelected}" data-draft-champion-id="${escapeHTML(champion.id)}">
          ${icon}<span class="draft-picker-champion-copy"><strong>${escapeHTML(champion.name)}</strong><small>${escapeHTML(tags || "역할 미분류")}</small></span>
          <span class="draft-picker-check">✓</span>
        </button>`;
      }).join("")
      : `<div class="draft-empty">조건에 맞는 챔피언이 없습니다. 필터를 바꿔보세요.</div>`;
  }

  function openDraftPicker(team, index) {
    if (!["allies", "enemies"].includes(team) || !Number.isInteger(index)) return;
    state.draftEditing = { team, index };
    state.draftPositionFilter = "ALL";
    state.draftClassFilter = "ALL";
    state.draftSearch = "";
    const isAlly = team === "allies";
    $("#draftPickerTitle").textContent = `${isAlly ? "아군" : "상대"} ${index + 1} 챔피언 선택`;
    $("#draftChampionSearch").value = "";
    renderDraftFilters();
    renderDraftChampionGrid();
    const dialog = $("#draftPickerDialog");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    $("#draftChampionSearch").focus();
  }

  function closeDraftPicker() {
    const dialog = $("#draftPickerDialog");
    if (typeof dialog.close === "function" && dialog.open) dialog.close();
    else dialog.removeAttribute("open");
    state.draftEditing = null;
  }

  function selectDraftChampion(championId) {
    if (!state.draftEditing) return;
    const { team, index } = state.draftEditing;
    state.draft[team][index] = championId;
    saveDraftState();
    closeDraftPicker();
    renderDraftInputs();
    renderDraftRecommendations();
  }

  function clearDraftSlot() {
    if (!state.draftEditing) return;
    const { team, index } = state.draftEditing;
    state.draft[team][index] = "";
    saveDraftState();
    closeDraftPicker();
    renderDraftInputs();
    renderDraftRecommendations();
  }

  function draftChampion(id) {
    return state.champions.find((champion) => champion.id === id) || null;
  }

  function draftChampionTags(champion) {
    return new Set(champion?.tags || []);
  }

  function renderDraftRecommendations() {
    const role = state.draft.role;
    const roleName = POSITION_LABELS[role] || "포지션";
    const allies = state.draft.allies.map(draftChampion).filter(Boolean);
    const enemies = state.draft.enemies.map(draftChampion).filter(Boolean);
    const selectedIds = new Set([...state.draft.allies, ...state.draft.enemies].filter(Boolean));
    const allyTags = allies.map(draftChampionTags);
    const enemyTags = enemies.map(draftChampionTags);
    const hasTank = allyTags.some((tags) => tags.has("Tank"));
    const hasMage = allyTags.some((tags) => tags.has("Mage"));
    const hasMarksman = allyTags.some((tags) => tags.has("Marksman"));
    const hasEngage = allyTags.some((tags) => tags.has("Tank") || tags.has("Fighter") || tags.has("Support"));
    const hasPeel = allyTags.some((tags) => tags.has("Tank") || tags.has("Support"));
    const enemyTanks = enemyTags.filter((tags) => tags.has("Tank")).length;
    const enemyAssassins = enemyTags.filter((tags) => tags.has("Assassin")).length;
    const needs = [];

    if (allies.length) {
      if (!hasTank) needs.push({ label: "앞라인 보완", kind: "frontline" });
      if (!hasMage) needs.push({ label: "주문 피해 보완", kind: "magic" });
      if (!hasMarksman) needs.push({ label: "지속 피해 보완", kind: "damage" });
      if (!hasEngage) needs.push({ label: "진입·군중 제어", kind: "engage" });
      if (enemyTanks >= 2) needs.push({ label: "상대 탱커 대응", kind: "enemy" });
      if (enemyAssassins >= 2 && !hasPeel) needs.push({ label: "후방 보호 고려", kind: "enemy" });
    }

    $("#draftNeeds").innerHTML = allies.length
      ? needs.length
        ? `<span class="draft-needs-label">조합 보완</span>${needs.map((need) => `<span class="draft-need-chip ${need.kind}">${escapeHTML(need.label)}</span>`).join("")}`
        : `<span class="draft-needs-label">조합 구성</span><span class="draft-need-chip balanced">주요 역할이 고르게 포함되어 있어요</span>`
      : `<span class="draft-needs-label">조합 보완</span><span class="draft-needs-empty">아군 픽을 입력하면 부족한 역할을 살펴봅니다.</span>`;
    $("#draftRoleBadge").textContent = roleName;

    const masteryStats = new Map(
      (state.currentSource === "riot" ? state.currentSummary?.champions || [] : [])
        .map((champion) => [String(champion.championId), champion]),
    );

    const recommendations = state.champions
      .filter((champion) => !selectedIds.has(champion.id) && matchesDraftPosition(champion, role))
      .map((champion) => {
        const tags = draftChampionTags(champion);
        const reasons = [];
        let score = draftRoleScore(champion, role);
        if (score >= 2) reasons.push(`${roleName} 역할 적합`);

        if (!hasTank && tags.has("Tank")) {
          score += 3;
          reasons.push("앞라인 보완");
        } else if (!hasTank && tags.has("Fighter")) {
          score += 1;
          reasons.push("전방 교전 보완");
        }
        if (!hasMage && tags.has("Mage")) {
          score += 2;
          reasons.push("주문 피해 보완");
        }
        if (!hasMarksman && tags.has("Marksman")) {
          score += 2;
          reasons.push("지속 피해 보완");
        }
        if (!hasEngage && (tags.has("Tank") || tags.has("Support"))) {
          score += 1;
          reasons.push("진입·보호 효과");
        }
        if (enemyTanks >= 2 && tags.has("Marksman")) {
          score += 1;
          reasons.push("상대 전방 대응");
        }
        if (enemyAssassins >= 2 && !hasPeel && (tags.has("Tank") || tags.has("Support"))) {
          score += 1;
          reasons.push("후방 보호 고려");
        }

        const mastery = masteryStats.get(String(champion.key));
        if (mastery?.games >= 3) {
          score += Math.max(-2, Math.min(2, (Number(mastery.winRate) - 50) / 12));
          if (mastery.winRate >= 55) reasons.push(`내 승률 ${Number(mastery.winRate).toFixed(0)}%`);
          else if (mastery.winRate <= 40) reasons.push("숙련도 복습 필요");
        }
        if (!reasons.length) reasons.push(`${roleName} 역할 태그 기준`);

        return { champion, tags: [...tags], reasons, score, mastery };
      })
      .sort((a, b) => b.score - a.score || a.champion.name.localeCompare(b.champion.name, "ko"))
      .slice(0, 3);

    if (!recommendations.length) {
      $("#draftRecommendations").innerHTML = `<div class="draft-empty">추천할 챔피언이 없습니다. 선택을 초기화해 주세요.</div>`;
      return;
    }

    $("#draftRecommendations").innerHTML = recommendations.map((recommendation, index) => {
      const champion = recommendation.champion;
      const icon = dataDragonImage("champion", champion.image?.full);
      const portrait = icon
        ? `<img src="${escapeHTML(icon)}" alt="" loading="lazy" data-fallback="${escapeHTML(champion.name.slice(0, 1))}" />`
        : `<span class="draft-champion-fallback">${escapeHTML(champion.name.slice(0, 1))}</span>`;
      const tags = recommendation.tags.map((tag) => ROLE_TAG_LABELS[tag] || tag).join(" · ");
      const mastery = recommendation.mastery
        ? `<span class="draft-mastery">${recommendation.mastery.games}판 · ${formatWinRate(recommendation.mastery.winRate, recommendation.mastery.games)}</span>`
        : "";
      return `<article class="draft-recommendation">
        <span class="draft-rank">0${index + 1}</span>
        ${portrait}
        <div class="draft-recommendation-copy">
          <h3>${escapeHTML(champion.name)}</h3>
          <span class="draft-recommendation-tags">${escapeHTML(tags || "챔피언")}</span>
          <div class="draft-reasons">${recommendation.reasons.slice(0, 3).map((reason) => `<span>${escapeHTML(reason)}</span>`).join("")}</div>
          ${mastery}
        </div>
      </article>`;
    }).join("");
  }

  function resetDraft() {
    state.draft = { role: "MIDDLE", allies: Array(4).fill(""), enemies: Array(5).fill("") };
    saveDraftState();
    renderDraftInputs();
    renderDraftRecommendations();
  }

  async function loadPassiveDetail(champion, fullDetail) {
    if (!champion || state.passiveDetailCache.has(champion.id) || state.passiveDetailLoading.has(champion.id)) return;
    const passiveName = fullDetail?.passive?.name || champion.passive?.name;
    if (!passiveName) return;

    state.passiveDetailLoading.add(champion.id);
    state.passiveDetailErrors.delete(champion.id);
    renderChampionDetails(fullDetail || champion);
    try {
      const url = `/api/champion-passive/${encodeURIComponent(champion.id)}?name=${encodeURIComponent(passiveName)}`;
      const response = await fetch(url, { headers: { Accept: "application/json" } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "패시브 수치 상세를 가져오지 못했습니다.");
      state.passiveDetailCache.set(champion.id, result);
    } catch (error) {
      state.passiveDetailErrors.set(champion.id, error.message || "패시브 수치 상세를 가져오지 못했습니다.");
    } finally {
      state.passiveDetailLoading.delete(champion.id);
      if (state.selectedChampionId === champion.id) renderChampionDetails(fullDetail || champion);
    }
  }

  async function loadSpellDetails(champion, fullDetail) {
    if (!champion || !fullDetail) return;
    const pending = [];
    ["Q", "W", "E", "R"].forEach((slot, index) => {
      const spellId = fullDetail.spells?.[index]?.id;
      if (!spellId) return;
      const maxRank = Number(fullDetail.spells[index].maxrank) || "";
      const key = `${champion.id}:${slot}`;
      if (state.spellDetailCache.get(champion.id)?.[slot] || state.spellDetailLoading.has(key)) return;
      state.spellDetailLoading.add(key);
      state.spellDetailErrors.delete(key);
      pending.push({ key, slot, spellId, maxRank });
    });
    if (!pending.length) return;
    renderChampionDetails(fullDetail);
    await Promise.all(pending.map(async ({ key, slot, spellId, maxRank }) => {
      try {
        const url = `/api/champion-spell/${encodeURIComponent(champion.id)}?slot=${slot}&spellId=${encodeURIComponent(spellId)}${maxRank ? `&maxrank=${maxRank}` : ""}`;
        const response = await fetch(url, { headers: { Accept: "application/json" } });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || "스킬 수치 상세를 가져오지 못했습니다.");
        const entry = state.spellDetailCache.get(champion.id) || {};
        entry[slot] = result;
        state.spellDetailCache.set(champion.id, entry);
      } catch (error) {
        state.spellDetailErrors.set(key, error.message || "스킬 수치 상세를 가져오지 못했습니다.");
      } finally {
        state.spellDetailLoading.delete(key);
        if (state.selectedChampionId === champion.id) renderChampionDetails(fullDetail);
      }
    }));
  }

  async function selectChampion(id) {
    const selected = state.champions.find((champion) => champion.id === id);
    if (!selected) return;
    state.selectedChampionId = id;
    renderChampionList();
    renderChampionDetails(selected);

    if (!state.patch || state.patch === FALLBACK_PATCH) return;
    const cacheKey = `${state.patch}:${id}`;
    let detail = state.championDetailCache.get(cacheKey);

    if (!detail) {
      try {
        const response = await fetch(`${DD_BASE}/cdn/${encodeURIComponent(state.patch)}/data/ko_KR/champion/${encodeURIComponent(id)}.json`);
        if (!response.ok) throw new Error("챔피언 상세 정보를 가져오지 못했습니다.");
        const result = await response.json();
        detail = result?.data?.[id];
        if (!detail) throw new Error("챔피언 상세 정보가 비어 있습니다.");
        state.championDetailCache.set(cacheKey, detail);
      } catch {
        if (state.selectedChampionId === id) {
          $("#patchVersion").textContent = `v${state.patch} · 연결 실패`;
        }
        return;
      }
    }

    if (state.selectedChampionId !== id) return;
    renderChampionDetails(detail);
    if (state.activeView === "champions") {
      await Promise.all([loadPassiveDetail(selected, detail), loadSpellDetails(selected, detail)]);
    }
  }

  async function loadChampionCatalog() {
    state.champions = FALLBACK_CHAMPIONS;
    state.championById = new Map(FALLBACK_CHAMPIONS.map((champion) => [champion.id, champion]));
    renderChampionList("");
    renderDraftInputs();
    renderDraftRecommendations();
    renderChampionDetails(FALLBACK_CHAMPIONS[0]);

    try {
      const versionsResponse = await fetch(`${DD_BASE}/api/versions.json`);
      if (!versionsResponse.ok) throw new Error("패치 버전을 확인할 수 없습니다.");
      const versions = await versionsResponse.json();
      const latest = Array.isArray(versions) ? versions[0] : null;
      if (!latest) throw new Error("패치 버전 정보가 비어 있습니다.");

      const catalogResponse = await fetch(`${DD_BASE}/cdn/${encodeURIComponent(latest)}/data/ko_KR/champion.json`);
      if (!catalogResponse.ok) throw new Error("챔피언 목록을 가져오지 못했습니다.");
      const catalogJson = await catalogResponse.json();
      const champions = Object.values(catalogJson?.data || {})
        .sort((a, b) => a.name.localeCompare(b.name, "ko"));
      if (!champions.length) throw new Error("챔피언 목록이 비어 있습니다.");

      state.patch = latest;
      state.champions = champions;
      state.championById = new Map(champions.map((champion) => [champion.id, champion]));
      $("#patchVersion").textContent = `v${latest}`;
      $("#championSearch").placeholder = "챔피언 이름 검색";
      renderChampionList("");
      renderDraftInputs();
      renderDraftRecommendations();
      const defaultChampion = champions.some((champion) => champion.id === state.selectedChampionId)
        ? state.selectedChampionId
        : champions[0].id;
      await selectChampion(defaultChampion);
    } catch {
      state.patch = FALLBACK_PATCH;
      $("#patchVersion").textContent = "오프라인 모드";
      renderChampionList("");
      renderDraftInputs();
      renderDraftRecommendations();
      renderChampionDetails(FALLBACK_CHAMPIONS.find((champion) => champion.id === state.selectedChampionId) || FALLBACK_CHAMPIONS[0]);
    }
  }

  function addEventListeners() {
    $$(".nav-link[data-view], .practice-button[data-view]").forEach((button) => {
      button.addEventListener("click", () => setView(button.dataset.view));
    });
    $$(".nav-link[data-action='accounts']").forEach((button) => {
      button.addEventListener("click", openAccountDialog);
    });

    $("#refreshButton").addEventListener("click", refreshStats);
    $$(".period-chip[data-period]").forEach((button) => {
      button.addEventListener("click", () => switchPeriod(button.dataset.period));
    });
    $("#addAccountButton").addEventListener("click", openAccountDialog);
    $("#accountForm").addEventListener("submit", handleAddAccount);
    $("#closeDialogButton").addEventListener("click", closeAccountDialog);
    $("#cancelDialogButton").addEventListener("click", closeAccountDialog);
    $("#accountDialog").addEventListener("click", (event) => {
      if (event.target === $("#accountDialog")) closeAccountDialog();
    });

    $("#accountList").addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove-account]");
      if (button) handleRemoveAccount(Number(button.dataset.removeAccount));
    });

    $$(".queue-chip[data-queue-group]").forEach((button) => {
      button.addEventListener("click", () => {
        const group = QUEUE_GROUPS[button.dataset.queueGroup];
        const isSelected = group.some((queueId) => state.selectedQueues.has(queueId));
        group.forEach((queueId) => {
          if (isSelected) state.selectedQueues.delete(queueId);
          else state.selectedQueues.add(queueId);
        });
        saveQueues();
        renderQueueFilters();
        if (state.apiConfigured && state.accounts.length && state.selectedQueues.size) {
          refreshStats();
        } else {
          state.actualStats = null;
          renderOverview(getDemoStats(), "demo");
        }
      });
    });

    $("#championSearch").addEventListener("input", (event) => renderChampionList(event.target.value));
    $("#championList").addEventListener("click", (event) => {
      const button = event.target.closest("[data-champion-id]");
      if (button) selectChampion(button.dataset.championId);
    });
    $("#draftRole").addEventListener("change", (event) => {
      state.draft.role = event.target.value;
      saveDraftState();
      renderDraftRecommendations();
    });
    const handleDraftSlotClick = (event) => {
      const clearButton = event.target.closest("[data-clear-draft]");
      if (clearButton) {
        const team = clearButton.dataset.draftTeam;
        const index = Number(clearButton.dataset.draftIndex);
        if (["allies", "enemies"].includes(team) && Number.isInteger(index)) {
          state.draft[team][index] = "";
          saveDraftState();
          renderDraftInputs();
          renderDraftRecommendations();
        }
        return;
      }
      const pickerButton = event.target.closest("[data-open-draft-picker]");
      if (pickerButton) {
        openDraftPicker(pickerButton.dataset.draftTeam, Number(pickerButton.dataset.draftIndex));
      }
    };
    $("#allySlots").addEventListener("click", handleDraftSlotClick);
    $("#enemySlots").addEventListener("click", handleDraftSlotClick);
    $("#resetDraftButton").addEventListener("click", resetDraft);
    $("#closeDraftPickerButton").addEventListener("click", closeDraftPicker);
    $("#clearDraftSlotButton").addEventListener("click", clearDraftSlot);
    $("#draftPickerDialog").addEventListener("click", (event) => {
      if (event.target === $("#draftPickerDialog")) closeDraftPicker();
    });
    $("#draftPickerDialog").addEventListener("close", () => {
      state.draftEditing = null;
    });
    $("#draftChampionSearch").addEventListener("input", (event) => {
      state.draftSearch = event.target.value;
      renderDraftChampionGrid();
    });
    $("#draftPositionFilters").addEventListener("click", (event) => {
      const button = event.target.closest("[data-draft-position-filter]");
      if (!button) return;
      state.draftPositionFilter = button.dataset.draftPositionFilter;
      renderDraftFilters();
      renderDraftChampionGrid();
    });
    $("#draftClassFilters").addEventListener("click", (event) => {
      const button = event.target.closest("[data-draft-class-filter]");
      if (!button) return;
      state.draftClassFilter = button.dataset.draftClassFilter;
      renderDraftFilters();
      renderDraftChampionGrid();
    });
    $("#draftChampionGrid").addEventListener("click", (event) => {
      const button = event.target.closest("[data-draft-champion-id]");
      if (button) selectDraftChampion(button.dataset.draftChampionId);
    });

    document.addEventListener("error", (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      image.hidden = true;
      if (image.matches(".champion-avatar")) {
        const fallback = document.createElement("span");
        fallback.className = "champion-avatar fallback";
        fallback.textContent = image.dataset.fallback || "?";
        image.insertAdjacentElement("afterend", fallback);
      } else if (image.matches(".champion-option img")) {
        const fallback = document.createElement("span");
        fallback.className = "option-fallback";
        fallback.textContent = image.dataset.fallback || "?";
        image.insertAdjacentElement("afterend", fallback);
      } else if (image.matches(".skill-icon")) {
        const fallback = document.createElement("span");
        fallback.className = "skill-icon";
        fallback.textContent = image.dataset.fallback || "?";
        image.insertAdjacentElement("afterend", fallback);
      } else if (image.matches(".draft-recommendation img")) {
        const fallback = document.createElement("span");
        fallback.className = "draft-champion-fallback";
        fallback.textContent = image.dataset.fallback || "?";
        image.insertAdjacentElement("afterend", fallback);
      } else if (image.matches(".draft-champion-option img")) {
        const fallback = document.createElement("span");
        fallback.className = "draft-picker-fallback";
        fallback.textContent = image.dataset.fallback || "?";
        image.insertAdjacentElement("afterend", fallback);
      }
    }, true);

    document.addEventListener("keydown", (event) => {
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
        event.preventDefault();
        setView("champions");
        $("#championSearch").focus();
      }
      if (event.key === "Escape" && $("#accountDialog").open) closeAccountDialog();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) checkWeekBoundary();
    });
  }

  async function initialize() {
    updateWeekLabels();
    renderQueueFilters();
    renderPeriodChips();
    renderOverview(getDemoStats(), "demo");
    renderChampionList("");
    renderDraftInputs();
    renderDraftRecommendations();
    addEventListeners();
    scheduleWeekBoundaryCheck();

    const [status] = await Promise.all([checkServerStatus(), loadChampionCatalog()]);
    renderOverview(
      state.actualStats?.total || getDemoStats(),
      state.actualStats ? "riot" : "demo",
      state.actualStats?.coaching || null,
    );
    if (!state.accounts.length) {
      showNotice(
        "info",
        "샘플 데이터로 미리보기 중",
        "최대 10개의 Riot ID를 등록하고 서버에 Riot API 키를 설정하면 실제 전적을 확인할 수 있습니다.",
      );
      return;
    }
    if (!status?.apiConfigured) {
      showNotice(
        "info",
        "샘플 데이터로 미리보기 중",
        "계정 목록은 이 브라우저에 저장되어 있습니다. 실제 조회를 위해 .env에 RIOT_API_KEY를 설정해 주세요.",
      );
      return;
    }
    await refreshStats();
  }

  initialize();
})();
