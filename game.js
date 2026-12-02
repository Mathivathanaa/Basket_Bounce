(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const $ = id => document.getElementById(id);

  const levels = [
    {
      name: "Level 1",
      hint: "Level 1: Use the wall and the block to find a clear rebound path.",
      ball: { x: 105, y: 490 },
      hoops: [{ x: 810, y: 155, w: 74, h: 12 }],
      obstacles: [
        { x: 360, y: 365, w: 34, h: 170 },
        { x: 565, y: 245, w: 34, h: 190 }
      ],
      hazards: []
    },
    {
      name: "Level 2",
      hint: "Level 2: Score in BOTH hoops. Watch the moving hazard and line up precise rebounds.",
      ball: { x: 95, y: 500 },
      hoops: [{ x: 720, y: 150, w: 70, h: 12 }, { x: 835, y: 390, w: 70, h: 12 }],
      obstacles: [
        { x: 300, y: 300, w: 32, h: 230 },
        { x: 510, y: 160, w: 32, h: 225 },
        { x: 640, y: 420, w: 105, h: 26 }
      ],
      hazards: [{ x: 445, y: 270, r: 24, axis: "y", min: 170, max: 440, speed: 2.2 }]
    }
  ];

  let levelIndex = 0, score = 0, shots = 0, ball, hoops, obstacles, hazards;
  let dragging = false, pointer = null, moving = false, won = false, shotScored = [];
  let message = "", messageTimer = 0, lastTime = 0;
  const gravity = 0.22, restitution = 0.78, radius = 15;

  function loadLevel(index) {
    levelIndex = index;
    const data = levels[index];
    ball = { ...data.ball, vx: 0, vy: 0, active: false };
    hoops = data.hoops.map(h => ({ ...h, scored: false }));
    obstacles = data.obstacles.map(o => ({ ...o }));
    hazards = data.hazards.map(h => ({ ...h, baseX: h.x, baseY: h.y }));
    dragging = false; moving = false; won = false; shotScored = [];
    $("levelLabel").textContent = index + 1;
    $("scoreLabel").textContent = score;
    $("shotsLabel").textContent = shots;
    $("hint").textContent = data.hint;
    $("nextBtn").disabled = true;
  }

  function showOverlay(title, text, buttonText = "Play Again") {
    $("overlayTitle").textContent = title;
    $("overlayText").textContent = text;
    $("startBtn").textContent = buttonText;
    $("overlay").classList.remove("hidden");
  }
  function hideOverlay() { $("overlay").classList.add("hidden"); }

  function startGame() {
    score = 0; shots = 0;
    loadLevel(0); hideOverlay();
  }

  function resetLevel() {
    loadLevel(levelIndex);
    hideOverlay();
  }

  function nextLevel() {
    if (levelIndex === 0) {
      loadLevel(1);
      hideOverlay();
    } else {
      showOverlay("🏆 You beat Basket Bounce!", `Final score: ${score} points in ${shots} shots. Great rebound skills!`, "Play Again");
      $("nextBtn").disabled = true;
    }
  }

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * W / rect.width, y: (e.clientY - rect.top) * H / rect.height };
  }

  canvas.addEventListener("pointerdown", e => {
    if (moving || won || !$("overlay").classList.contains("hidden")) return;
    const p = pointerPos(e);
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < 38) {
      dragging = true; pointer = p; canvas.setPointerCapture(e.pointerId);
    }
  });
  canvas.addEventListener("pointermove", e => { if (dragging) pointer = pointerPos(e); });
  canvas.addEventListener("pointerup", e => {
    if (!dragging) return;
    const p = pointerPos(e);
    let dx = ball.x - p.x, dy = ball.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const power = Math.min(18, Math.max(4, len * 0.105));
    ball.vx = dx / len * power;
    ball.vy = dy / len * power;
    ball.active = true; moving = true; dragging = false; pointer = null;
    shots++; $("shotsLabel").textContent = shots;
  });

  function circleRectCollision(c, r) {
    const closestX = Math.max(r.x, Math.min(c.x, r.x + r.w));
    const closestY = Math.max(r.y, Math.min(c.y, r.y + r.h));
    const dx = c.x - closestX, dy = c.y - closestY;
    if (dx * dx + dy * dy < radius * radius) {
      if (Math.abs(dx) > Math.abs(dy)) {
        c.x = closestX + Math.sign(dx || 1) * radius;
        c.vx *= -restitution;
      } else {
        c.y = closestY + Math.sign(dy || 1) * radius;
        c.vy *= -restitution;
      }
      return true;
    }
    return false;
  }

  function hitHoop(h) {
    const insideX = ball.x > h.x - 8 && ball.x < h.x + h.w + 8;
    const crossing = ball.vy > 0 && ball.y - ball.vy < h.y && ball.y >= h.y - 2;
    if (!h.scored && insideX && crossing) {
      h.scored = true;
      score += 100;
      $("scoreLabel").textContent = score;
      message = "+100"; messageTimer = 70;
      ball.vy = Math.abs(ball.vy) * 0.45;
      if (hoops.every(item => item.scored)) {
        won = true; moving = false;
        $("nextBtn").disabled = false;
        showOverlay(levelIndex === 0 ? "Level 1 complete!" : "Level 2 complete!", levelIndex === 0 ? "Nice bank shot! Level 2 adds two hoops and a moving hazard." : "Both targets cleared! You mastered the rebounds.", levelIndex === 0 ? "Continue to Level 2" : "Play Again");
      }
    }
  }

  function update(dt) {
    hazards.forEach(h => {
      if (h.axis === "y") {
        h.y += h.speed * dt;
        if (h.y < h.min || h.y > h.max) h.speed *= -1;
      } else {
        h.x += h.speed * dt;
        if (h.x < h.min || h.x > h.max) h.speed *= -1;
      }
    });
    if (messageTimer > 0) messageTimer -= dt;
    if (!moving) return;

    ball.vy += gravity * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Side and ceiling rebounds keep the play area self-contained.
    if (ball.x < radius) { ball.x = radius; ball.vx = Math.abs(ball.vx) * restitution; }
    if (ball.x > W - radius) { ball.x = W - radius; ball.vx = -Math.abs(ball.vx) * restitution; }
    if (ball.y < radius) { ball.y = radius; ball.vy = Math.abs(ball.vy) * restitution; }

    obstacles.forEach(o => circleRectCollision(ball, o));
    hazards.forEach(h => {
      const dx = ball.x - h.x, dy = ball.y - h.y, d = Math.hypot(dx, dy);
      if (d < radius + h.r) {
        const nx = dx / (d || 1), ny = dy / (d || 1);
        ball.x = h.x + nx * (radius + h.r);
        ball.y = h.y + ny * (radius + h.r);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.88;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.88;
      }
    });
    hoops.forEach(hitHoop);

    // Missed shot: reset the ball for another attempt.
    if (ball.y > H + 50 || (Math.abs(ball.vx) + Math.abs(ball.vy) < 0.25 && ball.active)) {
      moving = false; ball.active = false;
      ball.x = levels[levelIndex].ball.x; ball.y = levels[levelIndex].ball.y;
      ball.vx = 0; ball.vy = 0;
    }
  }

  function drawCourt() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#203653"); grad.addColorStop(1, "#14243b");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    // subtle court grid
    ctx.strokeStyle = "#ffffff0b"; ctx.lineWidth = 1;
    for (let x = 40; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = "#ffffff18"; ctx.fillRect(0, H - 18, W, 18);
    ctx.fillStyle = "#e7a94c"; ctx.fillRect(0, H - 18, W, 5);
    ctx.strokeStyle = "#d4e0f0"; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(W, 2); ctx.stroke();
  }

  function drawHoop(h, i) {
    // backboard
    ctx.fillStyle = "#eaf2ff"; ctx.fillRect(h.x + h.w - 3, h.y - 47, 8, 54);
    ctx.fillStyle = "#9fb4d1"; ctx.fillRect(h.x + h.w - 8, h.y - 10, 18, 5);
    // rim and net
    ctx.strokeStyle = "#ff765e"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + h.w, h.y); ctx.stroke();
    ctx.strokeStyle = "#eaf2ff"; ctx.lineWidth = 2;
    for (let n = 0; n <= 5; n++) {
      const xx = h.x + n * h.w / 5;
      ctx.beginPath(); ctx.moveTo(xx, h.y + 3); ctx.lineTo(h.x + h.w / 2 + (n - 2.5) * 7, h.y + 36); ctx.stroke();
    }
    ctx.fillStyle = "#dbe8fb"; ctx.font = "bold 12px Arial";
    ctx.fillText(`TARGET ${i + 1}`, h.x + h.w / 2 - 30, h.y - 58);
    if (h.scored) {
      ctx.fillStyle = "#62e6a4"; ctx.font = "bold 20px Arial";
      ctx.fillText("✓", h.x + h.w / 2 - 6, h.y - 20);
    }
  }

  function drawBall() {
    ctx.save();
    ctx.shadowColor = "#0009"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    const g = ctx.createRadialGradient(ball.x - 5, ball.y - 7, 2, ball.x, ball.y, radius + 2);
    g.addColorStop(0, "#ffbf70"); g.addColorStop(1, "#d85b22");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.strokeStyle = "#713319"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, radius - 1, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ball.x - radius, ball.y); ctx.quadraticCurveTo(ball.x, ball.y + 5, ball.x + radius, ball.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y - radius); ctx.quadraticCurveTo(ball.x + 5, ball.y, ball.x, ball.y + radius); ctx.stroke();
    ctx.restore();
  }

  function drawAim() {
    if (!dragging || !pointer) return;
    ctx.setLineDash([8, 7]); ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + (ball.x - pointer.x) * 2.3, ball.y + (ball.y - pointer.y) * 2.3); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffe08a"; ctx.font = "bold 13px Arial";
    ctx.fillText("RELEASE TO SHOOT", Math.min(W - 150, ball.x + 24), ball.y - 24);
  }

  function draw() {
    drawCourt();
    // launch pad
    ctx.fillStyle = "#ffc857"; ctx.fillRect(48, H - 24, 110, 6);
    obstacles.forEach(o => {
      ctx.fillStyle = "#5c769b"; ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = "#8fa8ca"; ctx.fillRect(o.x, o.y, o.w, 7);
      ctx.strokeStyle = "#b8c9df55"; ctx.strokeRect(o.x, o.y, o.w, o.h);
    });
    hazards.forEach(h => {
      ctx.fillStyle = "#ed5872"; ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffb0bd"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#651e36"; ctx.font = "bold 18px Arial"; ctx.fillText("!", h.x - 4, h.y + 6);
    });
    hoops.forEach(drawHoop);
    drawAim(); drawBall();
    ctx.fillStyle = "#eaf2ff"; ctx.font = "bold 14px Arial";
    ctx.fillText(levelIndex === 0 ? "BANK SHOT TRAINING" : "DUAL TARGET CHALLENGE", 22, 30);
    if (messageTimer > 0) {
      ctx.fillStyle = "#62e6a4"; ctx.font = "bold 28px Arial"; ctx.fillText(message, ball.x + 22, ball.y - 22);
    }
    if (!moving && !won && $("overlay").classList.contains("hidden")) {
      ctx.fillStyle = "#d6e2f3"; ctx.font = "13px Arial";
      ctx.fillText("Drag the ball backward to aim", 22, H - 38);
    }
  }

  function loop(timestamp) {
    const dt = Math.min(2, (timestamp - (lastTime || timestamp)) / 16.67);
    lastTime = timestamp;
    update(dt); draw();
    requestAnimationFrame(loop);
  }

  $("startBtn").addEventListener("click", () => {
    if (!$("overlay").classList.contains("hidden") && levelIndex === 0 && score === 0 && shots === 0) startGame();
    else if (levelIndex === 0 && hoops.every(h => h.scored)) { loadLevel(1); hideOverlay(); }
    else if (levelIndex === 1 && hoops.every(h => h.scored)) startGame();
    else hideOverlay();
  });
  $("resetBtn").addEventListener("click", resetLevel);
  $("nextBtn").addEventListener("click", nextLevel);

  loadLevel(0);
  requestAnimationFrame(loop);
})();