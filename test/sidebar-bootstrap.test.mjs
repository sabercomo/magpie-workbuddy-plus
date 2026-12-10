import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
import vm from "node:vm";
import { test } from "node:test";

const source = () => readFileSync(new URL("../page/bootstrap.js", import.meta.url), "utf8");
const scripts = ["board.js", "usage.js", "requests.js", "app.js"];
const styles = ["board.css", "style.css", "usage.css"];
const entry = "wails://localhost/page/index.html?_o=fixture&wb-build=";
async function boot(href, { failData = false, clock = 12345, cache = new Map(), server = "A" } = {}) {
  const seen = [], elements = [], errors = [], actual = [];
  const context = vm.createContext({ URL, Date: { now: () => clock }, location: { href },
    console: { error: (...args) => errors.push(args) },
    document: { createElement: tag => ({ tag }), head: { append(node) {
      elements.push(node);
      const url = new URL(node.href || node.src, href);
      seen.push(url.href);
      if (url.pathname.endsWith("data.js")) return;
      if (!cache.has(url.href)) cache.set(url.href, server);
      actual.push(cache.get(url.href));
    } } }
  });
  const completed = vm.runInContext(source(), context);
  assert.equal(elements.length, 4, "only CSS and the snapshot are loaded initially");
  assert.ok(elements[3].src.startsWith("data.js?t="));
  (failData ? elements[3].onerror : elements[3].onload)();
  for (const [i, name] of scripts.entries()) {
    await setImmediate();
    assert.equal(elements.length, i + 5, "load the next script only after the previous load completes");
    assert.equal(new URL(elements.at(-1).src, href).pathname, "/page/" + name);
    elements.at(-1).onload();
  }
  await completed;
  assert.deepEqual(errors, []);
  return { seen, actual };
}

test("entry query does not inherit into relative asset URLs; bootstrap separates A/B/C cache keys", async () => {
  assert.equal(new URL("app.js", entry + "A").href, new URL("app.js", entry + "B").href);
  const cache = new Map();
  for (const build of ["A", "B", "C"]) {
    const result = await boot(entry + build, { cache, server: build });
    assert.deepEqual(result.actual, Array(7).fill(build));
    for (const name of [...styles, ...scripts]) assert.ok(result.seen.includes(`wails://localhost/page/${name}?wb-build=${build}`));
  }
  assert.equal(cache.size, 21);
});

test("unmarked cold start and missing snapshot still load all assets in order", async () => {
  const result = await boot("http://localhost/page/index.html#wb-tab=tasks", { failData: true });
  for (const name of [...styles, ...scripts]) assert.ok(result.seen.includes(`http://localhost/page/${name}?wb-build=startup-12345`));
  assert.equal(result.seen.length, 8);
});
