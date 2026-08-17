/* Circuit Commons — Power Lines Engine v4.0
   Validated module engine.
   Fixes:
   - Correct SVG creation (previous build used an invalid SVG tag name).
   - Deterministic level loading with safe fallback.
   - Mouse, touch and keyboard-friendly interaction.
   - Student-facing completion never exposes the solution.
*/
class PowerLinesEngine {
  constructor(host, level, hooks = {}) {
    this.host = host;
    this.level = level;
    this.hooks = hooks;
    this.rows = level.rows;
    this.cols = level.cols;
    this.grid = level.scramble.map(row => row.slice());
    this.rotations = 0;
    this.started = performance.now();
    this.done = false;
    this.failed = false;

    this.render();
    this.bind();
    this.timerId = setInterval(() => this.tick(), 250);
    this.emit();
  }

  static async load(url = "data/power-lines.json") {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Unable to load Power Lines data (${res.status})`);
    return await res.json();
  }

  static async fromUrl(host, url = "data/power-lines.json") {
    const data = await this.load(url);
    const params = new URLSearchParams(location.search);
    const requested = params.get("level") || params.get("id");
    const requestedBand = params.get("band") || "5-6";

    let level = requested
      ? data.levels.find(x => x.id === requested)
      : null;

    if (!level) {
      level = data.levels.find(
        x => x.band === requestedBand && x.level === 1
      ) || data.levels[0];
    }

    if (!level) throw new Error("Power Lines level not found.");
    return new PowerLinesEngine(host, level);
  }

  rotateMask(mask, turns = 1) {
    let m = mask;
    for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
      let n = 0;
      if (m & 1) n |= 2; // N -> E
      if (m & 2) n |= 4; // E -> S
      if (m & 4) n |= 8; // S -> W
      if (m & 8) n |= 1; // W -> N
      m = n;
    }
    return m;
  }

  component() {
    const seen = new Set();
    const queue = this.level.sources.map(s => [s.r, s.c]);

    const dirs = [
      [1, 4, 0], // N
      [2, 8, 1], // E
      [4, 1, 2], // S
      [8, 2, 3]  // W
    ];
    const dr = [-1, 0, 1, 0];
    const dc = [0, 1, 0, -1];

    while (queue.length) {
      const [r, c] = queue.shift();
      if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) continue;

      const key = `${r},${c}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const mask = this.grid[r][c];

      for (const [bit, opposite, i] of dirs) {
        if (!(mask & bit)) continue;

        const nr = r + dr[i];
        const nc = c + dc[i];

        if (
          nr >= 0 && nc >= 0 &&
          nr < this.rows && nc < this.cols &&
          (this.grid[nr][nc] & opposite)
        ) {
          queue.push([nr, nc]);
        }
      }
    }

    return seen;
  }

  status() {
    const connected = this.component();
    const reached = this.level.targets.filter(
      t => connected.has(`${t.r},${t.c}`)
    );
    const load = reached.reduce((sum, t) => sum + t.load, 0);
    const complete =
      reached.length === this.level.targets.length &&
      load <= this.level.capacityTotal;

    return { connected, reached, load, complete };
  }

  rotate(r, c, direction = 1) {
    if (this.done) return;

    this.grid[r][c] = this.rotateMask(this.grid[r][c], direction);
    this.rotations++;

    this.render();
    this.emit();

    if (this.status().complete) this.complete();
  }

  reset() {
    if (this.done) return;

    this.grid = this.level.scramble.map(row => row.slice());
    this.rotations = 0;
    this.started = performance.now();

    this.render();
    this.emit();
  }

  elapsed() {
    return Math.floor((performance.now() - this.started) / 1000);
  }

  tick() {
    if (this.done) return;

    this.renderTimer();

    if (this.elapsed() >= this.level.timeLimit) {
      this.fail("TIME");
    }
  }

  fail(reason) {
    if (this.done) return;

    this.failed = true;
    this.done = true;
    clearInterval(this.timerId);

    this.emit({
      type: "failed",
      reason
    });

    this.showOverlay(
      "TIME EXPIRED",
      "The network did not stabilize in time.",
      "Try Again"
    );
  }

  complete() {
    if (this.done) return;

    this.done = true;
    clearInterval(this.timerId);

    this.emit({
      type: "complete",
      score: this.score(),
      rotations: this.rotations,
      time: this.elapsed()
    });

    this.showOverlay(
      "NETWORK RESTORED",
      "Power is flowing through every required line.",
      "Continue"
    );
  }

  score() {
    const rotationFactor = Math.max(
      0,
      1 - (this.rotations / Math.max(this.level.parRotations, 1)) * 0.45
    );
    const timeFactor = Math.max(
      0,
      1 - this.elapsed() / this.level.timeLimit
    ) * 0.25;

    return Math.round(
      100 * (0.75 * rotationFactor + 0.25 * (0.75 + timeFactor))
    );
  }

  render() {
    this.host.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "pl-board-wrap";

    const board = document.createElement("div");
    board.className = "pl-board";
    board.style.setProperty("--cols", this.cols);
    board.style.setProperty("--rows", this.rows);

    const state = this.status();

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const cell = document.createElement("button");
        cell.className = "pl-cell";
        cell.type = "button";
        cell.dataset.r = r;
        cell.dataset.c = c;

        if (state.connected.has(`${r},${c}`)) {
          cell.classList.add("powered");
        }

        const source = this.level.sources.some(
          s => s.r === r && s.c === c
        );
        const target = this.level.targets.some(
          t => t.r === r && t.c === c
        );

        if (source) cell.classList.add("source");
        if (target) cell.classList.add("target");

        cell.setAttribute(
          "aria-label",
          `Power tile row ${r + 1}, column ${c + 1}. Tap to rotate clockwise.`
        );

        // IMPORTANT: the second argument MUST be "svg".
        const svg = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "svg"
        );
        svg.setAttribute("viewBox", "0 0 100 100");
        svg.setAttribute("aria-hidden", "true");
        svg.classList.add("wire");

        const mask = this.grid[r][c];

        const center = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "circle"
        );
        center.setAttribute("cx", "50");
        center.setAttribute("cy", "50");
        center.setAttribute("r", state.connected.has(`${r},${c}`) ? "9" : "7");
        center.setAttribute("class", "wire-core");
        svg.appendChild(center);

        if (mask & 1) svg.appendChild(this.line(svg, 50, 50, 50, 4, state.connected.has(`${r},${c}`)));
        if (mask & 2) svg.appendChild(this.line(svg, 50, 50, 96, 50, state.connected.has(`${r},${c}`)));
        if (mask & 4) svg.appendChild(this.line(svg, 50, 50, 50, 96, state.connected.has(`${r},${c}`)));
        if (mask & 8) svg.appendChild(this.line(svg, 50, 50, 4, 50, state.connected.has(`${r},${c}`)));

        cell.appendChild(svg);
        board.appendChild(cell);
      }
    }

    wrap.appendChild(board);
    this.host.appendChild(wrap);
    this.renderTimer();
  }

  line(svg, x1, y1, x2, y2, powered) {
    const line = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "line"
    );
    line.setAttribute("x1", x1);
    line.setAttribute("y1", y1);
    line.setAttribute("x2", x2);
    line.setAttribute("y2", y2);
    line.setAttribute(
      "class",
      `wire-line${powered ? " on" : ""}`
    );
    return line;
  }

  renderTimer() {
    const timer = document.querySelector("#pl-time");
    if (timer) {
      const left = Math.max(
        0,
        this.level.timeLimit - this.elapsed()
      );

      timer.textContent =
        `${String(Math.floor(left / 60)).padStart(2, "0")}:` +
        `${String(left % 60).padStart(2, "0")}`;

      timer.classList.toggle("danger", left <= 10);
    }

    const rotations = document.querySelector("#pl-rot");
    if (rotations) rotations.textContent = this.rotations;
  }

  bind() {
    this.host.addEventListener("click", event => {
      const cell = event.target.closest(".pl-cell");
      if (!cell) return;

      this.rotate(
        Number(cell.dataset.r),
        Number(cell.dataset.c),
        1
      );
    });

    this.host.addEventListener("contextmenu", event => {
      const cell = event.target.closest(".pl-cell");
      if (!cell) return;

      event.preventDefault();

      this.rotate(
        Number(cell.dataset.r),
        Number(cell.dataset.c),
        -1
      );
    });

    this.keyHandler = event => {
      if (event.key.toLowerCase() === "r") this.reset();
    };

    document.addEventListener("keydown", this.keyHandler);
  }

  emit(extra = {}) {
    this.hooks.onState?.({
      rotations: this.rotations,
      time: this.elapsed(),
      ...this.status(),
      ...extra
    });
  }

  showOverlay(title, message, buttonText) {
    const overlay = document.createElement("div");
    overlay.className = "pl-overlay";

    overlay.innerHTML = `
      <div class="pl-modal">
        <div class="eyebrow">CIRCUIT COMMONS</div>
        <h2>${title}</h2>
        <p>${message}</p>
        <div class="pl-result">
          Rotations <strong>${this.rotations}</strong>
          · Time <strong>${this.elapsed()}s</strong>
        </div>
        <button id="pl-overlay-btn">${buttonText}</button>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector("button").onclick = () => {
      overlay.remove();

      if (this.failed) {
        this.done = false;
        this.reset();
      }
    };
  }
}

window.PowerLinesEngine = PowerLinesEngine;
window.PowerEngine = PowerLinesEngine;
