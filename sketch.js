
const MODE_NORMAL = 0;
const MODE_PROTECTIVE = 1;

let mode = MODE_NORMAL;

const ESCALATION_TIME = 15;

let requests = [];
let messages = [];

let lastX, lastY;
let mouseVelocity = 0;
let smoothedVelocity = 0;

let lastTime = 0;
let spawnAccumulator = 0;
let messageAccumulator = 0;

let transitionAlpha = 0;

let trainingData = [];
let rawJSON;
let clickCount = 0;

function preload() {
  rawJSON = loadJSON("stressnostress.json");
}


const REQUEST_TYPES = [
  { title: "Budget Increase Approval", description: "Marketing requesting additional Q3 allocation." },
  { title: "Access Permission Change", description: "User requesting elevated database access." },
  { title: "Vendor Contract Review", description: "Legal needs sign-off on revised agreement." },
  { title: "Incident Escalation", description: "System flagged anomaly in region cluster." },
  { title: "Hiring Request", description: "Department requesting approval for new role." }
];


function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont("Helvetica");

  lastX = mouseX;
  lastY = mouseY;
  lastTime = millis();

  prepareTrainingData();
}

function draw() {
  let now = millis();
  let dt = (now - lastTime) / 1000;
  lastTime = now;

  update(dt);
  render();
}

function update(dt) {
  calculateMouseVelocity(dt);

  let features = normalizeFeatures([
    clickCount,
    requests.length,
    mouseVelocity
  ]);

  let result = classify(features);

  if (result === "STRESS" && mode !== MODE_PROTECTIVE) {
    mode = MODE_PROTECTIVE;
    transitionAlpha = 180;
  }

  if (result === "CALM" && mode !== MODE_NORMAL) {
    mode = MODE_NORMAL;
    transitionAlpha = 180;
  }

  spawnRequests(dt);
  spawnMessages(dt);

  clickCount *= 0.9;
}

function prepareTrainingData() {

  if (!rawJSON) {
    console.error("JSON NOT LOADED");
    return;
  }

  if (!rawJSON.classification) {
    console.error("JSON FORMAT WRONG");
    return;
  }

  function convert(values, label) {
    let dataset = [];

    for (let i = 0; i < values.length; i += 3) {
      dataset.push({
        features: [
          values[i],
          values[i + 1],
          values[i + 2]
        ],
        label: label
      });
    }

    return dataset;
  }

  let stressData = convert(
    rawJSON.classification.class_1.values,
    "STRESS"
  );

  let calmData = convert(
    rawJSON.classification.class_2.values,
    "CALM"
  );

  trainingData = [...stressData, ...calmData];

  console.log("ML loaded:", trainingData.length);
}

// ======================================
// NORMALIZATION
// ======================================
function normalizeFeatures(input) {
  return [
    input[0] / 6.0,
    input[1] / 50.0,
    input[2] / 1200.0
  ];
}

function classify(input) {

  if (trainingData.length === 0) return "CALM";

  let distances = trainingData.map(d => {
    let dist = 0;

    for (let i = 0; i < input.length; i++) {
      dist += pow(input[i] - d.features[i], 2);
    }

    return {
      label: d.label,
      dist: sqrt(dist)
    };
  });

  distances.sort((a, b) => a.dist - b.dist);

  let k = 5;
  let votes = {};

  for (let i = 0; i < k; i++) {
    let label = distances[i].label;
    votes[label] = (votes[label] || 0) + 1;
  }

  return Object.keys(votes).reduce((a, b) =>
    votes[a] > votes[b] ? a : b
  );
}

function spawnRequests(dt) {
  let spawnRate = (mode === MODE_PROTECTIVE) ? 0.5 : 2;

  spawnAccumulator += spawnRate * dt;

  if (spawnAccumulator >= 1 && requests.length < 12) {
    let template = random(REQUEST_TYPES);
    requests.push({
      title: template.title,
      description: template.description,
      createdAt: millis(),
      urgency: floor(random(1, 4))
    });
    spawnAccumulator = 0;
  }
}

function spawnMessages(dt) {

  if (mode !== MODE_NORMAL) return;

  let rate = 1.2;

  messageAccumulator += rate * dt;

  if (messageAccumulator >= 1 && messages.length < 6) {

    messages.unshift({
      text: random([
        "New escalation received",
        "Reminder: pending approval",
        "System alert triggered",
        "Follow-up required",
        "New internal message"
      ]),
      time: millis()
    });

    messageAccumulator = 0;
  }
}

function render() {
  drawBackground();
  drawMainPanel();
  drawMessagePanel();
  drawButtons();
  drawTransitionFlash();
}

function drawBackground() {
  if (mode === MODE_NORMAL) {
    background(205, 215, 222);
  } else {
    background(235, 233, 228);
  }
}

function drawMainPanel() {

  let panelX = width * 0.1;
  let panelY = height * 0.1;
  let panelW = width * 0.6;
  let panelH = height * 0.65;

  fill(170, 175, 180);
  rect(panelX + 10, panelY + 10, panelW, panelH, 20);

  fill(250, 248, 242);
  rect(panelX, panelY, panelW, panelH, 20);

  fill(90);
  textSize(16);
  text("Approval Console", panelX + 25, panelY + 30);

  drawRequests(panelX, panelY, panelW, panelH);
}

function drawRequests(panelX, panelY, panelW, panelH) {

  let padding = 40;
  let cardHeight = 110;
  let spacing = 18;

  let startY = panelY + 70;
  let maxHeight = panelY + panelH - 30;

  let visibleCount = requests.length;

  if (mode === MODE_PROTECTIVE) {
    visibleCount = min(requests.length, 2);
  }

  for (let i = 0; i < visibleCount; i++) {

    let y = startY + i * (cardHeight + spacing);

    if (y + cardHeight > maxHeight) break;

    drawRequestCard(
      panelX + padding,
      y,
      panelW - padding * 2,
      cardHeight,
      requests[i]
    );
  }
}

function drawRequestCard(x, y, w, h, request) {

  let age = (millis() - request.createdAt) / 1000;
  let progress = constrain(age / ESCALATION_TIME, 0, 1);

  if (mode === MODE_PROTECTIVE) {

    fill(240);
    stroke(170);
    rect(x, y, w, h, 14);

    noStroke();
    fill(70);
    textSize(14);
    text(request.title, x + 20, y + 30);

    fill(100);
    textSize(12);
    text(request.description, x + 20, y + 50);

    fill(130);
    textSize(11);
    text(floor(age) + "s ago", x + 20, y + h - 18);

    return;
  }

  fill(240);
  stroke(160);
  rect(x, y, w, h, 14);

  noStroke();
  fill(60);
  textSize(14);
  text(request.title, x + 20, y + 30);

  fill(90);
  textSize(12);
  text(request.description, x + 20, y + 50);

  fill(120);
  textSize(11);
  text(floor(age) + "s ago", x + 20, y + h - 20);

  let barWidth = w - 40;
  let barX = x + 20;
  let barY = y + h - 10;

  fill(200);
  rect(barX, barY, barWidth, 6, 4);

  fill(100);
  rect(barX, barY, barWidth * progress, 6, 4);
}

function drawMessagePanel() {

  if (mode === MODE_PROTECTIVE) return;

  let panelX = width * 0.75;
  let panelY = height * 0.12;
  let panelW = 240;
  let panelH = height * 0.5;

  fill(170, 175, 180);
  rect(panelX + 8, panelY + 8, panelW, panelH, 20);

  fill(248, 245, 238);
  rect(panelX, panelY, panelW, panelH, 20);

  fill(90);
  textSize(14);
  text("Messages", panelX + 20, panelY + 30);

  for (let i = 0; i < messages.length; i++) {

    let y = panelY + 60 + i * 50;

    fill(235, 220, 215);
    rect(panelX + 20, y, panelW - 40, 36, 10);

    fill(80);
    textSize(11);
    text(messages[i].text, panelX + 30, y + 22);
  }
}

function mousePressed() {
  clickCount += 1;
  if (requests.length > 0) requests.shift();
}


function drawButtons() {
  let bx = width * 0.12;
  let by = height * 0.8;

  drawButton(bx, by, "APPROVE (A)");
  drawButton(bx + 240, by, "REJECT (D)");
}

function drawButton(x, y, label) {
  fill(232);
  stroke(150);
  rect(x, y, 200, 50, 12);

  noStroke();
  fill(80);
  textSize(13);
  text(label, x + 25, y + 30);
}

function drawTransitionFlash() {
  if (transitionAlpha > 0) {
    fill(255, transitionAlpha);
    rect(0, 0, width, height);
    transitionAlpha -= 200 * (1 / 60);
  }
}

function calculateMouseVelocity(dt) {
  if (dt <= 0) return;
  let raw = dist(mouseX, mouseY, lastX, lastY) / dt;
  smoothedVelocity = lerp(smoothedVelocity, raw, 0.15);
  mouseVelocity = smoothedVelocity;
  lastX = mouseX;
  lastY = mouseY;
}