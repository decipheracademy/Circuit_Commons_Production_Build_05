/* Circuit Commons — Automaton Yard Engine v1.0
   Grid-based robot programming mission.
   - Levels loaded from data/automaton.json (solver-verified par per level).
   - FORWARD / LEFT / RIGHT always available.
   - REPEAT loops available from grade 5-6 up (level.allowLoops).
   - IF WALL AHEAD / ELSE conditionals available from grade 9-10 up (level.allowConditionals).
   - Program is a small block tree, executed with a step animation.
   - Collision (wall/boundary) fails the attempt; reaching the goal completes it.
*/
class AutomatonEngine {
  constructor(host, level, hooks = {}) {
    this.host = host;
    this.level = level;
    this.hooks = hooks;
    this.w = level.w;
    this.h = level.h;
    this.grid = level.map;
    this.gx = level.goal.x;
    this.gy = level.goal.y;

    this.DX = [0, 1, 0, -1]; // N,E,S,W
    this.DY = [-1, 0, 1, 0];

    this.program = [];
    this.buildStack = [{ body: this.program, closeType: null, node: null }];

    this.resetRunState();
    this.done = false;
    this.started = performance.now();
    this.timerId = setInterval(() => this.tick(), 250);

    this.render();
  }

  resetRunState() {
    this.x = this.level.start.x;
    this.y = this.level.start.y;
    this.dir = this.level.start.dir;
    this.moves = 0;
    this.running = false;
    this.failed = false;
  }

  currentBody() {
    return this.buildStack[this.buildStack.length - 1].body;
  }

  addCommand(type) {
    if (this.running || this.done) return;

    if (type === "FORWARD" || type === "LEFT" || type === "RIGHT") {
      this.currentBody().push({ type });
    } else if (type === "REPEAT") {
      const raw = window.prompt("Repeat the next block how many times? (2-9)", "3");
      const n = Math.max(2, Math.min(9, parseInt(raw, 10) || 3));
      const node = { type: "REPEAT", count: n, body: [] };
      this.currentBody().push(node);
      this.buildStack.push({ body: node.body, closeType: "REPEAT", node });
    } else if (type === "IF_WALL") {
      const node = { type: "IF_WALL", thenBody: [], elseBody: [], branch: "then" };
      this.currentBody().push(node);
      this.buildStack.push({ body: node.thenBody, closeType: "IF_WALL", node });
    } else if (type === "ELSE") {
      const top = this.buildStack[this.buildStack.length - 1];
      if (top && top.node && top.closeType === "IF_WALL" && top.node.branch === "then") {
        top.node.branch = "else";
        top.body = top.node.elseBody;
      }
    } else if (type === "END") {
      if (this.buildStack.length > 1) this.buildStack.pop();
    } else if (type === "CLEAR") {
      this.program = [];
      this.buildStack = [{ body: this.program, closeType: null, node: null }];
    } else if (type === "RUN") {
      this.run();
      return;
    }

    this.render();
  }

  isWallAhead(x = this.x, y = this.y, dir = this.dir) {
    const nx = x + this.DX[dir];
    const ny = y + this.DY[dir];
    if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h) return true;
    return this.grid[ny][nx] === "#";
  }

  async run() {
    if (this.running || this.done || this.program.length === 0) return;

    this.resetRunState();
    this.running = true;
    this.render();

    await this.execBlock(this.program);

    if (this.failed) {
      this.running = false;
      this.render();
      this.hooks.guide?.("Collision detected. Adjust the sequence and try again.");
      this.hooks.onState?.({ type: "failed", reason: "collision", moves: this.moves });
      return;
    }

    if (this.x === this.gx && this.y === this.gy) {
      this.complete();
    } else {
      this.running = false;
      this.render();
      this.hooks.guide?.("The sequence ran, but the unit has not reached the station.");
      this.hooks.onState?.({ type: "incomplete", moves: this.moves });
    }
  }

  async execBlock(nodes) {
    for (const node of nodes) {
      if (this.failed || this.done) return;

      if (node.type === "FORWARD") {
        this.doForward();
      } else if (node.type === "LEFT") {
        this.dir = (this.dir + 3) % 4;
        this.moves++;
      } else if (node.type === "RIGHT") {
        this.dir = (this.dir + 1) % 4;
        this.moves++;
      } else if (node.type === "REPEAT") {
        for (let i = 0; i < node.count && !this.failed; i++) {
          await this.execBlock(node.body);
        }
      } else if (node.type === "IF_WALL") {
        const wallAhead = this.isWallAhead();
        await this.execBlock(wallAhead ? node.thenBody : node.elseBody);
      }

      this.render();
      this.hooks.onState?.({ type: "running", moves: this.moves });
      if (this.failed) return;
      await new Promise(r => setTimeout(r, 220));
    }
  }

  doForward() {
    const nx = this.x + this.DX[this.dir];
    const ny = this.y + this.DY[this.dir];
    this.moves++;
    if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h || this.grid[ny][nx] === "#") {
      this.failed = true;
      return;
    }
    this.x = nx;
    this.y = ny;
  }

  tick() {
    if (this.done) return;
    const left = this.level.timeLimit - Math.floor((performance.now() - this.started) / 1000);
    if (left <= 0) {
      this.done = true;
      clearInterval(this.timerId);
      this.showOverlay("TIME EXPIRED", "The unit did not reach the station in time.", "Try Again", true);
      this.hooks.onState?.({ type: "failed", reason: "TIME", moves: this.moves });
    }
  }

  complete() {
    this.done = true;
    this.running = false;
    clearInterval(this.timerId);
    this.render();
    const time = Math.floor((performance.now() - this.started) / 1000);
    this.showOverlay("STATION REACHED", "The unit has reached its destination.", "Continue", false);
    this.hooks.onState?.({ type: "complete", moves: this.moves, par: this.level.parCommands, time });
  }

  showOverlay(title, message, buttonText, isFail) {
    const overlay = document.createElement("div");
    overlay.className = "pl-overlay";
    overlay.innerHTML = `
      <div class="pl-modal">
        <div class="eyebrow">CIRCUIT COMMONS</div>
        <h2>${title}</h2>
        <p>${message}</p>
        <div class="pl-result">Commands <strong>${this.moves}</strong></div>
        <button id="at-overlay-btn">${buttonText}</button>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector("button").onclick = () => {
      overlay.remove();
      if (isFail) {
        this.done = false;
        this.started = performance.now();
        this.timerId = setInterval(() => this.tick(), 250);
        this.resetRunState();
        this.render();
      }
    };
  }

  renderTree(nodes, depth) {
    if (!nodes.length) {
      return depth === 0 ? `<span class="hint">Build a command sequence.</span>` : "";
    }
    return nodes.map(n => {
      const pad = `style="margin-left:${depth * 16}px"`;
      if (n.type === "REPEAT") {
        return `<div class="block" ${pad}><b>REPEAT ×${n.count}</b>${this.renderTree(n.body, 1)}</div>`;
      }
      if (n.type === "IF_WALL") {
        return `<div class="block" ${pad}><b>IF WALL AHEAD</b>${this.renderTree(n.thenBody, 1)}<b>ELSE</b>${this.renderTree(n.elseBody, 1)}</div>`;
      }
      return `<div class="block" ${pad}>${n.type}</div>`;
    }).join("");
  }

  render() {
    const area = this.host || document.querySelector("#gameArea");
    if (!area) return;

    const rot = this.dir * 90;
    let grid = `<div class="robotgrid" style="grid-template-columns:repeat(${this.w},1fr)">`;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const wall = this.grid[y][x] === "#";
        const isGoal = x === this.gx && y === this.gy;
        const isRobot = x === this.x && y === this.y;
        grid += `<div class="cell${wall ? " wall" : ""}${isGoal ? " target" : ""}">${
          isRobot ? `<span class="robot" style="display:inline-block;transform:rotate(${rot}deg)">▲</span>` : ""
        }</div>`;
      }
    }
    grid += `</div>`;

    const palette = [
      `<button data-c="FORWARD">FORWARD</button>`,
      `<button data-c="LEFT">LEFT</button>`,
      `<button data-c="RIGHT">RIGHT</button>`
    ];
    if (this.level.allowLoops) {
      palette.push(`<button data-c="REPEAT">REPEAT…</button>`);
    }
    if (this.level.allowConditionals) {
      palette.push(`<button data-c="IF_WALL">IF WALL AHEAD</button>`);
      palette.push(`<button data-c="ELSE">ELSE</button>`);
    }
    if (this.level.allowLoops || this.level.allowConditionals) {
      palette.push(`<button data-c="END">END BLOCK</button>`);
    }
    palette.push(`<button data-c="RUN" class="cta">RUN</button>`);
    palette.push(`<button data-c="CLEAR">CLEAR</button>`);

    area.innerHTML = `
      ${grid}
      <div class="program">${this.renderTree(this.program, 0)}</div>
      <div class="palette">${palette.join("")}</div>
    `;

    area.querySelectorAll("[data-c]").forEach(b => {
      b.disabled = this.running || this.done;
      b.onclick = () => this.addCommand(b.dataset.c);
    });

    const stat = document.querySelector("#moveStat");
    if (stat) stat.textContent = `COMMANDS ${this.moves}`;
  }
}

window.AutomatonEngine = AutomatonEngine;
