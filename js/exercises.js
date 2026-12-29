// 근육 목록과 운동 종목 데이터

// big: 회복이 오래 걸리는 큰 근육
export const MUSCLES = {
  chest:     { name: '가슴',       big: true },
  frontDelt: { name: '앞어깨' },
  sideDelt:  { name: '옆어깨' },
  rearDelt:  { name: '뒷어깨' },
  biceps:    { name: '이두' },
  triceps:   { name: '삼두' },
  forearms:  { name: '전완' },
  traps:     { name: '승모근',     big: true },
  midBack:   { name: '등 중앙',    big: true },
  lats:      { name: '광배근',     big: true },
  lowBack:   { name: '허리',       big: true },
  abs:       { name: '복근' },
  obliques:  { name: '옆구리' },
  glutes:    { name: '엉덩이',     big: true },
  quads:     { name: '앞허벅지',   big: true },
  adductors: { name: '안쪽허벅지', big: true },
  hams:      { name: '뒤허벅지',   big: true },
  calves:    { name: '종아리' },
};

// 기구 종류. how: 입력하는 숫자의 뜻, bar: 기본 봉 무게(원판을 끼우는 기구만)
export const TYPES = {
  barbell:    { name: '바벨',        unit: 'kg',   how: '봉 포함 총 무게', bar: 20 },
  smith:      { name: '스미스',      unit: 'kg',   how: '봉 포함 총 무게', bar: 15 },
  plated:     { name: '원판 머신',   unit: 'kg',   how: '끼운 원판의 합계', bar: 0 },
  dumbbell:   { name: '덤벨',        unit: 'kg',   how: '덤벨 한 개 무게' },
  kettlebell: { name: '케틀벨',      unit: 'kg',   how: '케틀벨 한 개 무게' },
  machine:    { name: '머신',        unit: 'kg',   how: '핀을 꽂은 무게' },
  cable:      { name: '케이블',      unit: 'kg',   how: '핀을 꽂은 무게' },
  bodyweight: { name: '맨몸',        unit: 'kg',   how: '추가 중량 (보조는 마이너스)' },
  band:       { name: '밴드',        unit: '단계', how: '밴드 세기 1~6단계' },
  time:       { name: '버티기',      unit: 'kg',   how: '추가 중량' },
};

// 케틀벨은 일정 간격이 아니라 정해진 규격으로 나온다
export const KETTLEBELLS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48];

// 피커의 부위 필터
export const GROUPS = {
  가슴: ['chest'],
  등: ['lats', 'midBack', 'traps', 'lowBack'],
  어깨: ['frontDelt', 'sideDelt', 'rearDelt'],
  팔: ['biceps', 'triceps', 'forearms'],
  하체: ['quads', 'hams', 'glutes', 'adductors', 'calves'],
  코어: ['abs', 'obliques'],
};

// 종류별 기본값: 목표 반복 범위(lo~hi), 증량 단위(inc), 휴식(rest, 초)
export const TYPE_DEFAULTS = {
  barbell:    { lo: 6,  hi: 10, inc: 2.5, rest: 150 },
  dumbbell:   { lo: 8,  hi: 12, inc: 2,   rest: 90 },
  smith:      { lo: 8,  hi: 12, inc: 2.5, rest: 120 },
  plated:     { lo: 8,  hi: 12, inc: 5,   rest: 120 },
  kettlebell: { lo: 8,  hi: 15, inc: 4,   rest: 90 },
  band:       { lo: 12, hi: 20, inc: 1,   rest: 60 },
  machine:    { lo: 8,  hi: 12, inc: 5,   rest: 90 },
  cable:      { lo: 10, hi: 15, inc: 2.5, rest: 75 },
  bodyweight: { lo: 8,  hi: 15, inc: 2.5, rest: 90 },
  time:       { lo: 30, hi: 60, inc: 5,   rest: 60 },
};

const ex = (id, name, type, primary, secondary = [], extra = {}) =>
  ({ id, name, type, primary, secondary, ...TYPE_DEFAULTS[type], ...extra });

// pieces: 덤벨처럼 양손에 드는 경우 총 볼륨 계산에 2를 곱한다.
// ref: [기준 종목, 비율]. 첫 무게를 추천할 때 기준 종목 1RM에 곱하는 대략값
// bw: 맨몸 운동에서 체중 중 실제로 드는 비율 (대략값)
export const LIBRARY = [
  // 바벨
  ex('bench', '벤치프레스', 'barbell', ['chest'], ['frontDelt', 'triceps'], { ref: ['bench', 1] }),
  ex('incline-bench', '인클라인 벤치프레스', 'barbell', ['chest', 'frontDelt'], ['triceps'], { ref: ['bench', 0.8] }),
  ex('close-bench', '클로즈그립 벤치프레스', 'barbell', ['triceps'], ['chest', 'frontDelt'], { ref: ['bench', 0.85] }),
  ex('ohp', '오버헤드프레스', 'barbell', ['frontDelt'], ['sideDelt', 'triceps', 'traps'], { lo: 5, hi: 8, ref: ['ohp', 1] }),
  ex('squat', '백스쿼트', 'barbell', ['quads', 'glutes'], ['adductors', 'hams', 'lowBack'], { lo: 5, hi: 8, inc: 5, rest: 180, ref: ['squat', 1] }),
  ex('front-squat', '프론트스쿼트', 'barbell', ['quads'], ['glutes', 'abs', 'adductors'], { lo: 5, hi: 8, rest: 180, ref: ['squat', 0.8] }),
  ex('deadlift', '데드리프트', 'barbell', ['hams', 'glutes', 'lowBack'], ['traps', 'lats', 'forearms', 'quads'], { lo: 3, hi: 6, inc: 5, rest: 180, ref: ['deadlift', 1] }),
  ex('sumo', '스모 데드리프트', 'barbell', ['glutes', 'adductors', 'quads'], ['hams', 'lowBack', 'traps', 'forearms'], { lo: 3, hi: 6, inc: 5, rest: 180, ref: ['deadlift', 1] }),
  ex('rdl', '루마니안 데드리프트', 'barbell', ['hams', 'glutes'], ['lowBack', 'forearms'], { lo: 8, hi: 12, ref: ['deadlift', 0.7] }),
  ex('row', '바벨로우', 'barbell', ['midBack', 'lats'], ['rearDelt', 'biceps', 'lowBack'], { ref: ['bench', 0.8] }),
  ex('hip-thrust', '힙쓰러스트', 'barbell', ['glutes'], ['hams', 'adductors'], { lo: 8, hi: 12, inc: 5, ref: ['squat', 1] }),
  ex('shrug', '바벨 슈러그', 'barbell', ['traps'], ['forearms'], { lo: 10, hi: 15, rest: 90, ref: ['deadlift', 0.6] }),
  ex('curl', '바벨컬', 'barbell', ['biceps'], ['forearms'], { lo: 8, hi: 12, rest: 75, ref: ['bench', 0.4] }),
  ex('skull', '라잉 트라이셉스 익스텐션', 'barbell', ['triceps'], [], { lo: 8, hi: 12, rest: 75, ref: ['bench', 0.35] }),

  // 덤벨
  ex('db-bench', '덤벨 벤치프레스', 'dumbbell', ['chest'], ['frontDelt', 'triceps'], { pieces: 2, ref: ['bench', 0.38] }),
  ex('db-incline', '인클라인 덤벨프레스', 'dumbbell', ['chest', 'frontDelt'], ['triceps'], { pieces: 2, ref: ['bench', 0.32] }),
  ex('db-fly', '덤벨 플라이', 'dumbbell', ['chest'], ['frontDelt'], { pieces: 2, lo: 10, hi: 15, ref: ['bench', 0.18] }),
  ex('db-press', '덤벨 숄더프레스', 'dumbbell', ['frontDelt'], ['sideDelt', 'triceps'], { pieces: 2, ref: ['ohp', 0.4] }),
  ex('lateral', '사이드 레터럴 레이즈', 'dumbbell', ['sideDelt'], ['traps'], { pieces: 2, lo: 12, hi: 20, inc: 1, rest: 60, ref: ['ohp', 0.16] }),
  ex('rear-raise', '벤트오버 레터럴 레이즈', 'dumbbell', ['rearDelt'], ['midBack'], { pieces: 2, lo: 12, hi: 20, inc: 1, rest: 60, ref: ['ohp', 0.14] }),
  ex('db-row', '원암 덤벨로우', 'dumbbell', ['lats', 'midBack'], ['biceps', 'rearDelt'], { pieces: 2, ref: ['bench', 0.38] }),
  ex('db-curl', '덤벨컬', 'dumbbell', ['biceps'], ['forearms'], { pieces: 2, inc: 1, rest: 60, ref: ['bench', 0.17] }),
  ex('hammer', '해머컬', 'dumbbell', ['biceps', 'forearms'], [], { pieces: 2, inc: 1, rest: 60, ref: ['bench', 0.19] }),
  ex('db-ext', '오버헤드 트라이셉스 익스텐션', 'dumbbell', ['triceps'], [], { rest: 60, ref: ['bench', 0.28] }),
  ex('goblet', '고블릿 스쿼트', 'dumbbell', ['quads', 'glutes'], ['adductors', 'abs'], { lo: 10, hi: 15, ref: ['squat', 0.35] }),
  ex('db-lunge', '덤벨 런지', 'dumbbell', ['quads', 'glutes'], ['hams', 'adductors'], { pieces: 2, ref: ['squat', 0.18] }),
  ex('bulgarian', '불가리안 스플릿 스쿼트', 'dumbbell', ['quads', 'glutes'], ['hams', 'adductors'], { pieces: 2, ref: ['squat', 0.17] }),
  ex('db-rdl', '덤벨 루마니안 데드리프트', 'dumbbell', ['hams', 'glutes'], ['lowBack', 'forearms'], { pieces: 2, ref: ['deadlift', 0.25] }),
  ex('wrist-curl', '리스트 컬', 'dumbbell', ['forearms'], [], { pieces: 2, lo: 12, hi: 20, inc: 1, rest: 60, ref: ['bench', 0.14] }),

  // 머신·케이블
  ex('chest-press', '체스트프레스 머신', 'machine', ['chest'], ['frontDelt', 'triceps'], { ref: ['bench', 0.9] }),
  ex('pulldown', '랫풀다운', 'machine', ['lats'], ['biceps', 'midBack', 'rearDelt'], { ref: ['bench', 0.85] }),
  ex('leg-press', '레그프레스', 'plated', ['quads', 'glutes'], ['adductors', 'hams'], { inc: 10, rest: 120, ref: ['squat', 1.8] }),
  ex('leg-ext', '레그 익스텐션', 'machine', ['quads'], [], { lo: 10, hi: 15, rest: 75, ref: ['squat', 0.55] }),
  ex('leg-curl', '레그컬', 'machine', ['hams'], ['calves'], { lo: 10, hi: 15, rest: 75, ref: ['squat', 0.4] }),
  ex('adduction', '이너타이 머신', 'machine', ['adductors'], [], { lo: 12, hi: 20, rest: 60, ref: ['squat', 0.5] }),
  ex('calf-machine', '카프레이즈 머신', 'machine', ['calves'], [], { lo: 10, hi: 20, rest: 60, ref: ['squat', 0.7] }),
  ex('cable-row', '시티드 케이블로우', 'cable', ['midBack', 'lats'], ['biceps', 'rearDelt'], { lo: 8, hi: 12, rest: 90, ref: ['bench', 0.8] }),
  ex('cable-fly', '케이블 플라이', 'cable', ['chest'], ['frontDelt'], { ref: ['bench', 0.2] }),
  ex('pushdown', '트라이셉스 푸시다운', 'cable', ['triceps'], [], { ref: ['bench', 0.4] }),
  ex('face-pull', '페이스풀', 'cable', ['rearDelt'], ['midBack', 'traps'], { lo: 12, hi: 20, ref: ['bench', 0.3] }),
  ex('cable-crunch', '케이블 크런치', 'cable', ['abs'], ['obliques'], { ref: ['bench', 0.5] }),

  ex('ez-curl', 'EZ바 컬', 'barbell', ['biceps'], ['forearms'], { bar: 10, lo: 8, hi: 12, rest: 75, ref: ['bench', 0.38] }),
  ex('shoulder-machine', '숄더프레스 머신', 'machine', ['frontDelt'], ['sideDelt', 'triceps'], { ref: ['ohp', 1] }),
  ex('pec-deck', '펙덱 플라이', 'machine', ['chest'], ['frontDelt'], { lo: 10, hi: 15, ref: ['bench', 0.55] }),
  ex('rear-fly', '리버스 펙덱', 'machine', ['rearDelt'], ['midBack'], { lo: 12, hi: 20, ref: ['bench', 0.35] }),
  ex('abduction', '아웃타이 머신', 'machine', ['glutes'], [], { lo: 12, hi: 20, rest: 60, ref: ['squat', 0.5] }),
  ex('back-ext', '백 익스텐션', 'bodyweight', ['lowBack'], ['glutes', 'hams'], { bw: 0.5, lo: 10, hi: 20, rest: 60, loadable: true }),
  ex('cable-lateral', '케이블 레터럴 레이즈', 'cable', ['sideDelt'], [], { lo: 12, hi: 20, inc: 1.25, rest: 60, ref: ['ohp', 0.12] }),
  ex('cable-curl', '케이블 컬', 'cable', ['biceps'], ['forearms'], { ref: ['bench', 0.35] }),

  // 스미스·원판 머신
  ex('smith-bench', '스미스 벤치프레스', 'smith', ['chest'], ['frontDelt', 'triceps'], { ref: ['bench', 0.95] }),
  ex('smith-incline', '스미스 인클라인 프레스', 'smith', ['chest', 'frontDelt'], ['triceps'], { ref: ['bench', 0.8] }),
  ex('smith-ohp', '스미스 숄더프레스', 'smith', ['frontDelt'], ['sideDelt', 'triceps'], { ref: ['ohp', 1] }),
  ex('smith-squat', '스미스 스쿼트', 'smith', ['quads', 'glutes'], ['adductors', 'hams'], { inc: 5, rest: 150, ref: ['squat', 0.95] }),
  ex('smith-row', '스미스 로우', 'smith', ['midBack', 'lats'], ['rearDelt', 'biceps'], { ref: ['bench', 0.8] }),
  ex('hack-squat', '핵 스쿼트', 'plated', ['quads'], ['glutes', 'adductors'], { rest: 150, ref: ['squat', 0.9] }),
  ex('plated-press', '원판 체스트프레스', 'plated', ['chest'], ['frontDelt', 'triceps'], { ref: ['bench', 0.85] }),
  ex('plated-row', '원판 로우', 'plated', ['midBack', 'lats'], ['biceps', 'rearDelt'], { ref: ['bench', 0.8] }),
  ex('t-bar', '티바 로우', 'plated', ['midBack', 'lats'], ['rearDelt', 'biceps', 'lowBack'], { ref: ['bench', 0.65] }),

  // 케틀벨
  ex('kb-swing', '케틀벨 스윙', 'kettlebell', ['glutes', 'hams'], ['lowBack', 'forearms'], { lo: 12, hi: 20, ref: ['deadlift', 0.25] }),
  ex('kb-goblet', '케틀벨 고블릿 스쿼트', 'kettlebell', ['quads', 'glutes'], ['adductors', 'abs'], { ref: ['squat', 0.33] }),
  ex('kb-press', '케틀벨 프레스', 'kettlebell', ['frontDelt'], ['triceps', 'sideDelt', 'abs'], { lo: 6, hi: 12, ref: ['ohp', 0.38] }),
  ex('kb-row', '케틀벨 로우', 'kettlebell', ['lats', 'midBack'], ['biceps', 'rearDelt'], { ref: ['bench', 0.36] }),
  ex('kb-deadlift', '케틀벨 데드리프트', 'kettlebell', ['glutes', 'hams'], ['lowBack', 'quads', 'forearms'], { ref: ['deadlift', 0.35] }),
  ex('kb-carry', '케틀벨 파머스 캐리', 'time', ['forearms', 'traps'], ['abs', 'obliques'], { loadable: true }),

  // 밴드
  ex('band-row', '밴드 로우', 'band', ['midBack', 'lats'], ['biceps', 'rearDelt']),
  ex('band-pull', '밴드 풀어파트', 'band', ['rearDelt'], ['midBack', 'traps']),
  ex('band-press', '밴드 체스트프레스', 'band', ['chest'], ['frontDelt', 'triceps']),
  ex('band-squat', '밴드 스쿼트', 'band', ['quads', 'glutes'], ['adductors']),
  ex('band-lateral', '밴드 레터럴 레이즈', 'band', ['sideDelt'], []),
  ex('band-curl', '밴드 컬', 'band', ['biceps'], ['forearms']),

  // 홈트·맨몸
  ex('pushup', '푸시업', 'bodyweight', ['chest'], ['triceps', 'frontDelt', 'abs'], { bw: 0.64, lo: 10, hi: 20 }),
  ex('pike-pushup', '파이크 푸시업', 'bodyweight', ['frontDelt'], ['triceps', 'sideDelt'], { bw: 0.7, lo: 6, hi: 12 }),
  ex('pullup', '풀업', 'bodyweight', ['lats'], ['biceps', 'midBack', 'forearms'], { bw: 1, lo: 5, hi: 10, rest: 150, loadable: true }),
  ex('chinup', '친업', 'bodyweight', ['lats', 'biceps'], ['midBack', 'forearms'], { bw: 1, lo: 5, hi: 10, rest: 150, loadable: true }),
  ex('dips', '딥스', 'bodyweight', ['chest', 'triceps'], ['frontDelt'], { bw: 1, lo: 6, hi: 12, rest: 120, loadable: true }),
  ex('inverted-row', '인버티드 로우', 'bodyweight', ['midBack', 'lats'], ['biceps', 'rearDelt'], { bw: 0.6 }),
  ex('bw-squat', '맨몸 스쿼트', 'bodyweight', ['quads', 'glutes'], ['adductors', 'hams'], { bw: 0.7, lo: 15, hi: 30, rest: 60 }),
  ex('bw-lunge', '맨몸 런지', 'bodyweight', ['quads', 'glutes'], ['hams', 'adductors'], { bw: 0.75, lo: 10, hi: 20, rest: 60 }),
  ex('bridge', '힙 브릿지', 'bodyweight', ['glutes'], ['hams', 'lowBack'], { bw: 0.5, lo: 15, hi: 25, rest: 60 }),
  ex('nordic', '노르딕 컬', 'bodyweight', ['hams'], ['glutes', 'calves'], { bw: 0.7, lo: 4, hi: 10 }),
  ex('calf-raise', '맨몸 카프레이즈', 'bodyweight', ['calves'], [], { bw: 1, lo: 15, hi: 30, rest: 45 }),
  ex('leg-raise', '행잉 레그레이즈', 'bodyweight', ['abs'], ['obliques', 'forearms'], { bw: 0.4, rest: 60 }),
  ex('crunch', '크런치', 'bodyweight', ['abs'], ['obliques'], { bw: 0.3, lo: 15, hi: 30, rest: 45 }),
  ex('twist', '러시안 트위스트', 'bodyweight', ['obliques'], ['abs'], { bw: 0.3, lo: 20, hi: 40, rest: 45 }),
  ex('superman', '슈퍼맨', 'bodyweight', ['lowBack'], ['glutes'], { bw: 0.4, lo: 12, hi: 20, rest: 45 }),
  ex('plank', '플랭크', 'time', ['abs'], ['obliques', 'frontDelt']),
  ex('side-plank', '사이드 플랭크', 'time', ['obliques'], ['abs', 'sideDelt'], { lo: 20, hi: 45 }),
  ex('wall-sit', '월싯', 'time', ['quads'], ['glutes']),
];

export const DEFAULT_ROUTINES = [
  { id: 'push', name: '밀기', items: [['bench', 4], ['ohp', 3], ['db-incline', 3], ['lateral', 3], ['pushdown', 3]] },
  { id: 'pull', name: '당기기', items: [['deadlift', 3], ['pulldown', 4], ['row', 3], ['face-pull', 3], ['curl', 3]] },
  { id: 'legs', name: '하체', items: [['squat', 4], ['rdl', 3], ['leg-press', 3], ['leg-curl', 3], ['calf-machine', 4]] },
  { id: 'machine', name: '머신 전신', items: [['chest-press', 3], ['pulldown', 3], ['leg-press', 3], ['shoulder-machine', 3], ['leg-curl', 3], ['cable-crunch', 3]] },
  { id: 'dumbbell', name: '덤벨 전신', items: [['goblet', 3], ['db-bench', 3], ['db-row', 3], ['db-rdl', 3], ['db-press', 3], ['db-curl', 2]] },
  { id: 'kettlebell', name: '케틀벨 전신', items: [['kb-goblet', 3], ['kb-swing', 4], ['kb-press', 3], ['kb-row', 3], ['plank', 3]] },
  { id: 'home', name: '전신 홈트', items: [['pushup', 4], ['bw-squat', 4], ['bw-lunge', 3], ['bridge', 3], ['superman', 3], ['plank', 3]] },
].map(r => ({ ...r, items: r.items.map(([ex, sets]) => ({ ex, sets })) }));

// 기준 종목의 체중 대비 1RM 배수. [초급, 중급, 상급, 최상급]의 시작점.
// 공개된 표마다 값이 달라 대략의 위치를 보는 용도로만 쓴다. 기준 체중은 남 75kg, 여 60kg.
export const LEVELS = ['입문', '초급', '중급', '상급', '최상급'];
export const STANDARDS = {
  m: { ref: 75, bench: [0.75, 1, 1.25, 1.5], squat: [1, 1.25, 1.5, 1.75], deadlift: [1, 1.35, 1.7, 2], ohp: [0.5, 0.65, 0.8, 1] },
  f: { ref: 60, bench: [0.4, 0.6, 0.8, 1], squat: [0.7, 0.95, 1.2, 1.45], deadlift: [0.8, 1.1, 1.4, 1.7], ohp: [0.35, 0.5, 0.65, 0.8] },
};
