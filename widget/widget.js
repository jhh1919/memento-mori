// 메멘토 모리 위젯: 남은 날, 살아온 비율 막대, 오늘의 명언. 값은 웹앱 설정의 "위젯용 값 복사"로 붙여 넣는다.
const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const K = { ground: P("#1B2642", "#1B2642"), ink: P("#F4F2EE", "#F4F2EE"), soft: P("#A7B1C8", "#A7B1C8"), track: P("#36446A", "#36446A"), box: P("#25324F", "#25324F"), dawn: P("#FFB660", "#FFB660"), ash: P("#4A577A", "#4A577A") };
const APP = "https://jhh1919.github.io/memento-mori/";
const DAY = 86400000;

// 명언 50개(웹앱 data/quotes.json과 같은 순서). [한국어, 저자]
const QUOTES = [
  ["만 년을 살 것처럼 행동하지 마라. 죽음이 머리 위에 걸려 있다. 살아 있는 동안, 할 수 있는 동안 선하게 살아라.", "마르쿠스 아우렐리우스"],
  ["지금 이 순간에도 삶을 떠날 수 있다. 그러니 모든 행동과 생각을 그에 맞게 다스려라.", "마르쿠스 아우렐리우스"],
  ["이미 죽었고, 지금까지로 삶을 다 마쳤다고 여겨라. 그리고 덤으로 받은 나머지는 본성에 따라 살아라.", "마르쿠스 아우렐리우스"],
  ["삼천 년, 아니 그 만 배를 산다 해도 기억하라. 누구도 지금 사는 이 삶 말고 다른 삶을 잃지 않는다.", "마르쿠스 아우렐리우스"],
  ["사람이 빼앗길 수 있는 것은 현재뿐이다. 그가 가진 것이 오직 현재이기 때문이다.", "마르쿠스 아우렐리우스"],
  ["사람은 누구나 지금이라는 한 점만을 산다. 나머지는 이미 지나갔거나 알 수 없다. 그러니 사람이 사는 시간은 짧다.", "마르쿠스 아우렐리우스"],
  ["잃는다는 것은 변한다는 것일 뿐이다.", "마르쿠스 아우렐리우스"],
  ["삶의 모든 행동을 마지막인 것처럼 하라. 그러면 마음이 가벼워진다.", "마르쿠스 아우렐리우스"],
  ["인격의 완성은 하루하루를 마지막 날처럼 보내는 데 있다.", "마르쿠스 아우렐리우스"],
  ["곧, 아주 곧 너는 재나 뼈가 된다. 이름만 남거나, 이름조차 남지 않는다.", "마르쿠스 아우렐리우스"],
  ["이 일들을 얼마나 오래 미뤄 왔는지 기억하라. 기회를 몇 번이나 받고도 쓰지 않았는지도.", "마르쿠스 아우렐리우스"],
  ["죽음과 추방, 두려워 보이는 모든 것을, 특히 죽음을 날마다 눈앞에 두라. 비천한 생각도, 지나친 욕심도 품지 않게 된다.", "에픽테토스"],
  ["사람을 괴롭히는 것은 일 자체가 아니라 그 일에 대한 생각이다. 그러니 죽음도 끔찍한 것이 아니다.", "에픽테토스"],
  ["죽음을 미리 생각하는 것은 자유를 미리 생각하는 것이다. 죽는 법을 배운 사람은 굴종하는 법을 잊는다.", "미셸 드 몽테뉴"],
  ["죽음이 나를 데려갈 때 나는 양배추를 심고 있기를 바란다. 죽음에도, 다 못 가꾼 정원에도 마음 쓰지 않은 채로.", "미셸 드 몽테뉴"],
  ["삶이 어디서 끝나든 그것이 전부다. 삶의 쓸모는 날의 길이가 아니라 시간을 쓰는 데 있다. 오래 살고도 조금밖에 못 살 수 있다.", "미셸 드 몽테뉴"],
  ["죽음에게서 낯섦을 걷어 내자. 죽음과 이야기하고 친해지자. 무엇보다 자주 죽음을 생각하자.", "미셸 드 몽테뉴"],
  ["연극의 나머지가 아무리 즐거워도 마지막 막은 비극이다. 끝내 흙 한 줌이 머리 위에 뿌려지고, 그것으로 영원히 끝이다.", "블레즈 파스칼"],
  ["우리는 결코 살지 않고, 살기를 바랄 뿐이다. 늘 행복해질 준비만 하니 끝내 행복할 수 없다.", "블레즈 파스칼"],
  ["우리에게 우리 날을 세는 법을 가르쳐 주소서. 그리하여 지혜로운 마음을 얻게 하소서.", "성경"],
  ["모든 일에는 때가 있다. 태어날 때가 있고, 죽을 때가 있다.", "성경"],
  ["네 손이 할 일을 찾거든 힘을 다해 하라. 네가 갈 무덤에는 일도, 계획도, 지식도, 지혜도 없다.", "성경"],
  ["너희 생명이 무엇이냐? 잠깐 보이다가 사라지는 안개일 뿐이다.", "성경"],
  ["잔칫집보다 초상집에 가는 것이 낫다. 모든 사람의 끝이 거기 있으니, 산 사람은 그것을 마음에 새긴다.", "성경"],
  ["내가 숲으로 간 것은 깨어 있는 삶을 살고 싶어서였다. 삶의 본질만 마주하고, 죽을 때 내가 살지 않았음을 깨닫지 않으려고.", "헨리 데이비드 소로"],
  ["영원을 해치지 않고도 시간을 죽일 수 있다는 듯이.", "헨리 데이비드 소로"],
  ["정말 죽어 가고 있다면 목의 가르랑 소리를 듣고 손발의 냉기를 느끼자. 살아 있다면 우리 일을 하러 가자.", "헨리 데이비드 소로"],
  ["시간은 내가 낚시하러 가는 시냇물일 뿐이다.", "헨리 데이비드 소로"],
  ["잘 보낸 하루가 단잠을 주듯, 잘 쓴 삶은 행복한 죽음을 준다.", "레오나르도 다빈치"],
  ["잘 쓴 삶은 길다.", "레오나르도 다빈치"],
  ["강에서 손에 닿는 물은 지나간 물의 마지막이자 다가올 물의 처음이다. 지금이라는 시간도 그렇다.", "레오나르도 다빈치"],
  ["죽는다는 것은 바람 속에 벌거벗고 서서 햇살 속으로 녹아드는 것 말고 무엇이겠는가?", "칼릴 지브란"],
  ["삶과 죽음은 하나다. 강과 바다가 하나이듯.", "칼릴 지브란"],
  ["떠날 시간이 왔다. 나는 죽으러, 여러분은 살러 간다. 어느 쪽이 나은지는 신만이 안다.", "소크라테스"],
  ["돌아보지 않는 삶은 살 가치가 없다.", "소크라테스"],
  ["참된 철학자는 늘 죽는 연습을 한다. 그래서 그들에게 죽음은 누구보다 덜 두렵다.", "소크라테스"],
  ["오늘 준비되지 않았다면 내일은 어떻게 준비하겠는가? 내일은 불확실하다. 네게 내일이 있을지 어떻게 아는가?", "토마스 아 켐피스"],
  ["이토록 조금밖에 고치지 못한다면, 오래 사는 것이 무슨 소용인가?", "토마스 아 켐피스"],
  ["겁쟁이는 죽기 전에 여러 번 죽는다. 용감한 사람은 죽음을 단 한 번 맛볼 뿐이다.", "윌리엄 셰익스피어"],
  ["지금이 아니라도 언젠가는 온다. 준비가 전부다.", "윌리엄 셰익스피어"],
  ["삶을 사랑하는가? 그렇다면 시간을 낭비하지 마라. 삶은 시간으로 이루어져 있다.", "벤저민 프랭클린"],
  ["삶도 아직 모르는데 어찌 죽음을 알겠는가.", "공자"],
  ["자기 시간에 값을 매기고, 하루의 가치를 헤아리며, 자신이 날마다 죽어 가고 있음을 아는 사람이 어디 있는가?", "세네카"],
  ["모든 시간을 손에 쥐어라. 오늘 일을 붙잡으면 내일에 덜 기대게 된다. 미루는 사이에 삶은 지나가 버린다.", "세네카"],
  ["우리 것은 아무것도 없다. 오직 시간뿐이다.", "세네카"],
  ["하루하루를, 그날로 삶이 끝나고 완성되는 것처럼 다스려야 한다.", "세네카"],
  ["아무것도 미루지 말자. 날마다 삶의 장부를 결산하자.", "세네카"],
  ["날마다 자기 삶을 마무리 짓는 사람은 결코 시간이 모자라지 않다.", "세네카"],
  ["오래 살려고 애쓰지 말고, 바르게 살려고 애써라.", "세네카"],
  ["삶이 충만하다면, 그 삶은 정말로 긴 것이다.", "세네카"],
];

// 명언 선택 규칙: 웹앱 js/quotes.js 와 같다. 바꾸면 둘 다 바꿀 것.
const EPOCH = Date.UTC(2026, 0, 1);
const mulberry32 = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const quoteIndexForDate = (dateYMD, n) => {
  const [y, m, d] = dateYMD.split("-").map(Number), day = Math.floor((Date.UTC(y, m - 1, d) - EPOCH) / 86400000), cycle = Math.floor(day / n), pos = ((day % n) + n) % n;
  const order = Array.from({ length: n }, (_, i) => i), rnd = mulberry32(cycle + 1000003);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order[pos];
};
const seoulDate = now => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));   // "2026-12-16"

// SYSTEM, from parts.js, as it is
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '⹿' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;

// 그림이 바뀌는 순간들: 서울 자정(명언), 남은 날 수가 1 줄어드는 시각. 사흘 앞까지.
const changes = ctx => {
  const now = ctx.now, [y, m, d] = seoulDate(now).split("-").map(Number), first = Date.UTC(y, m - 1, d) - 9 * 3600000 + DAY, at = [];
  for (let i = 0; i < 3; i++) at.push(first + i * DAY + 1000);
  const end = Date.parse(ctx.state.profile?.end);
  if (isFinite(end)) { const step = end > now ? end - Math.floor((end - now) / DAY) * DAY : end + (Math.floor((now - end) / DAY) + 1) * DAY; for (let i = 0; i < 3; i++) at.push(step + i * DAY + 1000); }
  return at.filter(t => t > now).sort((a, b) => a - b).map(t => ({ at: t, state: {} }));
};

// 붙여 넣은 값 읽기: {"name": "...", "birth": "ISO", "end": "ISO"}
const parse = text => {
  let v;
  try { v = JSON.parse(String(text).trim()); } catch (e) { throw new Error("웹앱의 위젯용 값을 그대로 붙여 넣으세요"); }
  const birth = Date.parse(v?.birth), end = Date.parse(v?.end);
  if (!isFinite(birth) || !isFinite(end) || end <= birth) throw new Error("생년월일과 마지막 날을 읽지 못했습니다");
  return { name: String(v.name ?? "").slice(0, 20), birth: v.birth, end: v.end };
};

widget = {
  initialState: { profile: null },
  refreshMinutes: 720,
  timeline(ctx) { return changes(ctx); },   // 명언은 서울 자정에, 남은 날은 마지막 날의 시각에 바뀐다
  actions: { set(ctx, a) { ctx.state.profile = parse(a.text); } },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, E = edge(ctx), p = ctx.state.profile, now = ctx.now;
    const nf = new Intl.NumberFormat("ko-KR"), q = QUOTES[quoteIndexForDate(seoulDate(now), QUOTES.length)];
    const birth = p ? Date.parse(p.birth) : NaN, end = p ? Date.parse(p.end) : NaN, total = end - birth;
    const over = p && now >= end, left = p ? Math.floor(Math.abs(end - now) / DAY) : 0, lived = p ? Math.max(0, Math.floor((now - birth) / DAY)) : 0;
    const pct = !p ? 0 : now >= end ? 100 : now <= birth ? 0 : Math.round((now - birth) / total * 1000) / 10;
    const flat = H < 160, wide = f === "wide" || f === "large", roomy = H >= 280;
    const heroW = (f === "wide" && !flat ? W * 0.45 : W) - 2 * E;
    const hero = p ? (over ? "+" : "") + nf.format(left) + "일" : "값 필요", hs = heroSize(hero, heroW / ctx.fontScale, f === "large" ? 48 : 34);
    const title = p ? (over ? "덤으로 받은 날" : (f === "large" && p.name ? p.name + "의 남은 날" : "남은 날")) : "남은 날";

    // 위젯용 값 붙여넣기(연필). 모든 크기, 모든 상태에서 같은 자리.
    const eb = W < 160 ? 36 : 40;
    const edit = FilledIconButton(M.size(eb), { onClick: action("set"), colors: IconButtonDefaults.filledIconButtonColors({ containerColor: K.box, contentColor: K.ink }) }, Icon("edit", M.size(20), { contentDescription: "위젯용 값 붙여넣기" }));
    const head = Row(M.fillMaxWidth(), { verticalAlignment: middle }, say(title, 15, Normal, K.dawn, M.weight(1)), edit);

    // 살아온 비율 막대: 새벽빛이 남은 삶, 그 위를 덮는 재색이 지나간 삶.
    const bh = f === "large" ? 10 : 6;
    const bar = Box(M.fillMaxWidth().height(bh).background(K.dawn, RoundedCornerShape(bh / 2)).semantics({ contentDescription: p ? "삶의 " + pct + "% 지남" : "값 없음" }),
      pct > 0 ? Box(M.fillMaxWidth(pct / 100).fillMaxHeight().background(K.ash, RoundedCornerShape(bh / 2))) : null);
    const pctLine = say(p ? "살아온 " + pct.toFixed(1) + "%" : "웹앱에서 복사", 13, Normal, K.soft);
    const age = p ? Math.max(0, (now - birth) / (365.2425 * DAY)) : 0, yearsLeft = p ? Math.abs(end - now) / (365.2425 * DAY) : 0;
    // 값이 없을 때 큰 크기는 올해가 얼마나 지났는지를 보여 준다(서울 기준).
    const md = seoulDate(now).split("-"), y0 = Date.UTC(+md[0], 0, 1), yToday = Date.UTC(+md[0], +md[1] - 1, +md[2]), yLen = Date.UTC(+md[0] + 1, 0, 1) - y0;
    const yearPct = Math.round((yToday - y0 + DAY) / yLen * 100), yearLeft = Math.round((y0 + yLen - yToday) / DAY) - 1;
    const stat = (v, k) => Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(4) }, say(v, 17, Bold, K.ink, M, { fontFeatureSettings: "tnum", autoSize: TextAutoSize.StepBased({ minFontSize: 10, maxFontSize: 17 }) }), say(k, 13, Normal, K.soft));
    const stats = Column(M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(12) }, HorizontalDivider({ thickness: 1, color: K.track }),
      Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.spacedBy(8) },
        ...(p ? [stat(nf.format(lived) + "일", "살아온 날"), stat(age.toFixed(1) + "세", "나이"), stat(yearsLeft.toFixed(1) + "년", over ? "덤의 해" : "남은 해")]
          : [stat(yearPct + "%", "올해"), stat(yearLeft + "일", "남은 날"), stat(String(+md[1]) + "." + +md[2], "오늘")])));
    const count = m => Column(m.clickable(openUrl(APP)), { verticalArrangement: Arrangement.spacedBy(8) },
      say(hero, hs, Bold, K.ink, M, { fontFeatureSettings: "tnum" }), bar, pctLine);

    // 오늘의 명언: 자리에 맞는 가장 큰 글자. 어느 크기로도 다 들어가지 않으면 그 크기에서는 싣지 않는다.
    const fs = ctx.fontScale, ems = [...q[0]].reduce((w, c) => w + (c === " " ? 0.3 : /[.,?!]/.test(c) ? 0.4 : c > "\u2E7F" ? 1.02 : 0.6), 0);
    const fit = (rw, rh, most) => [most, 15, 13, 11].filter(s => s <= most).find(s => { const cpl = rw / (s * fs), lines = Math.ceil(ems / Math.max(1, cpl - 2.5)) ; return lines <= 9 && lines * s * 1.4 * fs + 6 + 13 * 1.3 * fs * (rw / (13 * fs) < [...q[1]].length + 2 ? 2 : 1) <= rh - 6; });
    const quote = (m, size) => size ? Column(m.clickable(openUrl(APP)), { verticalArrangement: Arrangement.spacedBy(6, Alignment.Bottom) },
      say(q[0], size, Normal, K.ink, M, { lineHeight: size * 1.4, maxLines: 9 }), say("— " + q[1], 13, Normal, K.soft, M, { maxLines: 2 })) : Spacer(m);

    const root = content => Surface({ color: K.ground, contentColor: K.ink }, content);
    const pad = M.fillMaxSize().padding({ horizontal: E, top: E - 8, bottom: E });
    if (flat) return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(12) }, count(M.weight(1)), edit));
    if (f === "small") return root(Column(pad, head, Spacer(M.weight(1)), count(M.fillMaxWidth())));
    if (f === "wide") return root(Column(pad, head, Spacer(M.height(4)),
      Row(M.fillMaxWidth().weight(1), { horizontalArrangement: Arrangement.spacedBy(16) }, Column(M.weight(0.45).fillMaxHeight(), Spacer(M.weight(1)), count(M.fillMaxWidth())),
        quote(M.weight(0.55).fillMaxHeight(), fit((W - 2 * E - 16) * 0.55, H - (E - 8) - E - eb - 4, 13)))));
    const big = f === "large", countH = hs * 1.2 * fs + 8 + bh + 8 + 13 * 1.25 * fs, statsH = big ? 16 + 1 + 12 + 17 * 1.25 * fs + 4 + 13 * 1.25 * fs : 0;
    const qsz = fit(W - 2 * E, H - (E - 8) - E - eb - 4 - countH - statsH - 20, big ? 17 : 15);
    return root(Column(pad, head, Spacer(M.height(4)), count(M.fillMaxWidth()), big ? Spacer(M.height(16)) : null, big ? stats : null, Spacer(M.height(20)), quote(M.fillMaxWidth().weight(1), qsz)));
  },
};
