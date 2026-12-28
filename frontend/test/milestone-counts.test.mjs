import assert from "node:assert/strict";
import test from "node:test";
import { find, loadModule, mount, text } from "./post-page.mjs";

const overviewUrl = new URL("../app/admin-dashboard/about-page/page.tsx", import.meta.url);
const historyUrl = new URL("./history/page.tsx", overviewUrl);
const readerUrl = new URL("./milestones.ts", overviewUrl);
const settle = () => new Promise(setImmediate);
const layout = { default: "AdminSidebarLayout" };
const loader = { default: "AdminTypewriterLoader" };

function fixture(t, activeCount) {
  const legacySection = {
    id: "history", section_key: "history", title: "History of PAGE", status: "published",
    updated_at: "2026-12-20T00:00:00Z",
    content: JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ title: `Legacy entry ${i + 1}` }))),
  };
  const records = Array.from({ length: activeCount + 2 }, (_, i) => ({
    id: `record-${i + 1}`, title: `Milestone ${i + 1}`, yearStart: 2000 + i,
    programType: i % 2 ? "Conference" : "Initiative", description: "Milestone details",
    status: i < activeCount ? "active" : "archived",
  }));
  const state = { records, reads: [], fail: false, missingTotal: false };
  const api = {
    async get(path) {
      if (path === "/about-page/sections") return { success: true, data: [legacySection] };
      if (path === "/national-officers" || path.startsWith("/about-page/documents/")) {
        return { success: true, data: [] };
      }
      assert.ok(path === "/historical-records" || path === "/historical-records?page=1&limit=1", path);
      state.reads.push(path);
      if (state.fail) throw new Error("Historical records unavailable");
      const active = records.filter(record => record.status !== "archived")
        .sort((a, b) => b.yearStart - a.yearStart);
      const data = path.includes("?") ? active.slice(0, 1) : active;
      return { success: true, data, meta: state.missingTotal ? {} : { totalItems: active.length } };
    },
  };
  const reader = loadModule(readerUrl, { "../../lib/api-client": { api } });

  const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: { getItem: () => JSON.stringify({ role: "admin" }) },
  });
  globalThis.document = { getElementById: () => null };
  t.after(() => {
    if (storageDescriptor) Object.defineProperty(globalThis, "localStorage", storageDescriptor);
    else delete globalThis.localStorage;
    delete globalThis.document;
  });

  const mountOverview = () => mount(overviewUrl, {
    "next/navigation": { useRouter: () => ({}) },
    "framer-motion": { motion: { article: "article", section: "section" } },
    "../components/AdminSidebarLayout": layout,
    "../../lib/admin-loader/AdminTypewriterLoader": loader,
    "../components/StatCard": { default: "StatCard" },
    "../../lib/api-client": { api },
    "./milestones": reader,
    "goey-toast": { gooeyToast: { error: message => assert.fail(message) } },
  });
  const mountHistory = () => mount(historyUrl, {
    "next/link": { default: "Link" },
    "../../components/AdminSidebarLayout": layout,
    "../../../lib/admin-loader/AdminTypewriterLoader": loader,
    "../milestones": reader,
    "./MilestoneDialog": { MilestoneDialog: "MilestoneDialog", PROGRAM_TYPES: ["Conference", "Initiative"] },
  });
  return { records, reads: state.reads, state, mountOverview, mountHistory };
}

const overviewCount = tree => text(find(tree, ({ props }) => props.role === "status"));
const timelineCount = tree => text(find(tree, ({ props }) => props["aria-live"] === "polite"));
const visibleMilestones = tree => find(tree, ({ type }) => type === "li").length;
function control(tree, label) {
  const [match] = find(tree, ({ type, props }) =>
    props["aria-label"] === label || (type === "button" && text(props.children).trim() === label));
  assert.ok(match, `Missing control: ${label}`);
  return match.props;
}

async function overviewMounted(mountOverview) {
  const render = mountOverview();
  render();
  await settle();
  assert.equal(overviewCount(render()), "Loading…");
  await settle();
  return render;
}

test("the History card and timeline agree across pages, filters, and milestone lifecycle changes", async t => {
  const { records, reads, mountOverview, mountHistory } = fixture(t, 22);
  const overview = await overviewMounted(mountOverview);
  assert.match(text(overview()), /Active milestones/);
  assert.equal(overviewCount(overview()), "22");

  const history = mountHistory();
  assert.equal(timelineCount(history()), "");
  await settle();
  assert.deepEqual(reads, ["/historical-records?page=1&limit=1", "/historical-records"]);
  assert.equal(timelineCount(history()), "22");
  assert.equal(visibleMilestones(history()), 10);
  control(history(), "Next page").onClick();
  control(history(), "Next page").onClick();
  assert.equal(visibleMilestones(history()), 2);
  assert.equal(timelineCount(history()), "22");

  control(history(), "Search by title or year").onChange({ target: { value: "Milestone 22" } });
  assert.match(text(history()), /1 matching milestone/);
  control(history(), "Filter by program type").onChange({ target: { value: "Initiative" } });
  assert.match(text(history()), /0 matching milestones/);
  assert.equal(timelineCount(history()), "22");

  const record = { ...records[0], id: "new", title: "New milestone", yearStart: 2026 };
  control(history(), "Add milestone").onClick();
  records.push(record);
  find(history(), ({ type }) => type === "MilestoneDialog")[0].props.onSaved(record);
  assert.equal(timelineCount(history()), "");
  await settle();
  assert.equal(timelineCount(history()), "23");
  assert.equal(overviewCount((await overviewMounted(mountOverview))()), "23");

  control(history(), "Archive New milestone").onClick();
  record.status = "archived";
  find(history(), ({ type }) => type === "MilestoneDialog")[0].props.onSaved(record);
  history();
  await settle();
  assert.equal(timelineCount(history()), "22");
  assert.equal(overviewCount((await overviewMounted(mountOverview))()), "22");

  // System Archives restores the persisted milestone before returning to either view.
  record.status = "active";
  const reloadedHistory = mountHistory();
  reloadedHistory();
  await settle();
  assert.equal(timelineCount(reloadedHistory()), "23");
  assert.match(text(reloadedHistory()), /New milestone/);
  assert.equal(overviewCount((await overviewMounted(mountOverview))()), "23");
});

test("failed reads show availability errors and a retry can confirm a genuine zero", async t => {
  const { state, mountOverview, mountHistory } = fixture(t, 0);
  state.fail = true;
  const overview = await overviewMounted(mountOverview);
  const history = mountHistory();
  history();
  await settle();
  assert.equal(overviewCount(overview()), "Unavailable");
  assert.equal(timelineCount(history()), "");
  assert.match(text(history()), /Milestones unavailable/);

  state.fail = false;
  state.missingTotal = true;
  control(overview(), "Retry milestone count").onClick();
  control(history(), "Try again").onClick();
  assert.equal(overviewCount(overview()), "Loading…");
  assert.equal(timelineCount(history()), "");
  await settle();
  assert.equal(overviewCount(overview()), "Unavailable");
  assert.match(text(history()), /Milestones unavailable/);

  state.missingTotal = false;
  control(overview(), "Retry milestone count").onClick();
  control(history(), "Try again").onClick();
  overview();
  history();
  await settle();
  assert.equal(overviewCount(overview()), "0");
  assert.equal(timelineCount(history()), "0");
  assert.match(text(history()), /No milestones yet/);
});
