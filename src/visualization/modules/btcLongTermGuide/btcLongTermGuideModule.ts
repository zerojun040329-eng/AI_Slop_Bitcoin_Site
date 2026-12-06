import { registerCustomStage } from '../../registry/customStageRegistry';
import type {
  VisualizationContentModule,
  VisualizationSceneSpec,
} from '../../schema/contentSchema';
import { Step01PowerLawStage } from './Step01PowerLawStage';
import { Step02HalvingCycleStage } from './Step02HalvingCycleStage';
import { Step03CyclePhasesStage } from './Step03CyclePhasesStage';
import { Step04AlignedCyclesStage } from './Step04AlignedCyclesStage';
import { Step05DcaSimulationStage } from './Step05DcaSimulationStage';
import { Step06PutHedgeStage } from './Step06PutHedgeStage';
import { Step07UnifiedTimelineStage } from './Step07UnifiedTimelineStage';
import { Step08ConclusionStage } from './Step08ConclusionStage';

const FALLBACK_GRAPH_SCENE: VisualizationSceneSpec = {
  type: 'graph',
  viewBox: '0 0 720 340',
  xLabel: 'Time',
  yLabel: 'USD',
  xDomain: [0, 100],
  yDomain: [0, 100],
  series: [{ id: 's', label: 'BTC', color: 'gold', points: [{ x: 0, y: 10 }, { x: 100, y: 90 }] }],
};

const FALLBACK_TIMELINE_SCENE: VisualizationSceneSpec = {
  type: 'timeline',
  viewBox: '0 0 720 340',
  startLabel: '0M',
  endLabel: '48M',
  currentPosition: 50,
  markers: [{ id: 'm', position: 50, label: 'Halving', color: 'gold', active: true }],
};

const FALLBACK_SIM_SCENE: VisualizationSceneSpec = {
  type: 'interactive-simulation',
  viewBox: '0 0 720 340',
  simulationKey: 'btc-guide-fallback',
  initialParams: {},
};

const FALLBACK_STRUCTURE_SCENE: VisualizationSceneSpec = {
  type: 'structure-diagram',
  viewBox: '0 0 720 340',
  orientation: 'vertical',
  nodes: [{ id: 'root', label: 'Strategy Rule', level: 0, column: 0, color: 'gold', active: true }],
};

export const BTC_GUIDE_STAGE_KEYS = {
  step01: 'btc-step-01-power-law',
  step02: 'btc-step-02-halving-cycle',
  step03: 'btc-step-03-cycle-phases',
  step04: 'btc-step-04-aligned-cycles',
  step05: 'btc-step-05-dca-simulation',
  step06: 'btc-step-06-put-hedge',
  step07: 'btc-step-07-unified-timeline',
  step08: 'btc-step-08-conclusion',
} as const;

registerCustomStage(BTC_GUIDE_STAGE_KEYS.step01, Step01PowerLawStage);
registerCustomStage(BTC_GUIDE_STAGE_KEYS.step02, Step02HalvingCycleStage);
registerCustomStage(BTC_GUIDE_STAGE_KEYS.step03, Step03CyclePhasesStage);
registerCustomStage(BTC_GUIDE_STAGE_KEYS.step04, Step04AlignedCyclesStage);
registerCustomStage(BTC_GUIDE_STAGE_KEYS.step05, Step05DcaSimulationStage);
registerCustomStage(BTC_GUIDE_STAGE_KEYS.step06, Step06PutHedgeStage);
registerCustomStage(BTC_GUIDE_STAGE_KEYS.step07, Step07UnifiedTimelineStage);
registerCustomStage(BTC_GUIDE_STAGE_KEYS.step08, Step08ConclusionStage);

export const BTC_LONG_TERM_GUIDE_MODULE: VisualizationContentModule = {
  id: 'btc-why-we-invest-this-way',
  title: '왜 우리는 비트코인을 이렇게 투자하는가?',
  subtitle: 'Bitcoin Power Law, Halving Cycle and Long-term Investment Strategy',
  description:
    '실제 비트코인 일봉 데이터와 Power Law 장기 추세, 약 4년 반감기 사이클의 3개 구간 구조, 상승전환 구간 적립매수(DCA), 그리고 5-Strike 풋옵션 하락 방어가 어떻게 하나의 규율 있는 장기 투자 전략으로 연결되는지 8단계 인터랙티브 시각화로 검증합니다.',
  category: '비트코인 장기 투자 전략',
  difficulty: 'intermediate',
  estimatedMinutes: 12,
  steps: [
    {
      id: 'step-01',
      order: 1,
      title: '장기 우상향과 Power Law 모델',
      coreQuestion: '비트코인의 장기 가격 궤적을 시간의 거듭제곱 법칙으로 읽으면 어떤 질서가 드러나는가?',
      shortDescription:
        '선형 가격축에서는 최근 변동만 크게 보이지만, 가격과 제네시스 경과 일수를 모두 로그(Log-Log)로 변환하면 장기 가격은 P(d) = 3.096 × 10⁻¹⁷ × d⁵·⁶⁹⁰ 직선 주변을 따라 성장합니다.',
      keyTakeaway:
        '단기 급등락을 제거하고 로그-로그 좌표에서 관측하면, 비트코인은 제네시스 블록 이후 시간(d)의 5.690제곱에 비례하는 완만하지만 일관된 장기 우상향 추세를 유지해 왔습니다.',
      cautionNotes: [
        'Power Law 추세선은 과거 실제 가격 데이터에 기반한 경험적 근사 모델이며, 미래 가격을 확정적으로 보장하지 않습니다.',
        '가격 변동이 추세선 대비 크게 과열되거나 괴리될 수 있으므로, 추세선 자체가 단기 진입 시점을 대체하지는 않습니다.',
      ],
      visualizationType: 'graph',
      scene: FALLBACK_GRAPH_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step01,
      relatedConcepts: [
        {
          id: 'rel-01-02',
          title: '반감기와 약 4년 주기',
          summary: '추세선 위를 진동하는 순환 리듬 확인',
          targetStepId: 'step-02',
          color: 'gold',
        },
        {
          id: 'rel-01-04',
          title: '반감기 기준 사이클 비교',
          summary: '동일 출발선(0개월)으로 궤적 겹쳐보기',
          targetStepId: 'step-04',
          color: 'blue',
        },
      ],
    },
    {
      id: 'step-02',
      order: 2,
      title: '반감기와 약 4년 주기',
      coreQuestion: '장기 우상향 추세 위에서 반복되는 약 4년 순환 리듬은 어디에서 시작되는가?',
      shortDescription:
        '블록 보상 반감기(210,000블록마다 발생)를 시간축 위에 표시하면, 약 4년 간격의 공급 감소 이벤트 전후로 상승·조정·회복의 거시적 파동이 반복되는 흐름을 확인할 수 있습니다.',
      keyTakeaway:
        '반감기는 비트코인 프로토콜에 내장된 예정된 공급 전환점이며, 전체 장기 우상향 추세를 약 4년 단위의 관찰 가능한 사이클로 구분하는 기준 좌표가 됩니다.',
      cautionNotes: [
        '반감기 발생 자체가 즉각적이거나 일정한 비율의 가격 상승을 기계적으로 보장하는 것은 아닙니다.',
        '거시 유동성, 금리, 시장 참여자 구조 변화에 따라 사이클별 진폭과 고점 형성 시점은 달라질 수 있습니다.',
      ],
      visualizationType: 'timeline',
      scene: FALLBACK_TIMELINE_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step02,
      relatedConcepts: [
        {
          id: 'rel-02-03',
          title: '사이클 3구간 분리',
          summary: '0~18M · 18~30M · 30~48M 국면 분해',
          targetStepId: 'step-03',
          color: 'gold',
        },
        {
          id: 'rel-02-01',
          title: 'Power Law 장기 추세',
          summary: '순환 파동 아래의 기저 궤적 복습',
          targetStepId: 'step-01',
          color: 'white',
        },
      ],
    },
    {
      id: 'step-03',
      order: 3,
      title: '사이클별 상승 · 하락 · 상승전환 구간',
      coreQuestion: '각 4년 사이클 내부를 세 구간으로 나누면 수익과 손실 리스크는 어떻게 분포하는가?',
      shortDescription:
        '반감기를 0개월로 두고 상승 구간(0~18개월), 하락 구간(18~30개월), 상승전환 구간(30~48개월)으로 분해해 실제 수익률과 최대낙폭(MDD)을 비교합니다.',
      keyTakeaway:
        '역사적으로 급격한 확장 뒤 18~30개월 구간에서 깊은 낙폭(MDD)이 집중되었고, 이후 30~48개월 상승전환 구간에서는 변동성이 진정되며 다음 사이클을 준비하는 토대가 형성되었습니다.',
      cautionNotes: [
        '진행 중인 현재 사이클의 미완료 구간은 실제 데이터가 존재하는 최신 일자까지만 집계되며 미래 수치를 추정해 채우지 않습니다.',
        '과거 구간의 수익률과 MDD는 사이클 성숙도에 따라 점진적으로 완만해지는 경향을 보입니다.',
      ],
      visualizationType: 'graph',
      scene: FALLBACK_GRAPH_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step03,
      relatedConcepts: [
        {
          id: 'rel-03-04',
          title: '반감기 기준 정렬 비교',
          summary: '모든 사이클의 상대 궤적을 한눈에 비교',
          targetStepId: 'step-04',
          color: 'gold',
        },
        {
          id: 'rel-03-06',
          title: '하락 구간 풋옵션 방어',
          summary: '+18개월 시점 방어 헤지 연결',
          targetStepId: 'step-06',
          color: 'red',
        },
      ],
    },
    {
      id: 'step-04',
      order: 4,
      title: '반감기 기준(0개월) 정렬 사이클 비교',
      coreQuestion: '절대 날짜 대신 반감기 이후 경과 개월 수로 정렬하면 어떤 공통 구조가 보이는가?',
      shortDescription:
        '1차~4차 반감기 당일 가격을 100으로 정규화하여 0~48개월 좌표에 겹쳐 보면, 서로 다른 가격대에서도 과열(0~18M), 조정(18~30M), 저평가 누적(30~48M)의 위상이 정렬됩니다.',
      keyTakeaway:
        '절대 가격은 수십 배 이상 달랐지만 반감기 기준 상대 시간축으로 정렬하면 매수 유리 구간(+24M~+36M)과 리스크 관리 필요 구간(+18M 전후)이 일관된 위치에 놓입니다.',
      cautionNotes: [
        '현재 진행 중인 4차 사이클은 실제 데이터가 확보된 경과 월까지만 표시되고 중단됩니다.',
        '정규화 지수(반감기=100)와 실제 USD 가격 전환으로 스케일 차이와 절대 수준을 함께 점검할 수 있습니다.',
      ],
      visualizationType: 'graph',
      scene: FALLBACK_GRAPH_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step04,
      relatedConcepts: [
        {
          id: 'rel-04-05',
          title: '적립매수 전략 시뮬레이션',
          summary: '+24M~+36M 구간 일별 분할 매수 검증',
          targetStepId: 'step-05',
          color: 'gold',
        },
        {
          id: 'rel-04-03',
          title: '구간별 상세 지표',
          summary: '구간별 고점·저점·MDD 다시 보기',
          targetStepId: 'step-03',
          color: 'green',
        },
      ],
    },
    {
      id: 'step-05',
      order: 5,
      title: '상승전환 구간을 활용한 적립매수(DCA) 전략',
      coreQuestion: '왜 고점 추격 대신 침체 말기~상승전환 구간(+24M~+36M)에 기계적으로 분할 매수하는가?',
      shortDescription:
        '기본 규칙인 반감기 +30개월 중심 12개월(+24M~+36M) 동안 매일 동일 금액을 적립 매수했을 때의 누적 BTC, 평균 매수가, 미실현 손익과 수익률을 직접 조작해 검증합니다.',
      keyTakeaway:
        '예측으로 정확한 최저점을 맞히려 하기보다, 약세장이 마무리되는 +24M~+36M 구간에서 매일 기계적으로 분할 매수(DCA)하면 평균 매입 단가를 낮추며 안정적으로 수량을 확보할 수 있습니다.',
      cautionNotes: [
        '기본 시뮬레이션은 실전테스트 엔진과 동일한 하루 예산($100,000 / 365일) 및 거래 수수료 0.1% 규칙을 적용합니다.',
        '시작/종료 오프셋 슬라이더를 이동시켜 타이밍 변화에 따른 평단가와 누적 BTC 민감도를 직접 비교해 보세요.',
      ],
      visualizationType: 'interactive-simulation',
      scene: FALLBACK_SIM_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step05,
      relatedConcepts: [
        {
          id: 'rel-05-06',
          title: '보유 물량 + 풋옵션 헤지',
          summary: '적립한 BTC를 +18개월 하락 리스크로부터 보호',
          targetStepId: 'step-06',
          color: 'gold',
        },
        {
          id: 'rel-05-07',
          title: '전체 전략 통합 타임라인',
          summary: '매수부터 헤지 만기까지의 실행 순서 확인',
          targetStepId: 'step-07',
          color: 'blue',
        },
      ],
    },
    {
      id: 'step-06',
      order: 6,
      title: '장기 보유 + 풋옵션 결합 하락 방어',
      coreQuestion: '장기 보유 물량을 팔지 않고도 하락 구간(+18M~+30M)의 치명적 낙폭을 어떻게 제한할 수 있는가?',
      shortDescription:
        '앞 단계에서 적립한 BTC 수량 그대로 보유(Portfolio A)한 경우와, +18개월 시점에 1년 만기 5개 행사가 풋옵션을 매수해 결합한 경우(Portfolio B)의 MDD·손익·만기 페이오프를 비교합니다.',
      keyTakeaway:
        '현물 전량을 매도해 상승 추세에서 이탈하는 대신, 하락 취약 구간(+18M)에 확정 비용(프리미엄)으로 OTM 풋옵션 사다리를 구축하면 하방 꼬리 위험과 포트폴리오 MDD를 구조적으로 완화할 수 있습니다.',
      cautionNotes: [
        '시장 하락이 발생하지 않으면 지불한 풋옵션 프리미엄은 만기 시 소멸(가치 0)되어 비용으로 남습니다.',
        '옵션 이론가는 실전테스트 엔진과 동일하게 블랙-숄즈 모델(r=4%, 30일 실현변동성 IV, 0/25/50/75/100% RV OTM 5개 행사가)로 산출됩니다.',
      ],
      visualizationType: 'interactive-simulation',
      scene: FALLBACK_SIM_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step06,
      relatedConcepts: [
        {
          id: 'rel-06-05',
          title: '적립매수 전략으로 돌아가기',
          summary: '보유 BTC 수량과 평단가 기준점 조정',
          targetStepId: 'step-05',
          color: 'green',
        },
        {
          id: 'rel-06-07',
          title: '9단계 통합 타임라인',
          summary: '전체 전략 순환 구조 연결하기',
          targetStepId: 'step-07',
          color: 'gold',
        },
      ],
    },
    {
      id: 'step-07',
      order: 7,
      title: '전체 전략 통합 타임라인',
      coreQuestion: '반감기 · 적립매수 · 장기보유 · 풋옵션 헤지가 실제 시간축 위에서 어떤 순서로 맞물려 작동하는가?',
      shortDescription:
        '이전 사이클의 +24M~+36M 적립매수부터 반감기 통과, 0~18M 상승 구간 무매매 보유, +18M 풋옵션 진입, 18~30M 하락 방어 및 +30M 만기 정산까지 9개 실행 이정표를 한 화면에서 추적합니다.',
      keyTakeaway:
        '이 전략은 매 순간 시장을 예측해 대응하는 것이 아니라, 사이클의 각 위상에 맞는 단일 규칙(적립 · 보유 · 보험 · 정산)을 순서대로 실행하는 폐쇄 루프(Closed-loop) 시스템입니다.',
      cautionNotes: [
        '각 이정표(#1~#9)를 클릭하거나 자동 재생으로 전체 사이클이 어떻게 다음 적립 구간(+24M)으로 이어지는지 살펴보세요.',
      ],
      visualizationType: 'timeline',
      scene: FALLBACK_TIMELINE_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step07,
      relatedConcepts: [
        {
          id: 'rel-07-08',
          title: '전략의 장점, 한계 및 결론',
          summary: '다양한 미래 경로에 대한 규칙의 강점과 한계 점검',
          targetStepId: 'step-08',
          color: 'gold',
        },
        {
          id: 'rel-07-06',
          title: '풋옵션 헤지 상세',
          summary: '+18M 진입 ~ +30M 만기 페이오프 확인',
          targetStepId: 'step-06',
          color: 'purple',
        },
      ],
    },
    {
      id: 'step-08',
      order: 8,
      title: '전략의 장점, 한계 및 실제 성과 검증',
      coreQuestion: '미래 시장이 예상과 다르게 움직이더라도 왜 단순하고 일관된 규칙이 필요한가?',
      shortDescription:
        '과거 실증 성과와 함께 강세·횡보·급락의 가상 미래 경로를 나란히 배치하여, 규칙 기반 전략이 감정에 휘둘리지 않고 극단적 손실을 통제하는 원리와 현실적 한계를 정리합니다.',
      keyTakeaway:
        '시장을 정확하게 예측하는 대신, 다양한 시장 상황에 대응할 수 있는 단순하고 명확한 규칙을 만든다.',
      cautionNotes: [
        '가상 미래 경로 시나리오는 역사적 데이터가 아닌 구조 설명용 시뮬레이션 경로입니다.',
        '과거 사이클 성과(2·3차 실전테스트 검증 결과 포함)는 미래 수익을 보장하지 않으며, 현물·옵션 시장 유동성과 세금·수수료 조건을 함께 고려해야 합니다.',
      ],
      visualizationType: 'structure-diagram',
      scene: FALLBACK_STRUCTURE_SCENE,
      customStageKey: BTC_GUIDE_STAGE_KEYS.step08,
      relatedConcepts: [
        {
          id: 'rel-08-01',
          title: '처음으로: Power Law 추세',
          summary: '전체 논리의 출발점 다시 확인하기',
          targetStepId: 'step-01',
          color: 'gold',
        },
        {
          id: 'rel-08-05',
          title: '적립매수 시뮬레이터',
          summary: '매수 파라미터 직접 실험하기',
          targetStepId: 'step-05',
          color: 'green',
        },
      ],
    },
  ],
};
