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

  // Progress belongs to one visit. On a shared exhibition computer the next
  // visitor must start fresh, so a save untouched for an hour (or an old save
  // without a timestamp) counts as a new visit.
  const IDLE_MS = 60 * 60 * 1000;

  function load() {
    if (!storageOk) return memory || (memory = blank());
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (!s || !s.updated || Date.now() - s.updated > IDLE_MS) return blank();
      return s;
    } catch (e) {
      return blank();
    }
  }

  function save(s) {
    s.updated = Date.now();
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

// ------------------------------------------------------------------
// Story flow shared by Xiaoyu (A) and Xiaoqing (B).
// One 10-minute break before the first-period English class. The bell
// rings exactly once: when the SECOND of the two students is handled
// (A = clue found, B = Xiaoqing finished). Lesson design happens at the
// teacher's laptop - during the break if A came first, after class if not.
// ------------------------------------------------------------------
// Where "前往家長展間" should lead (a Curation Cosmos block URL). Empty = not built yet.
const PARENTS_URL = "";

const STORY = {
  aFound: s => s.stage === "found",
  bDone: s => !!(s.studentB && s.studentB.done),
  lessonDone: s => !!(s.lesson && s.lesson.done),
  bellRung: s => !!s.bellRung,

  // Call when a student is handled; returns true if this completes both (bell due).
  complete(who) {
    const s = PK.update(x => { if (!x.firstDone) x.firstDone = who; });
    return STORY.aFound(s) && STORY.bDone(s) && !s.bellRung;
  },

  // Must be called from a click inside the page (browsers only allow sound after a gesture).
  ringBell() {
    PK.update(s => { s.bellRung = true; });
    PK.log("bell", {});
    playSchoolBell();
  },

  // What the teacher still has to do after class.
  afterBell(s = PK.load()) {
    if (!STORY.lessonDone(s)) {
      return `<p>這節課上完後，你還有兩件事要做：</p>
        <ol class="todo">
          <li>回到<strong>教室前面的辦公桌</strong>，點桌上的<strong>筆電 💻</strong>，把剛剛對小宇的發現整理成教案。</li>
          <li>聯絡<strong>小晴的媽媽</strong>。</li>
        </ol>
        <p class="hint">（這節課上完了。）關掉這個視窗，先到辦公桌那邊吧。</p>`;
    }
    return `<p>這節課上完後，你還有一件事要做：聯絡<strong>小晴的媽媽</strong>。</p>${STORY.parentsLink()}`;
  },

  parentsLink() {
    return `<p class="narr">放學後，你拿起手機，打開和小晴媽媽的 LINE 對話框……</p>
      <div class="choices">${PARENTS_URL
        ? `<button class="link" onclick="window.top.location.href='${PARENTS_URL}'">前往家長展間 →</button>`
        : `<span class="note">前往家長展間（建置中）</span>`}</div>`;
  },

  bellScreen(lead) {
    return `<p class="bell">🔔 噹——噹——噹——噹——</p>
      <p class="narr">${lead}</p>
      <button class="ghost" onclick="playSchoolBell()">🔁 再聽一次鐘聲</button>`;
  }
};

// Westminster chime (the usual Taiwanese school bell), synthesized - no audio file.
let _bellCtx = null;
function playSchoolBell() {
  try {
    _bellCtx = _bellCtx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = _bellCtx;
    if (ctx.state === "suspended") ctx.resume();
    const N = { E: 659.25, F: 739.99, G: 830.61, B: 493.88 };
    const phrases = ["EGFB", "EFGE", "GEFB", "BFGE"];
    const step = 0.62, gap = 0.62;
    let t = ctx.currentTime + 0.05;
    const master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    phrases.forEach(p => {
      [...p].forEach(n => {
        const f = N[n];
        [[1, 1, 2.4], [2.0, 0.45, 1.4], [2.76, 0.25, 0.9], [5.4, 0.12, 0.5]].forEach(([mult, amp, decay]) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = "sine";
          o.frequency.value = f * mult;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(amp, t + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
          o.connect(g); g.connect(master);
          o.start(t); o.stop(t + decay + 0.05);
        });
        t += step;
      });
      t += gap;
    });
  } catch (e) { /* no audio support: the text still says the bell rang */ }
}

// Question card shared by the dialogue page and the clue pages.
const QUESTION = {
  prompt: "跟小宇講完話，你靈機一動，覺得他剛說的一句話可以是英文教材設計的切入點。你覺得是哪一句呢？",
  seconds: 20,
  options: [
    { id: "basketball", tag: "A", text: "「我爸叫我去練籃球，每天都要練，很累。」" },
    { id: "drawing",    tag: "B", text: "「上課都在畫畫啦，反正聽不懂。」" },
    { id: "pokeball",   tag: "C", text: "「……抓到了啦，昨天睡前才抓到的。」" },
    { id: "phone",      tag: "D", text: "「看到英文我都直接跳過，反正看不懂。」" }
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
