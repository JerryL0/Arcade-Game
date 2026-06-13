const makeId = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `round-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

const defaultChallenges = [
  {
    id: makeId(),
    title: "Training Pit",
    objective: "Land 8 clean strikes on the rival.",
    reward: "Training Pit cabinet",
    type: "strike",
    target: 8,
    done: false
  },
  {
    id: makeId(),
    title: "Flame Dodge",
    objective: "Survive 18 seconds while fireballs cross the stage.",
    reward: "Neon Dojo cabinet",
    type: "dodge",
    target: 18,
    done: false
  },
  {
    id: makeId(),
    title: "Token Storm",
    objective: "Collect 6 falling tokens before time runs out.",
    reward: "Token Storm cabinet",
    type: "collect",
    target: 6,
    done: false
  },
  {
    id: makeId(),
    title: "Boss Cabinet",
    objective: "Defeat the boss with 10 strikes while blocking blasts.",
    reward: "Boss Cabinet",
    type: "boss",
    target: 10,
    done: false
  }
];

const defaultChores = [
  { id: makeId(), title: "Make your bed", done: false },
  { id: makeId(), title: "Clear your desk", done: false },
  { id: makeId(), title: "Take out trash", done: false }
];

const cabinets = [
  { name: "Training Pit", unlockAt: 1, description: "Warm-up cabinet with quick reflex rounds." },
  { name: "Neon Dojo", unlockAt: 2, description: "Combo practice for building a streak." },
  { name: "Token Storm", unlockAt: 3, description: "Bonus mode with brighter rewards." },
  { name: "Boss Cabinet", unlockAt: 4, description: "Final challenge after the board is cleared." }
];

const ranks = [
  { at: 0, name: "Rookie" },
  { at: 1, name: "Challenger" },
  { at: 2, name: "Combo Maker" },
  { at: 3, name: "Arcade Hero" },
  { at: 4, name: "Boss Clear" }
];

const state = {
  challenges: loadChallenges(),
  chores: loadChores(),
  selectedId: null,
  running: false,
  progress: 0,
  timer: 0,
  lastTime: 0,
  spawnTimer: 0,
  player: { x: 70, y: 0, vy: 0, width: 48, height: 92, striking: false, blocking: false },
  enemy: { x: 0, width: 48, health: 10 },
  hazards: [],
  pickups: [],
  keys: new Set()
};

const taskList = document.querySelector("#task-list");
const tokenCount = document.querySelector("#token-count");
const powerPercent = document.querySelector("#power-percent");
const choreCount = document.querySelector("#chore-count");
const choreTotal = document.querySelector("#chore-total");
const rankName = document.querySelector("#rank-name");
const meterFill = document.querySelector("#meter-fill");
const cabinetGrid = document.querySelector("#cabinet-grid");
const screenStatus = document.querySelector("#screen-status");
const nextTaskTitle = document.querySelector("#next-task-title");
const nextTaskCopy = document.querySelector("#next-task-copy");
const resetButton = document.querySelector("#reset-button");
const startRoundButton = document.querySelector("#start-round-button");
const toast = document.querySelector("#toast");
const roundName = document.querySelector("#round-name");
const roundObjective = document.querySelector("#round-objective");
const roundProgress = document.querySelector("#round-progress");
const stage = document.querySelector("#game-stage");
const stageMessage = document.querySelector("#stage-message");
const playerEl = document.querySelector("#player");
const enemyEl = document.querySelector("#enemy");
const bossHealth = document.querySelector("#boss-health");
const bossHealthFill = document.querySelector("#boss-health span");
const choreForm = document.querySelector("#chore-form");
const choreInput = document.querySelector("#chore-input");
const choreList = document.querySelector("#chore-list");

function loadChallenges() {
  const saved = localStorage.getItem("arcadeQuestChallenges");
  if (!saved) return cloneDefaults();

  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.length !== defaultChallenges.length) return cloneDefaults();
    return defaultChallenges.map((challenge, index) => ({
      ...challenge,
      id: parsed[index]?.id || makeId(),
      done: Boolean(parsed[index]?.done)
    }));
  } catch {
    return cloneDefaults();
  }
}

function cloneDefaults() {
  return defaultChallenges.map((challenge) => ({ ...challenge, id: makeId(), done: false }));
}

function loadChores() {
  const saved = localStorage.getItem("arcadeQuestChores");
  if (!saved) return cloneChores();

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) && parsed.length ? parsed : cloneChores();
  } catch {
    return cloneChores();
  }
}

function cloneChores() {
  return defaultChores.map((chore) => ({ ...chore, id: makeId(), done: false }));
}

function saveChallenges() {
  localStorage.setItem("arcadeQuestChallenges", JSON.stringify(state.challenges));
}

function saveChores() {
  localStorage.setItem("arcadeQuestChores", JSON.stringify(state.chores));
}

function completedCount() {
  return state.challenges.filter((challenge) => challenge.done).length;
}

function completedChores() {
  return state.chores.filter((chore) => chore.done).length;
}

function selectedChallenge() {
  return state.challenges.find((challenge) => challenge.id === state.selectedId) || state.challenges.find((challenge) => !challenge.done) || state.challenges[0];
}

function renderChallenges() {
  taskList.innerHTML = "";

  state.challenges.forEach((challenge) => {
    const item = document.createElement("li");
    item.className = `task-item${challenge.done ? " done" : ""}${challenge.id === state.selectedId ? " active" : ""}`;

    const content = document.createElement("div");
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = challenge.title;
    const reward = document.createElement("span");
    reward.className = "task-reward";
    reward.textContent = challenge.done ? `${challenge.reward} unlocked` : challenge.objective;
    content.append(title, reward);

    const enter = document.createElement("button");
    enter.className = `challenge-button${challenge.done ? " cleared" : ""}`;
    enter.type = "button";
    enter.textContent = challenge.done ? "Replay" : "Enter";
    enter.addEventListener("click", () => selectChallenge(challenge.id, true));

    item.append(content, enter);
    taskList.append(item);
  });
}

function renderChores() {
  choreList.innerHTML = "";

  state.chores.forEach((chore) => {
    const item = document.createElement("li");
    item.className = `chore-item${chore.done ? " done" : ""}`;

    const check = document.createElement("button");
    check.className = "chore-check";
    check.type = "button";
    check.textContent = chore.done ? "OK" : "";
    check.setAttribute("aria-label", chore.done ? `Mark ${chore.title} unfinished` : `Complete ${chore.title}`);
    check.addEventListener("click", () => toggleChore(chore.id));

    const content = document.createElement("div");
    const title = document.createElement("span");
    title.className = "chore-title";
    title.textContent = chore.title;
    const reward = document.createElement("span");
    reward.className = "chore-reward";
    reward.textContent = chore.done ? "Focus point earned" : "Worth 1 focus point";
    content.append(title, reward);

    const remove = document.createElement("button");
    remove.className = "delete-button";
    remove.type = "button";
    remove.textContent = "X";
    remove.setAttribute("aria-label", `Delete ${chore.title}`);
    remove.addEventListener("click", () => deleteChore(chore.id));

    item.append(check, content, remove);
    choreList.append(item);
  });
}

function renderCabinets() {
  const tokens = Math.min(completedCount(), cabinets.length);
  cabinetGrid.innerHTML = "";

  cabinets.forEach((cabinet) => {
    const card = document.createElement("article");
    const unlocked = tokens >= cabinet.unlockAt;
    card.className = `game-card ${unlocked ? "unlocked" : "locked"}`;

    const title = document.createElement("h3");
    title.textContent = cabinet.name;
    const copy = document.createElement("p");
    copy.textContent = unlocked ? cabinet.description : `Clear ${cabinet.unlockAt} arena round${cabinet.unlockAt > 1 ? "s" : ""} to unlock.`;
    card.append(title, copy);
    cabinetGrid.append(card);
  });
}

function renderProgress() {
  const tokens = Math.min(completedCount(), 4);
  const percent = Math.round((tokens / 4) * 100);
  const rank = ranks.slice().reverse().find((entry) => tokens >= entry.at);
  const next = selectedChallenge();

  tokenCount.textContent = String(tokens);
  powerPercent.textContent = String(percent);
  choreCount.textContent = String(completedChores());
  choreTotal.textContent = String(state.chores.length);
  rankName.textContent = rank.name;
  meterFill.style.width = `${percent}%`;

  document.querySelectorAll(".reward-track span").forEach((step) => {
    step.classList.toggle("active", Number(step.dataset.step) <= tokens);
  });

  if (next) {
    nextTaskTitle.textContent = next.title;
    nextTaskCopy.textContent = next.done
      ? `${next.reward} is unlocked. Replay it or choose another challenge.`
      : next.objective;
    screenStatus.textContent = tokens
      ? `${tokens}/4 cabinets powered. Current round: ${next.title}`
      : "Enter the arena and clear a round to power the cabinet.";
    roundName.textContent = next.title;
    roundObjective.textContent = next.objective;
    roundProgress.textContent = `${state.progress} / ${next.target}`;
  }
}

function renderGameObjects() {
  const rect = stage.getBoundingClientRect();
  const ground = 36;
  state.enemy.x = Math.max(150, rect.width - 140);

  playerEl.style.left = `${state.player.x}px`;
  playerEl.style.bottom = `${ground + state.player.y}px`;
  playerEl.classList.toggle("striking", state.player.striking);
  playerEl.classList.toggle("blocking", state.player.blocking);

  enemyEl.style.left = `${state.enemy.x}px`;
  enemyEl.style.bottom = `${ground}px`;

  bossHealth.style.display = selectedChallenge()?.type === "boss" && state.running ? "block" : "none";
  bossHealthFill.style.width = `${Math.max(0, (state.enemy.health / 10) * 100)}%`;
}

function render() {
  renderChallenges();
  renderChores();
  renderCabinets();
  renderProgress();
  renderGameObjects();
}

function toggleChore(id) {
  const chore = state.chores.find((item) => item.id === id);
  if (!chore) return;

  const wasDone = chore.done;
  chore.done = !chore.done;
  saveChores();
  render();

  if (!wasDone) {
    const allDone = state.chores.length > 0 && completedChores() === state.chores.length;
    celebrate(allDone ? "All chores cleared. Focus bonus maxed" : "Chore cleared. Focus point earned");
  }
}

function addChore(title) {
  if (state.chores.length >= 8) {
    showToast("Chore cap reached. Keep the list focused.");
    return;
  }

  state.chores.push({ id: makeId(), title, done: false });
  saveChores();
  render();
  showToast("Chore added.");
}

function deleteChore(id) {
  if (state.chores.length === 1) {
    showToast("Keep one real-world quest on the board.");
    return;
  }

  state.chores = state.chores.filter((chore) => chore.id !== id);
  saveChores();
  render();
}

function selectChallenge(id, focusStage = false) {
  state.selectedId = id;
  stopRound();
  const challenge = selectedChallenge();
  state.progress = challenge.done ? challenge.target : 0;
  stageMessage.textContent = `${challenge.title}: ${challenge.objective}`;
  render();
  if (focusStage) stage.focus();
}

function startRound() {
  const challenge = selectedChallenge();
  if (!challenge) return;

  cleanupObjects();
  state.running = true;
  state.progress = 0;
  state.timer = 0;
  state.spawnTimer = 0;
  state.player.x = 70;
  state.player.y = 0;
  state.player.vy = 0;
  state.player.blocking = false;
  state.player.striking = false;
  state.enemy.health = challenge.type === "boss" ? 10 : challenge.target;
  state.lastTime = performance.now();
  stageMessage.textContent = "Fight. Move with arrows or buttons. Strike with X. Block with Z.";
  stage.focus();
  render();
  requestAnimationFrame(gameLoop);
}

function stopRound() {
  state.running = false;
  cleanupObjects();
  state.keys.clear();
  state.player.striking = false;
  state.player.blocking = false;
}

function gameLoop(time) {
  if (!state.running) return;

  const delta = Math.min((time - state.lastTime) / 1000, 0.05);
  state.lastTime = time;
  updatePlayer(delta);
  updateChallenge(delta);
  renderGameObjects();
  requestAnimationFrame(gameLoop);
}

function updatePlayer(delta) {
  const rect = stage.getBoundingClientRect();
  const speed = 245;
  const gravity = 980;

  if (state.keys.has("left")) state.player.x -= speed * delta;
  if (state.keys.has("right")) state.player.x += speed * delta;

  state.player.vy -= gravity * delta;
  state.player.y += state.player.vy * delta;

  if (state.player.y <= 0) {
    state.player.y = 0;
    state.player.vy = 0;
  }

  state.player.x = Math.max(12, Math.min(rect.width - state.player.width - 12, state.player.x));
}

function updateChallenge(delta) {
  const challenge = selectedChallenge();
  if (!challenge) return;

  if (challenge.type === "dodge") {
    state.timer += delta;
    state.progress = Math.floor(state.timer);
    spawnHazards(delta, 1.2);
    updateHazards(delta, (hit) => {
      if (hit && !state.player.blocking) {
        state.timer = Math.max(0, state.timer - 4);
        state.progress = Math.floor(state.timer);
        stageMessage.textContent = "Hit. Timer knocked back. Jump or block.";
      }
    });
  }

  if (challenge.type === "collect") {
    state.timer += delta;
    spawnPickups(delta);
    updatePickups(delta);
    if (state.timer > 30 && state.progress < challenge.target) {
      state.timer = 0;
      state.progress = 0;
      cleanupObjects();
      stageMessage.textContent = "Time over. Token storm restarted.";
    }
  }

  if (challenge.type === "boss") {
    spawnHazards(delta, 1.55);
    updateHazards(delta, (hit) => {
      if (hit && !state.player.blocking) {
        state.progress = Math.max(0, state.progress - 1);
        state.enemy.health = Math.min(10, state.enemy.health + 1);
        stageMessage.textContent = "Boss blast landed. Block with Z.";
      }
    });
  }

  roundProgress.textContent = `${Math.min(state.progress, challenge.target)} / ${challenge.target}`;
  if (state.progress >= challenge.target) completeChallenge(challenge);
}

function jump() {
  if (state.player.y === 0 && state.running) {
    state.player.vy = 520;
  }
}

function strike() {
  if (!state.running) return;

  const challenge = selectedChallenge();
  state.player.striking = true;
  setTimeout(() => {
    state.player.striking = false;
    renderGameObjects();
  }, 140);

  const distance = Math.abs((state.player.x + state.player.width) - state.enemy.x);
  if ((challenge.type === "strike" || challenge.type === "boss") && distance < 105) {
    state.progress += 1;
    state.enemy.health = Math.max(0, state.enemy.health - 1);
    enemyEl.classList.add("hit");
    setTimeout(() => enemyEl.classList.remove("hit"), 110);
    stageMessage.textContent = "Clean hit.";
  } else if (challenge.type === "strike" || challenge.type === "boss") {
    stageMessage.textContent = "Too far. Step in before striking.";
  }
}

function setBlock(blocking) {
  state.player.blocking = blocking && state.running;
  renderGameObjects();
}

function spawnHazards(delta, rate) {
  state.spawnTimer += delta;
  if (state.spawnTimer < rate) return;
  state.spawnTimer = 0;

  const rect = stage.getBoundingClientRect();
  const hazard = document.createElement("div");
  hazard.className = "hazard";
  const data = {
    el: hazard,
    x: rect.width - 48,
    y: 72 + Math.random() * (rect.height - 190),
    speed: 210 + Math.random() * 90
  };
  hazard.style.left = `${data.x}px`;
  hazard.style.bottom = `${data.y}px`;
  stage.append(hazard);
  state.hazards.push(data);
}

function updateHazards(delta, onHit) {
  state.hazards = state.hazards.filter((hazard) => {
    hazard.x -= hazard.speed * delta;
    hazard.el.style.left = `${hazard.x}px`;
    hazard.el.style.bottom = `${hazard.y}px`;

    if (isColliding(hazard.x, hazard.y, 34, 34)) {
      hazard.el.remove();
      onHit(true);
      return false;
    }

    if (hazard.x < -50) {
      hazard.el.remove();
      return false;
    }

    return true;
  });
}

function spawnPickups(delta) {
  state.spawnTimer += delta;
  if (state.spawnTimer < 0.85) return;
  state.spawnTimer = 0;

  const rect = stage.getBoundingClientRect();
  const pickup = document.createElement("div");
  pickup.className = "pickup";
  const data = {
    el: pickup,
    x: 35 + Math.random() * (rect.width - 90),
    y: rect.height - 74,
    speed: 120 + Math.random() * 45
  };
  pickup.style.left = `${data.x}px`;
  pickup.style.bottom = `${data.y}px`;
  stage.append(pickup);
  state.pickups.push(data);
}

function updatePickups(delta) {
  state.pickups = state.pickups.filter((pickup) => {
    pickup.y -= pickup.speed * delta;
    pickup.el.style.left = `${pickup.x}px`;
    pickup.el.style.bottom = `${pickup.y}px`;

    if (isColliding(pickup.x, pickup.y, 30, 30)) {
      pickup.el.remove();
      state.progress += 1;
      stageMessage.textContent = "Token captured.";
      return false;
    }

    if (pickup.y < 25) {
      pickup.el.remove();
      return false;
    }

    return true;
  });
}

function isColliding(x, y, width, height) {
  const playerBottom = 36 + state.player.y;
  const playerBox = {
    left: state.player.x,
    right: state.player.x + state.player.width,
    bottom: playerBottom,
    top: playerBottom + state.player.height
  };
  const objectBox = {
    left: x,
    right: x + width,
    bottom: y,
    top: y + height
  };

  return playerBox.left < objectBox.right &&
    playerBox.right > objectBox.left &&
    playerBox.bottom < objectBox.top &&
    playerBox.top > objectBox.bottom;
}

function cleanupObjects() {
  state.hazards.forEach((hazard) => hazard.el.remove());
  state.pickups.forEach((pickup) => pickup.el.remove());
  state.hazards = [];
  state.pickups = [];
}

function completeChallenge(challenge) {
  const firstClear = !challenge.done;
  challenge.done = true;
  saveChallenges();
  stopRound();
  state.progress = challenge.target;
  stageMessage.textContent = `${challenge.title} cleared. ${challenge.reward} unlocked.`;
  render();
  if (firstClear) celebrate(`${challenge.reward} unlocked`);
}

function celebrate(message) {
  showToast(message);
  document.body.classList.remove("burst");
  void document.body.offsetWidth;
  document.body.classList.add("burst");
}

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function pressControl(control, pressed) {
  if (pressed) state.keys.add(control);
  else state.keys.delete(control);

  if (pressed && control === "jump") jump();
  if (pressed && control === "strike") strike();
  if (control === "block") setBlock(pressed);
}

document.addEventListener("keydown", (event) => {
  const keyMap = {
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right",
    ArrowUp: "jump",
    " ": "jump",
    x: "strike",
    X: "strike",
    z: "block",
    Z: "block"
  };
  const control = keyMap[event.key];
  if (!control) return;
  event.preventDefault();
  pressControl(control, true);
});

document.addEventListener("keyup", (event) => {
  const keyMap = {
    ArrowLeft: "left",
    a: "left",
    A: "left",
    ArrowRight: "right",
    d: "right",
    D: "right",
    z: "block",
    Z: "block"
  };
  const control = keyMap[event.key];
  if (!control) return;
  pressControl(control, false);
});

choreForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = choreInput.value.trim();
  if (!title) return;
  addChore(title);
  choreInput.value = "";
});

document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  const start = (event) => {
    event.preventDefault();
    button.classList.add("pressed");
    pressControl(control, true);
  };
  const end = () => {
    button.classList.remove("pressed");
    pressControl(control, false);
  };

  button.addEventListener("pointerdown", start);
  button.addEventListener("pointerup", end);
  button.addEventListener("pointerleave", end);
});

startRoundButton.addEventListener("click", startRound);

resetButton.addEventListener("click", () => {
  stopRound();
  state.challenges = cloneDefaults();
  state.selectedId = state.challenges[0].id;
  state.progress = 0;
  saveChallenges();
  stageMessage.textContent = "New arcade run loaded. Press Enter Arena.";
  render();
  showToast("New arcade run loaded.");
});

state.selectedId = selectedChallenge()?.id || state.challenges[0]?.id;
render();
