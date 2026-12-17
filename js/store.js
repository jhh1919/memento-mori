// 휴대폰 안 저장소(localStorage 등). 서버로 아무것도 보내지 않는다.
const P = 'mm:';
export const MAX_JOURNAL = 300;

export function todayKST(now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function validProfile(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return false;
  const b = Date.parse(p.birthISO), e = Date.parse(p.endDateISO);
  return typeof p.name === 'string' && Number.isFinite(b) && Number.isFinite(e) && e > b
    && Number.isFinite(p.lifespanYears) && ['manual', 'survey'].includes(p.method);
}

function validCheckup(c) {
  return c && typeof c === 'object' && Number.isFinite(Date.parse(c.at)) && Number.isFinite(c.lifespanYears) && c.answers && typeof c.answers === 'object';
}

function validBackup(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return '백업 파일 형식이 아닙니다.';
  if (o.app !== 'memento-mori' || o.version !== 1) return '메멘토 모리 백업 파일이 아닙니다.';
  if (!validProfile(o.profile)) return '프로필 정보가 손상되었습니다.';
  if (!Array.isArray(o.journal) || !o.journal.every(e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.text === 'string' && Number.isFinite(e.daysLeft))) return '기록 정보가 손상되었습니다.';
  if (!o.settings || typeof o.settings !== 'object' || Array.isArray(o.settings)) return '설정 정보가 손상되었습니다.';
  if (o.checkups !== undefined && !(Array.isArray(o.checkups) && o.checkups.every(validCheckup))) return '점검 기록이 손상되었습니다.';
  return null;
}

export function createStore(storage) {
  const read = (k, fallback) => {
    try { const v = storage.getItem(P + k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
  };
  const write = (k, v) => storage.setItem(P + k, JSON.stringify(v));

  const api = {
    getProfile: () => read('profile', null),
    saveProfile: p => write('profile', p),
    getJournal: () => [...read('journal', [])].sort((a, b) => (a.date < b.date ? 1 : -1)),
    saveToday(text, now, daysLeft) {
      if (text.length > MAX_JOURNAL) throw new Error(`최대 ${MAX_JOURNAL}자까지 쓸 수 있습니다.`);
      const date = todayKST(now);
      const list = read('journal', []).filter(e => e.date !== date);
      list.push({ date, text, daysLeft });
      write('journal', list);
    },
    getTodayEntry: now => read('journal', []).find(e => e.date === todayKST(now)) || null,
    getCheckups: () => read('checkups', []),
    addCheckup(c) { const list = read('checkups', []); list.push(c); write('checkups', list); },
    getSetting: (k, fallback) => read('settings', {})[k] ?? fallback,
    setSetting(k, v) { const s = read('settings', {}); s[k] = v; write('settings', s); },
    exportBackup: () => JSON.stringify({
      app: 'memento-mori', version: 1, exportedAt: new Date().toISOString(),
      profile: api.getProfile(), journal: read('journal', []), settings: read('settings', {}), checkups: read('checkups', []),
    }, null, 2),
    importBackup(json) {
      let o;
      try { o = JSON.parse(json); } catch { return { ok: false, error: '파일을 읽을 수 없습니다.' }; }
      const err = validBackup(o);
      if (err) return { ok: false, error: err };
      write('profile', o.profile);
      write('journal', o.journal);
      write('settings', o.settings);
      write('checkups', o.checkups ?? []);
      return { ok: true };
    },
  };
  return api;
}
