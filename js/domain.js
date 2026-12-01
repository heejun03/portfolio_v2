/**
 * domain.js — 포트폴리오 콘텐츠와 규칙을 담당하는 객체들
 * 화면(DOM)에 전혀 의존하지 않으므로 Node.js에서도 그대로 테스트할 수 있다.
 */

/** 규칙을 어긴 요청을 알리는 전용 예외 */
export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

/* ------------------------------------------------------------------
 * Period: 활동 기간 (값 객체)
 *  - 책임: 기간 형식 검사, "종료 ≥ 시작" 규칙 유지, 기간 비교·표시
 *  - 한번 만들어지면 바뀌지 않는다(불변).
 * ------------------------------------------------------------------ */
export class Period {
  static #PATTERN = /^(\d{4})(?:\.(0[1-9]|1[0-2]))?$/; // "2026" 또는 "2026.03"

  #start; // { year, month|null }
  #end;   // { year, month|null } | null(= 현재 진행 중)
  #text;

  constructor(start, end = null) {
    this.#start = Period.#parse(start, "시작");
    this.#end = end === null ? null : Period.#parse(end, "종료");

    if (this.#end && Period.#endKey(this.#end) < Period.#startKey(this.#start)) {
      throw new ValidationError(`종료 시점(${end})이 시작 시점(${start})보다 빠를 수 없습니다.`);
    }
    if (this.#end === null) this.#text = `${start} ~ 현재`;
    else if (start === end) this.#text = start;
    else this.#text = `${start} ~ ${end}`;
    Object.freeze(this);
  }

  static #parse(text, label) {
    const match = Period.#PATTERN.exec(String(text ?? "").trim());
    if (!match) {
      throw new ValidationError(`${label} 시점 "${text}"의 형식이 올바르지 않습니다. (예: 2026 또는 2026.03)`);
    }
    return { year: Number(match[1]), month: match[2] ? Number(match[2]) : null };
  }
  // 연도만 있으면 시작은 1월, 종료는 12월로 본다. ("2026.03 ~ 2026" 허용)
  static #startKey(p) { return p.year * 100 + (p.month ?? 1); }
  static #endKey(p) { return p.year * 100 + (p.month ?? 12); }

  get isOngoing() { return this.#end === null; }
  get sortKey() { return Period.#startKey(this.#start); }
  toString() { return this.#text; }
}

/* ------------------------------------------------------------------
 * PortfolioItem: 프로젝트 또는 활동 한 건
 *  - 책임: 자기 정보 보관, 생성 시 규칙 검사, 검색어와 일치하는지 판단
 *  - 프로젝트와 활동은 "데이터만" 다르고 동작은 같아서 상속 대신 kind 값으로 구분
 * ------------------------------------------------------------------ */
export class PortfolioItem {
  static KIND = Object.freeze({ PROJECT: "project", ACTIVITY: "activity" });
  static KIND_LABEL = Object.freeze({ project: "프로젝트", activity: "활동" });
  static MAX_TITLE = 60;

  constructor({ kind, title, period = null, organization = "", description = "",
                details = [], tags = [], links = [], icon = "📌" }) {
    if (!Object.values(PortfolioItem.KIND).includes(kind)) {
      throw new ValidationError(`종류는 project 또는 activity만 가능합니다. (입력: ${kind})`);
    }
    const cleanTitle = String(title ?? "").trim();
    if (cleanTitle === "") throw new ValidationError("제목은 비어 있을 수 없습니다.");
    if (cleanTitle.length > PortfolioItem.MAX_TITLE) {
      throw new ValidationError(`제목은 ${PortfolioItem.MAX_TITLE}자 이하여야 합니다.`);
    }
    if (period !== null && !(period instanceof Period)) {
      throw new ValidationError("기간은 Period 객체이거나 비어 있어야(null) 합니다.");
    }
    for (const link of links) {
      if (!/^https:\/\//.test(link.url ?? "")) {
        throw new ValidationError(`링크 주소는 https:// 로 시작해야 합니다. (입력: ${link.url})`);
      }
    }

    this.kind = kind;
    this.title = cleanTitle;
    this.period = period;
    this.organization = organization.trim();
    this.description = description.trim();
    this.details = Object.freeze([...details]);
    this.tags = Object.freeze(PortfolioItem.#normalizeTags(tags));
    this.links = Object.freeze(links.map((l) => Object.freeze({ label: l.label, url: l.url })));
    this.icon = icon;
    Object.freeze(this); // 생성 후에는 바뀌지 않음 → 검증된 상태가 계속 유지된다
  }

  /** 앞뒤 공백 제거, 빈 태그 제거, 대소문자만 다른 중복 제거 */
  static #normalizeTags(tags) {
    const seen = new Set();
    const result = [];
    for (const tag of tags) {
      const t = String(tag).trim();
      if (t && !seen.has(t.toLowerCase())) { seen.add(t.toLowerCase()); result.push(t); }
    }
    return result;
  }

  /** data.js의 평범한 객체 → PortfolioItem (기간은 {start, end} 형태로 받는다) */
  static fromData(raw) {
    const { period, ...rest } = raw;
    const p = period ? new Period(period.start, period.end ?? null) : null;
    return new PortfolioItem({ ...rest, period: p });
  }

  get kindLabel() { return PortfolioItem.KIND_LABEL[this.kind]; }
  get isOngoing() { return this.period?.isOngoing ?? false; }

  /** 검색어(소문자)가 제목·소속·설명·세부내용·태그 중 하나에 들어 있으면 true */
  matchesKeyword(lowerKeyword) {
    if (lowerKeyword === "") return true;
    return [this.title, this.organization, this.description, ...this.details, ...this.tags]
      .some((text) => text.toLowerCase().includes(lowerKeyword));
  }
}

/* ------------------------------------------------------------------
 * ItemRepository: 원본 목록 관리
 *  - 책임: 항목 등록(중복 거부), 원본 보호(사본만 내보냄)
 * ------------------------------------------------------------------ */
export class ItemRepository {
  #items = [];

  add(item) {
    if (!(item instanceof PortfolioItem)) {
      throw new ValidationError("PortfolioItem만 등록할 수 있습니다.");
    }
    const key = item.title.toLowerCase();
    if (this.#items.some((it) => it.title.toLowerCase() === key)) {
      throw new ValidationError(`이미 등록된 제목입니다: ${item.title}`);
    }
    this.#items.push(item);
    return item;
  }

  /** 여러 항목을 한꺼번에 등록. 잘못된 항목은 건너뛰고 이유를 돌려준다. */
  addAll(rawList) {
    const added = [];
    const rejected = [];
    for (const raw of rawList) {
      try {
        added.push(this.add(PortfolioItem.fromData(raw)));
      } catch (error) {
        if (!(error instanceof ValidationError)) throw error;
        rejected.push({ title: raw?.title ?? "(제목 없음)", reason: error.message });
      }
    }
    return { added, rejected };
  }

  /** 원본 배열이 아닌 사본을 돌려준다 → 밖에서 순서를 바꾸거나 지워도 원본은 안전 */
  all() { return [...this.#items]; }
  get size() { return this.#items.length; }
}

/* ------------------------------------------------------------------
 * ItemQuery: 검색·필터·정렬 "조건" 관리
 *  - 책임: 조건 상태 보관, 잘못된 조건 거부(기존 상태 유지), 조건을 목록에 적용
 *  - apply()는 새 배열을 만들 뿐 원본을 바꾸지 않는다 → 조건 해제 시 원래 목록 복원
 * ------------------------------------------------------------------ */
export class ItemQuery {
  static KINDS = Object.freeze(["all", PortfolioItem.KIND.PROJECT, PortfolioItem.KIND.ACTIVITY]);

  /** 정렬 방식별 비교 함수. 기간이 없는 항목은 어느 정렬에서든 맨 뒤 */
  static SORTS = Object.freeze({
    latest: (a, b) => ItemQuery.#byDate(a, b, -1),
    oldest: (a, b) => ItemQuery.#byDate(a, b, +1),
    title: (a, b) => a.title.localeCompare(b.title, "ko"),
  });
  static DEFAULT = Object.freeze({ keyword: "", kind: "all", sort: "latest" });

  #keyword = ItemQuery.DEFAULT.keyword;
  #kind = ItemQuery.DEFAULT.kind;
  #sort = ItemQuery.DEFAULT.sort;

  static #byDate(a, b, direction) {
    if (!a.period && !b.period) return 0;
    if (!a.period) return 1;
    if (!b.period) return -1;
    return (a.period.sortKey - b.period.sortKey) * direction;
  }

  setKeyword(text) {
    this.#keyword = String(text ?? "").trim(); // 공백만 입력하면 조건 없음과 같다
  }

  setKind(kind) {
    if (!ItemQuery.KINDS.includes(kind)) {
      throw new ValidationError(`알 수 없는 종류입니다: ${kind}`); // 상태는 바뀌지 않음
    }
    this.#kind = kind;
  }

  setSort(sort) {
    if (!Object.hasOwn(ItemQuery.SORTS, sort)) {
      throw new ValidationError(`알 수 없는 정렬 방식입니다: ${sort}`); // 상태는 바뀌지 않음
    }
    this.#sort = sort;
  }

  reset() {
    ({ keyword: this.#keyword, kind: this.#kind, sort: this.#sort } = ItemQuery.DEFAULT);
  }

  get isDefault() {
    const d = ItemQuery.DEFAULT;
    return this.#keyword === d.keyword && this.#kind === d.kind && this.#sort === d.sort;
  }

  snapshot() { return { keyword: this.#keyword, kind: this.#kind, sort: this.#sort }; }

  /** 조건을 적용한 "새 배열"을 돌려준다. 입력 배열은 건드리지 않는다. */
  apply(items) {
    const keyword = this.#keyword.toLowerCase();
    return items
      .filter((it) => this.#kind === "all" || it.kind === this.#kind)
      .filter((it) => it.matchesKeyword(keyword))
      .sort(ItemQuery.SORTS[this.#sort]); // filter가 이미 새 배열을 만들었으므로 원본 순서는 안전
  }
}
