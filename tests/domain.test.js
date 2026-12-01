/**
 * domain.test.js — 도메인 객체 단위 테스트 (Node.js 내장 테스트 도구 사용)
 * 실행: node --test tests/domain.test.js   (또는 npm test)
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { Period, PortfolioItem, ItemRepository, ItemQuery, ValidationError } from "../js/domain.js";
import { ITEMS } from "../js/data.js";

/** 테스트용 저장소: 실제 data.js 데이터를 그대로 사용 */
function loadRealData() {
  const repo = new ItemRepository();
  const result = repo.addAll(ITEMS);
  return { repo, result };
}
const titles = (items) => items.map((it) => it.title);

describe("1. 정상 동작", () => {
  test("N1. 실제 data.js의 5개 항목이 모두 규칙을 통과해 등록된다", () => {
    const { repo, result } = loadRealData();
    assert.equal(result.rejected.length, 0);
    assert.equal(repo.size, 5);
  });

  test("N2. 검색어 'algorithm'(소문자)으로 알고리즘 캠프만 찾는다 (대소문자 무시, 태그 검색)", () => {
    const { repo } = loadRealData();
    const q = new ItemQuery();
    q.setKeyword("algorithm");
    assert.deepEqual(titles(q.apply(repo.all())), ["HUFS CODE MASTER 여름 알고리즘 캠프"]);
  });

  test("N3. 종류 '프로젝트'를 고르면 프로젝트 2개만 남는다", () => {
    const { repo } = loadRealData();
    const q = new ItemQuery();
    q.setKind("project");
    const result = q.apply(repo.all());
    assert.equal(result.length, 2);
    assert.ok(result.every((it) => it.kind === "project"));
  });

  test("N4. 종류 + 검색어를 함께 쓰면 두 조건을 모두 만족하는 것만 남는다", () => {
    const { repo } = loadRealData();
    const q = new ItemQuery();
    q.setKind("activity");
    q.setKeyword("멤버");
    assert.deepEqual(titles(q.apply(repo.all())).sort(), ["N-cube 멤버", "NC 설립 멤버"].sort());
  });

  test("N5. 오래된순 정렬: 2023(NC)이 맨 앞에 온다", () => {
    const { repo } = loadRealData();
    const q = new ItemQuery();
    q.setSort("oldest");
    assert.equal(q.apply(repo.all())[0].title, "NC 설립 멤버");
  });

  test("N6. 기간 표시 형식: 진행 중 / 단일 연도 / 범위", () => {
    assert.equal(new Period("2023.03").toString(), "2023.03 ~ 현재");
    assert.equal(new Period("2026", "2026").toString(), "2026");
    assert.equal(new Period("2019.03", "2021.12").toString(), "2019.03 ~ 2021.12");
  });
});

describe("2. 경계·예외 상황", () => {
  test("E1. 제목이 공백뿐이면 항목 생성을 거부한다", () => {
    assert.throws(() => new PortfolioItem({ kind: "project", title: "   " }), ValidationError);
  });

  test("E2. 종료 시점이 시작 시점보다 빠르면 거부한다", () => {
    assert.throws(() => new Period("2026.05", "2026.03"), /빠를 수 없습니다/);
  });

  test("E3. 연도만 쓴 종료(2026)는 그해 12월로 보아 2026.03 시작과 함께 허용한다", () => {
    assert.doesNotThrow(() => new Period("2026.03", "2026"));
  });

  test("E4. 기간 형식이 틀리면(2026-03, 2026.13) 거부한다", () => {
    assert.throws(() => new Period("2026-03"), ValidationError);
    assert.throws(() => new Period("2026.13"), ValidationError);
  });

  test("E5. 종류가 project/activity가 아니면 거부한다", () => {
    assert.throws(() => new PortfolioItem({ kind: "award", title: "수상" }), ValidationError);
  });

  test("E6. https가 아닌 링크는 거부한다", () => {
    assert.throws(
      () => new PortfolioItem({ kind: "project", title: "X", links: [{ label: "a", url: "javascript:alert(1)" }] }),
      ValidationError,
    );
  });

  test("E7. 검색 결과가 없으면 빈 배열을 돌려준다(오류가 아님)", () => {
    const { repo } = loadRealData();
    const q = new ItemQuery();
    q.setKeyword("존재하지않는검색어");
    assert.deepEqual(q.apply(repo.all()), []);
  });

  test("E8. 공백만 입력한 검색어는 '조건 없음'으로 처리된다", () => {
    const { repo } = loadRealData();
    const q = new ItemQuery();
    q.setKeyword("    ");
    assert.equal(q.apply(repo.all()).length, 5);
    assert.ok(q.isDefault);
  });

  test("E9. 기간이 없는 항목(중고거래)은 최신순·오래된순 모두 맨 뒤에 온다", () => {
    const { repo } = loadRealData();
    const q = new ItemQuery();
    for (const sort of ["latest", "oldest"]) {
      q.setSort(sort);
      assert.equal(q.apply(repo.all()).at(-1).title, "중고거래 웹사이트", sort);
    }
  });

  test("E10. 빈 저장소에 조건을 적용해도 오류 없이 빈 배열", () => {
    assert.deepEqual(new ItemQuery().apply(new ItemRepository().all()), []);
  });
});

describe("3. 상태 유지", () => {
  test("S1. 같은 제목(대소문자 무시)을 다시 등록하면 거부되고 기존 목록은 그대로다", () => {
    const { repo } = loadRealData();
    const before = titles(repo.all());
    assert.throws(() => repo.add(new PortfolioItem({ kind: "activity", title: "n-cube 멤버" })), /이미 등록된/);
    assert.equal(repo.size, 5);
    assert.deepEqual(titles(repo.all()), before);
  });

  test("S2. 잘못된 정렬 요청(price)은 거부되고 이전 정렬(oldest)이 유지된다", () => {
    const q = new ItemQuery();
    q.setSort("oldest");
    assert.throws(() => q.setSort("price"), ValidationError);
    assert.equal(q.snapshot().sort, "oldest");
  });

  test("S3. 잘못된 종류 요청은 거부되고 이전 종류가 유지된다", () => {
    const q = new ItemQuery();
    q.setKind("project");
    assert.throws(() => q.setKind("award"), ValidationError);
    assert.equal(q.snapshot().kind, "project");
  });

  test("S4. 필터·정렬을 적용해도 원본 순서는 바뀌지 않고, 초기화하면 원래 목록이 돌아온다", () => {
    const { repo } = loadRealData();
    const original = titles(repo.all());
    const q = new ItemQuery();
    const defaultResult = titles(q.apply(repo.all()));

    q.setKind("activity");
    q.setSort("title");
    q.setKeyword("멤버");
    q.apply(repo.all());
    assert.deepEqual(titles(repo.all()), original); // 원본 순서 그대로

    q.reset();
    assert.ok(q.isDefault);
    assert.deepEqual(titles(q.apply(repo.all())), defaultResult); // 처음 결과로 복원
  });

  test("S5. all()은 사본이라 밖에서 비워도 저장소는 영향 없다", () => {
    const { repo } = loadRealData();
    const copy = repo.all();
    copy.length = 0;
    assert.equal(repo.size, 5);
  });

  test("S6. 등록된 항목은 불변이라 제목·태그를 바꿀 수 없다", () => {
    const item = new PortfolioItem({ kind: "project", title: "원래 제목", tags: ["A"] });
    assert.throws(() => { item.title = ""; }, TypeError);
    assert.throws(() => { item.tags.push("B"); }, TypeError);
    assert.equal(item.title, "원래 제목");
  });

  test("S7. 여러 항목 중 일부가 잘못되면 그것만 거부되고 나머지는 정상 등록된다", () => {
    const repo = new ItemRepository();
    const { added, rejected } = repo.addAll([
      { kind: "project", title: "정상 A" },
      { kind: "project", title: "" },
      { kind: "activity", title: "기간 오류", period: { start: "2026.05", end: "2026.01" } },
      { kind: "activity", title: "정상 B" },
    ]);
    assert.equal(added.length, 2);
    assert.deepEqual(rejected.map((r) => r.title), ["", "기간 오류"]);
    assert.deepEqual(titles(repo.all()), ["정상 A", "정상 B"]);
  });

  test("S8. 태그는 공백·중복(대소문자 무시)이 정리되어 저장된다", () => {
    const item = new PortfolioItem({ kind: "project", title: "T", tags: [" QA ", "qa", "", "Web"] });
    assert.deepEqual([...item.tags], ["QA", "Web"]);
  });
});

describe("4. 확장·변경", () => {
  test("X1. data.js 형식의 새 항목을 추가하면 기존 검색·정렬과 함께 동작한다", () => {
    const { repo } = loadRealData();
    repo.addAll([{
      kind: "project",
      title: "포트폴리오 객체지향 개선",
      period: { start: "2026.11", end: "2026.12" },
      tags: ["JavaScript", "OOP"],
    }]);
    assert.equal(repo.size, 6);

    const q = new ItemQuery();
    q.setKeyword("oop");
    assert.deepEqual(titles(q.apply(repo.all())), ["포트폴리오 객체지향 개선"]);

    q.reset();
    q.setKind("project");
    q.setSort("latest");
    assert.equal(q.apply(repo.all())[0].title, "포트폴리오 객체지향 개선"); // 가장 최근이므로 맨 앞
  });
});
