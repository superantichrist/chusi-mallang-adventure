export const SLIMES = Object.freeze({
  clear: {
    id: 'clear',
    name: '클리어 슬라임',
    word: '쫀득, 뽀글!',
    slamWord: '꾸욱— 뽀글톡톡!!',
    color: '#8ee654',
    accent: '#eaffb5',
    deep: '#4d9420',
    bounce: 1.0,
    desc: '투명한 막과 기포가 쫀득하게 터지는 기본 말랑이 땅!'
  },
  butter: {
    id: 'butter',
    name: '버터 슬라임',
    word: '폭신, 사르르~',
    slamWord: '푹신— 크림 스퀴시!',
    color: '#ffd15c',
    accent: '#fff5c2',
    deep: '#b57f10',
    bounce: 1.02,
    slippery: true,
    desc: '크림처럼 매끄럽게 미끄러지며 포근한 소리가 나는 버터 길!'
  },
  floam: {
    id: 'floam',
    name: '크런치 폼볼',
    word: '바삭바삭!',
    slamWord: '와작— 바사삭!!',
    color: '#ff8ec0',
    accent: '#ffe0ef',
    deep: '#bc3a72',
    bounce: 1.08,
    breakable: true,
    desc: '폼볼 알갱이가 빼곡! 밟거나 꾹 찍으면 바사삭 터져요!'
  },
  jelly: {
    id: 'jelly',
    name: '탱글 푸딩 젤리',
    word: '탱글, 뽀이잉~!',
    slamWord: '초탄성 뽀오오잉!!',
    color: '#b685ff',
    accent: '#ebd9ff',
    deep: '#6a36bd',
    bounce: 1.62,
    spring: true,
    desc: '메이플 점프 발판급 초탄성 젤리! 밟는 순간 하늘로 뽀잉!'
  },
  beads: {
    id: 'beads',
    name: '워터 비즈',
    word: '찰박, 또르르~',
    slamWord: '찰박찰박 물방울!',
    color: '#5ed0f2',
    accent: '#d8f8ff',
    deep: '#1d7fa3',
    bounce: 1.08,
    desc: '투명 구슬들이 굴러가며 맑은 물소리를 내는 워터 비즈 길!'
  },
  cloud: {
    id: 'cloud',
    name: '클라우드 모찌',
    word: '보송, 몰랑~',
    slamWord: '몰랑몰랑 대쿠션!',
    color: '#e1d7ff',
    accent: '#ffffff',
    deep: '#8b7ac2',
    bounce: 1.06,
    desc: '하늘 위 뭉게구름 모찌 발판! 밟으면 포근한 공기 소리가 나요.'
  }
});

export const SLIME_IDS = Object.freeze(Object.keys(SLIMES));

export const IDOLS = Object.freeze({
  chusi: {
    id: 'chusi',
    name: '츄시',
    color: '#ffd83b',
    sprite: './assets/chusi.png',
    quote: '말랑이 밟고 2단 점프! 지하돌 어드벤처 출발~!'
  },
  luna: {
    id: 'luna',
    name: '루나',
    color: '#4de1d6',
    sprite: './assets/luna.png',
    buff: '민트 인이어 실드 (피격 1회 방어!)',
    quote: '앞에 버터 슬라임 길이 미끄러우니까 조심해! 내가 옆을 지킬게.'
  },
  momo: {
    id: 'momo',
    name: '모모',
    color: '#ff6ba9',
    sprite: './assets/momo.png',
    buff: '핑크 별빛 ×2 & 킹블 파워!',
    quote: '흥, 물음표 말랑 블록 밑에서 톡 쳐봐! 반짝이는 게 나올걸?'
  },
  rabi: {
    id: 'rabi',
    name: '라비',
    color: '#b685ff',
    sprite: './assets/rabi.png',
    buff: '라벤더 점프력 UP & 지장 오타 즉석 입덕!',
    quote: '저기 탱글 젤리 위에서 꾹! 슬램해봐요~ 엄청 높이 날아가요~'
  }
});

export const WORLDS = Object.freeze([
  {
    id: '1-1',
    number: 1,
    title: '1-1 말랑 슬라임 초원',
    subtitle: '메이플·마리오 감성 첫 모험! 6종 액괴를 밟고 물음표 블록을 쳐보자!',
    skyTop: '#8fd3ff',
    skyBottom: '#e9fad8',
    hillFar: '#9fd89b',
    hillNear: '#74c26f',
    dark: false,
    accent: '#8ee654',
    buddy: 'luna',
    length: 3400
  },
  {
    id: '1-2',
    number: 2,
    title: '1-2 빗속 버터 슬라임 거리',
    subtitle: '미끄러운 버터 다리와 워터 비즈 연못! 루나와 함께 달려요!',
    skyTop: '#6bb8d9',
    skyBottom: '#dff5ff',
    hillFar: '#6b9ab8',
    hillNear: '#4c7c9e',
    dark: false,
    rain: true,
    accent: '#ffd15c',
    buddy: 'luna',
    length: 3800
  },
  {
    id: '1-3',
    number: 3,
    title: '1-3 크런치 폼볼 노을 언덕',
    subtitle: '바사삭 부서지는 폼볼 다리와 탱글 젤리 점프대! 모모 합류!',
    skyTop: '#f598b8',
    skyBottom: '#ffe3bf',
    hillFar: '#d97a9e',
    hillNear: '#ba5a84',
    dark: false,
    accent: '#ff8ec0',
    buddy: 'momo',
    length: 4100
  },
  {
    id: '1-4',
    number: 4,
    title: '1-4 네온 대반(타이반) 타워',
    subtitle: '밤하늘 구름 발판과 믹스 콜! 라비와 함께 2단 점프 질주!',
    skyTop: '#1d133d',
    skyBottom: '#432169',
    hillFar: '#2e1a59',
    hillNear: '#3d2273',
    dark: true,
    accent: '#b685ff',
    buddy: 'rabi',
    length: 4300
  },
  {
    id: '1-5',
    number: 5,
    title: '1-5 단독 만석 아레나 피날레!',
    subtitle: '4인 완전체 행진! UO 무적 질주로 꿈의 메인 스테이지 깃발까지!',
    skyTop: '#24102b',
    skyBottom: '#692348',
    hillFar: '#47183b',
    hillNear: '#5c1f45',
    dark: true,
    accent: '#ffd83b',
    buddy: 'rabi',
    length: 4600
  }
]);
