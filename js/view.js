/**
 * view.js — 화면 표시와 사용자 요청 처리를 담당하는 객체들
 * 규칙 판단은 하지 않고, domain.js의 객체에게 요청한 결과를 화면에 옮긴다.
 */
import { ValidationError } from "./domain.js";

/* ------------------------------------------------------------------
 * ItemCardView: PortfolioItem 하나 → 카드 DOM 하나
 *  - 책임: "어떻게 보일지"만 결정. textContent를 써서 데이터가 HTML로 해석되지 않게 한다.
 * ------------------------------------------------------------------ */
export class ItemCardView {
  render(item) {
    const card = el("article", "card");
    card.dataset.kind = item.kind;

    card.append(el("div", "icon", item.icon));

    const h3 = el("h3", null, item.title);
    if (item.isOngoing) h3.append(" ", el("span", "badge blue", "진행 중"));
    card.append(h3);

    const meta = [item.kindLabel, item.period?.toString(), item.organization].filter(Boolean).join(" · ");
    card.append(el("div", "meta", meta));

    if (item.description) card.append(el("p", null, item.description));

    if (item.details.length) {
      const ul = el("ul");
      item.details.forEach((d) => ul.append(el("li", null, d)));
      card.append(ul);
    }
    if (item.tags.length) {
      const tags = el("div", "tags");
      item.tags.forEach((t) => tags.append(el("span", null, t)));
      card.append(tags);
    }
    for (const link of item.links) {
      const a = el("a", "btn small", link.label);
      a.href = link.url;
      a.target = "_blank";
      a.rel = "noopener";
      const wrap = el("div", "tags");
      wrap.append(a);
      card.append(wrap);
    }
    return card;
  }
}

/* ------------------------------------------------------------------
 * ItemListView: 결과 목록 전체 표시
 *  - 책임: 카드들을 그리기, 결과 개수 표시, 결과가 없을 때 안내 표시
 *  - 카드 하나를 어떻게 그릴지는 ItemCardView에게 맡긴다(협력).
 * ------------------------------------------------------------------ */
export class ItemListView {
  #container; #countEl; #cardView;

  constructor(container, countEl, cardView = new ItemCardView()) {
    this.#container = container;
    this.#countEl = countEl;
    this.#cardView = cardView;
  }

  render(items, total) {
    this.#container.replaceChildren();
    this.#countEl.textContent = `${items.length} / ${total}개 표시`;

    if (items.length === 0) {
      const empty = el("div", "empty");
      empty.append(el("p", null, "조건에 맞는 항목이 없습니다."));
      const btn = el("button", "btn small", "조건 초기화");
      btn.type = "button";
      btn.dataset.action = "reset";
      empty.append(btn);
      this.#container.append(empty);
      return;
    }
    items.forEach((item) => this.#container.append(this.#cardView.render(item)));
  }
}

/* ------------------------------------------------------------------
 * FilterController: 사용자 요청의 입구
 *  - 책임: 입력 이벤트를 받아 ItemQuery에 조건 변경을 요청하고,
 *          ItemRepository의 원본 + ItemQuery의 조건 → ItemListView로 표시를 요청
 *  - 잘못된 요청(ValidationError)은 메시지로 알리고, 화면 컨트롤을 기존 유효 상태로 되돌린다.
 * ------------------------------------------------------------------ */
export class FilterController {
  #repository; #query; #listView; #controls; #messageEl;

  constructor({ repository, query, listView, controls, messageEl }) {
    this.#repository = repository;
    this.#query = query;
    this.#listView = listView;
    this.#controls = controls; // { keywordInput, kindButtons[], sortSelect, resetButton, root }
    this.#messageEl = messageEl;
  }

  start() {
    const c = this.#controls;
    c.keywordInput.addEventListener("input", () => this.request(() => this.#query.setKeyword(c.keywordInput.value)));
    c.kindButtons.forEach((btn) =>
      btn.addEventListener("click", () => this.request(() => this.#query.setKind(btn.dataset.kind))));
    c.sortSelect.addEventListener("change", () => this.request(() => this.#query.setSort(c.sortSelect.value)));
    c.resetButton.addEventListener("click", () => this.request(() => this.#query.reset()));
    // 결과 없음 안내 안의 "조건 초기화" 버튼 (목록이 다시 그려져도 동작하도록 위임)
    c.root.addEventListener("click", (e) => {
      if (e.target.closest("[data-action='reset']")) this.request(() => this.#query.reset());
    });
    this.refresh();
  }

  /** 조건 변경 요청을 실행하고 화면을 갱신한다. 규칙 위반이면 상태는 그대로 두고 알린다. */
  request(change) {
    try {
      change();
      this.#showMessage("");
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      this.#showMessage(error.message);
    }
    this.refresh();
  }

  refresh() {
    const result = this.#query.apply(this.#repository.all());
    this.#listView.render(result, this.#repository.size);
    this.#syncControls();
  }

  /** 화면 컨트롤을 ItemQuery의 실제 상태와 일치시킨다(상태의 주인은 ItemQuery) */
  #syncControls() {
    const { keyword, kind, sort } = this.#query.snapshot();
    const c = this.#controls;
    if (c.keywordInput.value.trim() !== keyword) c.keywordInput.value = keyword;
    c.kindButtons.forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.kind === kind)));
    c.sortSelect.value = sort;
    c.resetButton.hidden = this.#query.isDefault;
  }

  #showMessage(text) {
    this.#messageEl.textContent = text;
    this.#messageEl.hidden = text === "";
  }
}

/** 작은 DOM 생성 도우미 */
function el(tag, className = null, text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}
