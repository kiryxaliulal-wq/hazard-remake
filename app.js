(() => {
  const $ = (selector) => document.querySelector(selector);
  const modeButtons = [...document.querySelectorAll(".mode-card")];
  const playButton = $("#playButton");
  const stopButton = $("#stopButton");
  const volume = $("#volume");
  const volumeValue = $("#volumeValue");
  const statusText = $("#statusText");
  const displayMode = $("#displayMode");
  const freqReadout = $("#freqReadout");
  const wave = $("#wave");
  const clock = $("#clock");

  let selectedMode = "pulse";
  let audioContext = null;
  let master = null;
  let nodes = [];
  let timers = [];
  let startedAt = 0;
  let elapsedTimer = null;

  const modes = {
    pulse: { label: "PULSE", frequency: 440, description: "Ритмичный импульс" },
    sweep: { label: "SWEEP", frequency: 620, description: "Плавное изменение тона" },
    digital: { label: "DIGITAL", frequency: 880, description: "Короткие цифровые сигналы" }
  };

  function updateClock() {
    const elapsed = Math.floor((Date.now() - startedAt) / 1000);
    const h = String(Math.floor(elapsed / 3600)).padStart(2, "0");
    const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
    const s = String(elapsed % 60).padStart(2, "0");
    clock.textContent = `${h}:${m}:${s}`;
  }

  function setMode(mode) {
    selectedMode = mode;
    modeButtons.forEach((button) => {
      const active = button.dataset.mode === mode;
      button.classList.toggle("selected", active);
      button.setAttribute("aria-pressed", String(active));
    });
    displayMode.textContent = modes[mode].label;
    freqReadout.textContent = `${modes[mode].frequency} HZ`;
  }

  function clearAudio() {
    timers.forEach(clearTimeout);
    timers = [];
    nodes.forEach((node) => {
      try { node.stop?.(); } catch (_) {}
      try { node.disconnect?.(); } catch (_) {}
    });
    nodes = [];
    if (master) {
      try { master.disconnect(); } catch (_) {}
      master = null;
    }
  }

  function makeTone(frequency, duration, type = "sine", delay = 0, endFrequency = null) {
    const start = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.22, start + 0.025);
    gain.gain.setValueAtTime(0.22, start + Math.max(0.03, duration - 0.04));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
    nodes.push(oscillator, gain);
  }

  function schedulePattern() {
    const pattern = selectedMode;
    if (pattern === "pulse") {
      for (let i = 0; i < 8; i++) makeTone(i % 2 ? 520 : 390, 0.16, "triangle", i * 0.34);
      timers.push(setTimeout(() => { if (master) schedulePattern(); }, 2900));
    } else if (pattern === "sweep") {
      makeTone(300, 1.2, "sine", 0, 740);
      makeTone(740, 1.2, "sine", 1.3, 300);
      timers.push(setTimeout(() => { if (master) schedulePattern(); }, 2700));
    } else {
      for (let i = 0; i < 6; i++) {
        makeTone(i % 2 ? 950 : 680, 0.075, "square", i * 0.23);
        makeTone(420, 0.045, "sine", i * 0.23 + 0.1);
      }
      timers.push(setTimeout(() => { if (master) schedulePattern(); }, 1900));
    }
  }

  async function start() {
    if (master) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      statusText.textContent = "AUDIO НЕ ПОДДЕРЖИВАЕТСЯ";
      return;
    }
    audioContext = audioContext || new AudioCtx();
    if (audioContext.state === "suspended") await audioContext.resume();
    master = audioContext.createGain();
    master.gain.value = Number(volume.value) / 100 * 0.32;
    master.connect(audioContext.destination);
    startedAt = Date.now();
    clock.textContent = "00:00:00";
    elapsedTimer = setInterval(updateClock, 250);
    playButton.disabled = true;
    stopButton.disabled = false;
    statusText.textContent = "ДЕМО АКТИВНО";
    wave.classList.add("active");
    schedulePattern();
  }

  function stop() {
    if (!master) return;
    clearAudio();
    clearInterval(elapsedTimer);
    elapsedTimer = null;
    playButton.disabled = false;
    stopButton.disabled = true;
    statusText.textContent = "ГОТОВ К ЗАПУСКУ";
    wave.classList.remove("active");
    clock.textContent = "00:00:00";
  }

  modeButtons.forEach((button) => button.addEventListener("click", () => {
    const wasPlaying = Boolean(master);
    stop();
    setMode(button.dataset.mode);
    if (wasPlaying) start();
  }));

  volume.addEventListener("input", () => {
    volumeValue.textContent = `${volume.value}%`;
    if (master) master.gain.setTargetAtTime(Number(volume.value) / 100 * 0.32, audioContext.currentTime, 0.04);
  });

  playButton.addEventListener("click", start);
  stopButton.addEventListener("click", stop);
  $("#themeButton").addEventListener("click", () => document.body.classList.toggle("light"));
  $("#topLink").addEventListener("click", (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  window.addEventListener("pagehide", stop);

  setMode("pulse");
  volumeValue.textContent = `${volume.value}%`;
})();