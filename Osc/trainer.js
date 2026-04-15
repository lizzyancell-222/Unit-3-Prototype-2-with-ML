const osc = require("osc");

const MODE = "calm";

console.log("🚨 CURRENT MODE:", MODE);

const udpPort = new osc.UDPPort({
  localAddress: "127.0.0.1",
  localPort: 57122,
  remoteAddress: "127.0.0.1",
  remotePort: 12000
});

udpPort.open();

udpPort.on("ready", () => {
  console.log("✅ Trainer connected to ML Bridge");

  setInterval(sendTrainingData, 100); 
});

function sendTrainingData() {

  let interactionSpeed;
  let backlog;
  let mouseVelocity;

  // 🔵 CALM (low + steady)
  if (MODE === "calm") {
    interactionSpeed = random(0.4, 1.2);
    backlog = random(0, 5);
    mouseVelocity = random(10, 100);
  }

  if (MODE === "overloaded") {
    interactionSpeed = random(2.5, 6.0);
    backlog = random(20, 50);
    mouseVelocity = random(300, 1200);
  }

  udpPort.send({
    address: "/features",
    args: [
      { type: "f", value: interactionSpeed },
      { type: "f", value: backlog },
      { type: "f", value: mouseVelocity }
    ]
  });

  console.log(
    "MODE:", MODE,
    "| speed:", interactionSpeed.toFixed(2),
    "| backlog:", backlog.toFixed(2),
    "| velocity:", mouseVelocity.toFixed(2)
  );
}

function random(min, max) {
  return Math.random() * (max - min) + min;
}
