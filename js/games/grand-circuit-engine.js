/* Circuit Commons — Grand Circuit Engine v1.0
   Combines the three restored systems into one final mission:
   Warehouse (Position) -> Power Lines (Connect) -> Automaton (Program).
   Reuses the existing WarehouseEngine / PowerLinesEngine / AutomatonEngine
   unmodified — this file only sequences them and aggregates the result.
   level = { warehouse: <warehouse-style level>, power: <power-lines-style level>, automaton: <automaton-style level> }
*/
class GrandCircuitEngine {
  constructor(host, level, hooks = {}) {
    this.host = host || document.querySelector("#gameArea");
    this.level = level;
    this.hooks = hooks; // { guide, onState }
    this.stageOrder = ["warehouse", "power", "automaton"];
    this.stageLabels = { warehouse: "POSITION", power: "CONNECT", automaton: "PROGRAM" };
    this.stageIndex = 0;
    this.totalMoves = 0;
    this.totalPar = 0;

    this.startStage();
  }

  startStage() {
    const key = this.stageOrder[this.stageIndex];
    const stageNum = this.stageIndex + 1;

    this.hooks.guide?.(`STAGE ${stageNum}/3 — ${this.stageLabels[key]}: restore this system to advance.`);
    this.hooks.onState?.({type:"stage-start",stage:stageNum,key,label:this.stageLabels[key]});

    if (key === "warehouse") {
      this.engine = new WarehouseEngine(this.level.warehouse, {
        guide: this.hooks.guide,
        complete: meta => this.stageComplete(meta)
      });
    } else if (key === "power") {
      this.engine = new PowerLinesEngine(this.host, this.level.power, {
        onState: state => {
          if (state.type === "complete") {
            this.stageComplete({ moves: state.rotations || 1, par: this.level.power.parRotations || 1 });
          }
        }
      });
    } else {
      this.engine = new AutomatonEngine(this.host, this.level.automaton, {
        guide: this.hooks.guide,
        onState: state => {
          if (state.type === "complete") {
            this.stageComplete({ moves: state.moves || 1, par: this.level.automaton.parCommands || 1 });
          }
        }
      });
    }
  }

  stageComplete(meta) {
    this.totalMoves += meta.moves || 1;
    this.totalPar += Math.max(1, meta.par || 1);

    const finishedStage = this.stageOrder[this.stageIndex];
    this.stageIndex++;

    if (this.stageIndex < this.stageOrder.length) {
      this.showTransition(finishedStage);
    } else {
      this.hooks.onState?.({
        type: "complete",
        moves: this.totalMoves,
        par: Math.max(1, this.totalPar),
        stages: this.stageOrder.slice()
      });
    }
  }

  showTransition(finishedStage) {
    const overlay = document.createElement("div");
    overlay.className = "pl-overlay";
    overlay.innerHTML = `
      <div class="pl-modal">
        <div class="eyebrow">CIRCUIT COMMONS</div>
        <h2>${this.stageLabels[finishedStage]} ONLINE</h2>
        <p>System restored. The next city subsystem is coming online.</p>
        <div class="pl-result">STAGE ${this.stageIndex + 1} / ${this.stageOrder.length}</div>
      </div>`;
    document.body.appendChild(overlay);
    setTimeout(() => {
      overlay.remove();
      this.startStage();
    }, 900);
  }
}

window.GrandCircuitEngine = GrandCircuitEngine;
