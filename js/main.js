/**
 * main.js — 객체들을 만들고 서로 연결하는 곳 (조립만 하고 판단은 하지 않는다)
 */
import { ItemRepository, ItemQuery } from "./domain.js";
import { ItemListView, FilterController } from "./view.js";
import { ITEMS } from "./data.js";

const repository = new ItemRepository();
const { rejected } = repository.addAll(ITEMS);
// 규칙에 맞지 않는 데이터는 페이지에 표시하지 않고 콘솔에 이유를 남긴다
rejected.forEach((r) => console.warn(`[등록 거부] ${r.title}: ${r.reason}`));

const query = new ItemQuery();
const listView = new ItemListView(
  document.getElementById("itemList"),
  document.getElementById("itemCount"),
);

const controller = new FilterController({
  repository,
  query,
  listView,
  messageEl: document.getElementById("filterMessage"),
  controls: {
    root: document.getElementById("works"),
    keywordInput: document.getElementById("keyword"),
    kindButtons: [...document.querySelectorAll(".kind-tabs [data-kind]")],
    sortSelect: document.getElementById("sort"),
    resetButton: document.getElementById("resetFilter"),
  },
});
controller.start();

// 브라우저 개발자 도구에서 직접 동작을 확인할 수 있도록 노출 (README의 확인 절차 참고)
window.portfolio = { repository, query, controller };
