// 요인별 사망 위험비(HR). 출처: Li Y 외, Circulation 2018;138:345–355, Table 2 (전체 사망, 다변량 보정).
// py = 해당 범주의 관찰 인년(person-years). 연구 집단 평균 위험비를 구할 때 가중치로 쓴다.
const LI2018 = {
  source: 'Li 외, Circulation 2018, Table 2',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6207481/',
};

export default {
  smoking: {
    ...LI2018,
    label: '흡연',
    options: {
      never: { label: '피운 적 없음', hr: 1.0, py: 1508401 },
      past: { label: '끊었음', hr: 1.41, py: 1505488 },
      cur1: { label: '피움 · 하루 1~14개비', hr: 2.02, py: 174422 },
      cur15: { label: '피움 · 하루 15~24개비', hr: 2.33, py: 163678 },
      cur25: { label: '피움 · 하루 25개비 이상', hr: 2.87, py: 99716 },
    },
  },
  alcohol: {
    ...LI2018,
    label: '음주 (소주 1잔 ≈ 알코올 6~7g)',
    options: {
      g0: { label: '마시지 않음', hr: 1.27, py: 1037840 },
      g1_5: { label: '주 1~4잔 정도', hr: 1.03, py: 1087210 },
      g5_15: { label: '하루 1~2잔', hr: 1.0, py: 773186 },
      g15_30: { label: '하루 3~4잔', hr: 0.99, py: 345034 },
      g30: { label: '하루 5잔 이상', hr: 1.25, py: 208434 },
    },
  },
  activity: {
    ...LI2018,
    label: '운동 (빠르게 걷기 이상, 일주일 합계)',
    options: {
      h0: { label: '거의 안 함', hr: 1.0, py: 1089120 },
      h0_1: { label: '1시간 미만', hr: 0.65, py: 921192 },
      h1: { label: '1~3시간', hr: 0.56, py: 515731 },
      h3_5: { label: '3.5~6시간', hr: 0.50, py: 369688 },
      h6: { label: '6시간 이상', hr: 0.44, py: 555972 },
    },
  },
  bmi: {
    ...LI2018,
    label: '키와 몸무게 (체질량지수)',
    // 18.5 미만은 연구 범위 밖이라 18.5~22.9 값을 쓴다.
    bands: [
      { max: 23, hr: 1.06, py: 624140 },
      { max: 25, hr: 1.0, py: 677848 },
      { max: 30, hr: 1.05, py: 1381081 },
      { max: 35, hr: 1.25, py: 518621 },
      { max: Infinity, hr: 1.67, py: 250013 },
    ],
  },
  diet: {
    ...LI2018,
    label: '식단 (채소·과일·통곡물·견과류는 많이, 가공육·단 음료·튀김은 적게)',
    options: {
      q1: { label: '전혀 아니다', hr: 1.0, py: 736051 },
      q2: { label: '별로 아니다', hr: 0.86, py: 701947 },
      q3: { label: '보통', hr: 0.77, py: 689795 },
      q4: { label: '대체로 그렇다', hr: 0.70, py: 672973 },
      q5: { label: '매우 그렇다', hr: 0.63, py: 650937 },
    },
  },
};
