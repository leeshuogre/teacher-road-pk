// Shared progress for the PK room.
// Every page lives on the same origin (GitHub Pages) and is opened inside
// the same Curation Cosmos exhibition page, so they can share localStorage.
// If the browser blocks storage in iframes, we fall back to memory and the
// pages degrade to a self-contained mode.

const PK = (() => {
  const KEY = "teacherRoad.pk.studentA.v1";
  let memory = null;
  let storageOk = true;

  try {
    const t = "__pk_test__";
    localStorage.setItem(t, "1");
    localStorage.removeItem(t);
  } catch (e) {
    storageOk = false;
  }

  const blank = () => ({
    stage: "new",        // new -> talked -> chose -> found
    choice: null,        // option id the visitor picked last
    firstChoice: null,   // option id picked the first time
    wrongClicks: 0,      // wrong objects clicked
    timeouts: 0,         // question timer ran out
    log: []              // simple event log for later scoring
  });

  function load() {
    if (!storageOk) return memory || (memory = blank());
    try {
      return JSON.parse(localStorage.getItem(KEY)) || blank();
    } catch (e) {
      return blank();
    }
  }

  function save(s) {
    if (!storageOk) { memory = s; return; }
    localStorage.setItem(KEY, JSON.stringify(s));
  }

  function update(fn) {
    const s = load();
    fn(s);
    save(s);
    return s;
  }

  function log(event, data) {
    return update(s => s.log.push({ t: Date.now(), event, ...data }));
  }

  function reset() {
    if (storageOk) localStorage.removeItem(KEY);
    memory = null;
  }

  return { load, save, update, log, reset, storageOk: () => storageOk };
})();

// Question card shared by the dialogue page and the clue pages.
const QUESTION = {
  prompt: "剛剛小宇說的話裡，哪一句最有機會變成英文教案的切入點？",
  seconds: 20,
  options: [
    { id: "basketball", tag: "A", text: "「我爸叫我去練籃球，每天都要練，很累。」" },
    { id: "drawing",    tag: "B", text: "「上課都在畫畫啦，反正聽不懂。」" },
    { id: "pokeball",   tag: "C", text: "「……不過昨天終於抓到那隻了。」" },
    { id: "phone",      tag: "D", text: "「手機上有英文我都直接跳過。」" }
  ],
  correct: "pokeball"
};

function optionText(id) {
  const o = QUESTION.options.find(x => x.id === id);
  return o ? o.text : "";
}

// Renders the timed question into `root`. Calls onChoose(id) or onTimeout().
function renderQuestion(root, { intro = "", onChoose, onTimeout }) {
  root.innerHTML = `
    <div class="passage qcard">
      ${intro}
      <h2>${QUESTION.prompt}</h2>
      <div class="timer"><div></div></div>
      <p class="timer-label"><span class="sec">${QUESTION.seconds}</span> 秒</p>
      <div class="opts"></div>
    </div>`;

  const bar = root.querySelector(".timer");
  const fill = bar.firstElementChild;
  const sec = root.querySelector(".sec");
  const opts = root.querySelector(".opts");
  const start = performance.now();
  let done = false;

  QUESTION.options.forEach(o => {
    const b = document.createElement("button");
    b.className = "option";
    b.innerHTML = `<span class="tag">${o.tag}</span>${o.text}`;
    b.onclick = () => finish(() => onChoose(o.id));
    opts.appendChild(b);
  });

  const tick = setInterval(() => {
    const left = Math.max(0, QUESTION.seconds - (performance.now() - start) / 1000);
    fill.style.width = (left / QUESTION.seconds * 100) + "%";
    sec.textContent = Math.ceil(left);
    bar.classList.toggle("low", left <= 5);
    if (left <= 0) finish(onTimeout);
  }, 100);

  function finish(cb) {
    if (done) return;
    done = true;
    clearInterval(tick);
    cb();
  }
}
