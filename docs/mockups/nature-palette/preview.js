(() => {
  // Color references transcribed from the supplied image. Only the button
  // inks and graph strokes are derived for contrast; the swatches are exact.
  const palettes = [
    { name: "矿物蓝", ref: "Nature Communications", colors: ["#D88C9A", "#6BA7B7", "#B9A7D6", "#A7C4A3", "#F2E1B6", "#4C6C9A"],
      accent: "#4C6C9A", dark: 1, base: 2, soft: 1, series: [1, 2, 3], note: "矿蓝做主色，蓝绿和淡紫分开两条进度。" },
    { name: "雾海青", ref: "Nature Climate Change", colors: ["#D5E8F1", "#ABD7DF", "#CAEBE7", "#A9D9BB", "#90B4CF", "#337BAC"],
      accent: "#286388", dark: 1, base: 0, soft: 2, series: [4, 3, 1], note: "浅雾蓝做背景，青绿留给进度。推荐这一组。" },
    { name: "暖珊瑚", ref: "Nature Methods / Cell Systems", colors: ["#C7B8E6", "#D7D0E3", "#E7DFD8", "#F3D6D0", "#F8B89E", "#F38A7E", "#D5697F"],
      accent: "#984458", dark: 4, base: 2, soft: 3, series: [0, 5, 6], note: "暖灰做底，莓红做主色，告警仍用原来的红。" },
    { name: "蓝粉对照", ref: "Nature Immunology", colors: ["#BBD1E7", "#6D8BC3", "#FDF2F2", "#E9B6BE", "#F3E19C"],
      accent: "#3F5E91", dark: 0, base: 2, soft: 0, series: [3, 4, 1], note: "灰蓝主导，柔粉和淡金只在图表里出现。" },
    { name: "淡丁香", ref: "Nature Cell Biology", colors: ["#D6EAF8", "#A7B8F3", "#E9DDF7", "#CDA4E6", "#CFE7C1"],
      accent: "#65518B", dark: 3, base: 2, soft: 0, series: [1, 4, 3], note: "浅丁香底，蓝紫和浅绿区分图表系列。" }
  ];

  const root = document.documentElement, query = new URLSearchParams(location.search);
  const group = document.getElementById("palette-picker");
  const scheme = [...document.querySelectorAll('input[name="scheme"]')];
  const labelOf = (tag, text) => { const node = document.createElement(tag); node.textContent = text; return node; };

  function apply(number) {
    const p = palettes[number - 1], color = i => p.colors[i];
    const tokens = {
      primary: p.accent, "primary-dark": color(p.dark), "paper-seed": color(p.base), "soft-seed": color(p.soft),
      "series-b": color(p.series[0]), "series-c": color(p.series[1]), "line-seed": color(p.series[2])
    };
    root.dataset.palette = String(number);
    for (const [key, value] of Object.entries(tokens)) root.style.setProperty("--pv-" + key, value);
    document.getElementById("palette-reference").textContent = `图 ${number} · ${p.ref}`;
    document.getElementById("palette-usage").textContent = p.note;
  }

  palettes.forEach((p, index) => {
    const label = document.createElement("label"), input = document.createElement("input");
    input.type = "radio";
    input.name = "palette";
    input.value = String(index + 1);
    const tile = document.createElement("span"), title = document.createElement("span"), swatches = document.createElement("span");
    tile.className = "palette-choice";
    title.append(labelOf("small", `0${index + 1}`), labelOf("b", p.name));
    swatches.className = "palette-swatches";
    swatches.setAttribute("aria-hidden", "true");
    for (const hex of p.colors) {
      const mark = document.createElement("i");
      mark.style.setProperty("--pv-swatch", hex);
      mark.title = hex;
      swatches.append(mark);
    }
    tile.append(title, swatches);
    label.append(input, tile);
    group.append(label);
    input.addEventListener("change", () => apply(index + 1));
  });
  const chosen = Number(query.get("palette"));
  const initial = Number.isInteger(chosen) && chosen >= 1 && chosen <= palettes.length ? chosen : 2;
  group.querySelector(`input[value="${initial}"]`).checked = true;
  apply(initial);

  const initialScheme = query.get("scheme") === "dark" ? "dark" : "light";
  for (const input of scheme) {
    input.checked = input.value === initialScheme;
    input.addEventListener("change", () => { root.dataset.scheme = input.value; });
  }
  root.dataset.scheme = initialScheme;

  const data = globalThis.WBPLUS;
  const view = query.get("view"), board = document.getElementById("board");
  const originalLegends = new WeakMap();
  function updateLegend() {
    const legend = board.querySelector(".wb-view-list > .wb-legend");
    if (!legend) return;
    if (!originalLegends.has(legend)) originalLegends.set(legend, legend.textContent);
    const note = root.dataset.meter === "soft"
      ? "圆环由外到内：今日活跃、猫猫旅行、成长任务。积分条：灰玫瑰＝2 天内到期；深蓝灰＝其余 10 天内到期；蓝灰＝10 天后到期；浅蓝灰＝长期有效。"
      : originalLegends.get(legend);
    if (legend.textContent !== note) legend.textContent = note;
  }
  function showMeter(mode) { root.dataset.meter = mode; updateLegend(); }
  const initialMeter = query.get("meter") === "classic" ? "classic" : "soft";
  for (const input of document.querySelectorAll('input[name="meter"]')) {
    input.checked = input.value === initialMeter;
    input.addEventListener("change", () => showMeter(input.value));
  }
  WBBoard.goTab("board");
  WBBoard.setMode(["list", "rings", "widgets"].includes(view) ? view : "list");
  WBBoard.render(board, data, Date.parse(data.generated));
  showMeter(initialMeter);
  new MutationObserver(updateLegend).observe(board, { subtree: true, childList: true });
  document.getElementById("preview-time").textContent = `余额更新于 ${WBBoard.when(data.at)}`;
  document.getElementById("sched-pill").addEventListener("click", () => WBBoard.goTab("schedule"));
})();
