/**
 * data.js — 프로젝트·활동 데이터
 * 새 항목을 추가할 때는 이 배열에 객체 하나만 추가하면 된다. (다른 코드는 수정할 필요 없음)
 *
 *  kind        : "project" 또는 "activity"  (필수)
 *  title       : 제목, 1~60자                (필수, 중복 불가)
 *  period      : { start: "2026" 또는 "2026.03", end: 같은 형식 | 생략 시 '현재 진행 중' }
 *                기간을 모르면 period 자체를 생략 → 정렬 시 맨 뒤
 *  organization, description, details[], tags[], links[{label, url(https://)}], icon : 선택
 */
export const ITEMS = [
  {
    kind: "project",
    icon: "📢",
    title: "모집중 — 서비스 QA",
    period: { start: "2026" },
    organization: "한국외대 동아리 · 프로젝트 모집 플랫폼",
    description:
      "한국외대 학생 실명 기반의 동아리·스터디·프로젝트 모집 및 협업 플랫폼 ‘모집중’의 QA를 맡고 있습니다. 낮은 신뢰도, 노쇼, 여러 앱에 흩어진 모집 소통 문제를 한곳에서 해결하는 서비스입니다.",
    details: [
      "모집 게시판·지원서 빌더·칸반식 지원자 관리 기능 테스트",
      "통합 캘린더, 그룹 허브(채팅·파일 공유·일정 투표), DM·알림 기능 검증",
      "버그 리포트 및 사용자 관점의 UX 개선점 제안",
    ],
    tags: ["QA", "React", "TypeScript", "tRPC", "PostgreSQL"],
    links: [{ label: "🐙 GitHub 저장소 보기", url: "https://github.com/flo3r04/mojibjung" }],
  },
  {
    kind: "project",
    icon: "🥕",
    title: "중고거래 웹사이트",
    // 제작 시기를 정확히 몰라 기간 생략 → 정렬 시 맨 뒤에 표시된다
    organization: "개인 프로젝트 · 당근마켓 클론",
    description:
      "당근마켓과 비슷한 중고거래 웹사이트를 직접 만들었습니다. 상품 등록부터 목록·상세 보기까지 웹 서비스의 전체 흐름을 경험했습니다.",
    details: ["상품 등록 / 목록 / 상세 페이지 구현", "※ 현재 원본 코드와 배포본은 소실되었습니다"],
    tags: ["Web", "Full-stack", "Clone"],
  },
  {
    kind: "activity",
    icon: "🏕️",
    title: "HUFS CODE MASTER 여름 알고리즘 캠프",
    period: { start: "2026", end: "2026" },
    organization: "한국외국어대학교",
    description:
      "여름 방학 동안 진행된 알고리즘 캠프에 참여하여 자료구조와 알고리즘 문제 해결 역량을 집중적으로 키웠습니다.",
    tags: ["Algorithm", "Problem Solving"],
  },
  {
    kind: "activity",
    icon: "🌱",
    title: "NC 설립 멤버",
    period: { start: "2023", end: "2023" },
    description: "NC의 설립 멤버로 참여해 초기 조직 구성과 활동 기반을 함께 만들었습니다.",
    tags: ["Founding Member", "Teamwork"],
  },
  {
    kind: "activity",
    icon: "🧊",
    title: "N-cube 멤버",
    period: { start: "2026", end: "2026" },
    description: "N-cube 멤버로 활동하며 함께 공부하고 프로젝트를 진행하고 있습니다.",
    tags: ["Community", "Collaboration"],
  },
];
