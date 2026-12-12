(function () {
  'use strict';

  /* ============================================================
     纯模型：可在 Node 中单独验证，不依赖 DOM
     ============================================================ */

  var VCC = 5.0;            // V，本页标称供电
  var VCC_MAX = 5.25;       // V，容差上界，用于保守估算
  var CLOCK_HZ = 16e6;      // Hz，ATmega328P 常见 16 MHz 晶振
  var R_OHM = 1000;         // Ω，LED 限流电阻
  var VF_LED = 1.9;         // V，LED 在约 10 mA 下的典型正向压降
  var V_IL_MAX = 0.3 * VCC; // V，输入判为低的电压上限
  var V_IH_MIN = 0.6 * VCC; // V，输入判为高的电压下限

  // 引脚电压：ddr=0 表示输出驱动器断开，引脚处于高阻，电压由外部电路决定
  function pinVoltage(ddr, port) {
    if (!ddr) { return null; }
    return port ? VCC : 0;
  }

  // LED 电流（A）。高阻状态不构成回路。
  function ledCurrent(vPin) {
    if (vPin === null) { return 0; }
    var head = vPin - VF_LED;
    return head > 0 ? head / R_OHM : 0;
  }

  // 保守电流上界：假设电源取容差上限、LED 压降取 0
  function ledCurrentUpperBound() {
    return VCC_MAX / R_OHM;
  }

  function ledPowerUpperBound() {
    return ledCurrentUpperBound() * ledCurrentUpperBound() * R_OHM;
  }

  // delay(ms) 需要多少个时钟周期
  function cyclesForDelay(ms) {
    return ms / 1000 * CLOCK_HZ;
  }

  // 输入缓冲器把连续电压翻译成一个位。返回 0 / 1 / null（不确定）
  function bufferRead(v) {
    if (v === null || typeof v !== 'number' || isNaN(v)) { return null; }
    if (v <= V_IL_MAX) { return 0; }
    if (v >= V_IH_MIN) { return 1; }
    return null;
  }

  // 按钮 + 上拉组成的引脚电压。pullup=false 且未按下时悬空。
  function buttonPinVoltage(pressed, pullup) {
    if (pressed) { return 0; }
    return pullup ? VCC : null;
  }

  var MODEL = {
    VCC: VCC, VCC_MAX: VCC_MAX, CLOCK_HZ: CLOCK_HZ, R_OHM: R_OHM, VF_LED: VF_LED,
    V_IL_MAX: V_IL_MAX, V_IH_MIN: V_IH_MIN,
    pinVoltage: pinVoltage,
    ledCurrent: ledCurrent,
    ledCurrentUpperBound: ledCurrentUpperBound,
    ledPowerUpperBound: ledPowerUpperBound,
    cyclesForDelay: cyclesForDelay,
    bufferRead: bufferRead,
    buttonPinVoltage: buttonPinVoltage
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = MODEL; }
  if (typeof document === 'undefined') { return; }

  /* ============================================================
     程序：一行代码 = 一次对位的写操作
     ============================================================ */

  var PROGRAM = [
    { code: 'pinMode(13, OUTPUT);',    hint: "Write 1 to DDRB bit 5. PB5 leaves its high-impedance state and the output driver takes over.",
      set: { ddr: 1 }, delayMs: 0 },
    { code: 'digitalWrite(13, HIGH);', hint: "Write 1 to PORTB bit 5. The high-side device turns on and the low side turns off, pulling the pin close to 5 V.",
      set: { port: 1 }, delayMs: 0 },
    { code: 'delay(500);',             hint: "The clock counts 8,000,000 cycles, corresponding to 500 ms.",
      set: {}, delayMs: 500 },
    { code: 'digitalWrite(13, LOW);',  hint: "Write 0 to PORTB bit 5. The low-side device turns on and the high side turns off, pulling the pin to 0 V.",
      set: { port: 0 }, delayMs: 0 },
    { code: 'delay(500);',             hint: "Count another 8,000,000 cycles and return to the start of the loop.",
      set: {}, delayMs: 500 }
  ];

  var PERIOD_MS = 1000;   // 一个亮灭周期

  /* ============================================================
     DOM 工具
     ============================================================ */

  function $(id) { return document.getElementById(id); }

  function fmtV(v) {
    return (v === null || v === undefined) ? "Unknown" : v.toFixed(2) + ' V';
  }

  function fmtmA(a) { return (a * 1000).toFixed(2) + ' mA'; }

  /* ============================================================
     面板 A：输出方向 —— 代码怎样变成电压
     ============================================================ */

  var state = { ddr: 0, port: 0, pc: 0, elapsedMs: 0, timer: null };

  function resetState() {
    stopAuto();
    state = { ddr: 0, port: 0, pc: 0, elapsedMs: 0, timer: null };
    render();
  }

  function stepOnce() {
    var line = PROGRAM[state.pc];
    if (line.set.ddr !== undefined) { state.ddr = line.set.ddr; }
    if (line.set.port !== undefined) { state.port = line.set.port; }
    state.elapsedMs += line.delayMs;
    state.lastIndex = state.pc;
    state.pc = (state.pc + 1) % PROGRAM.length;
    render();
  }

  function toggleAuto() {
    if (state.timer) { stopAuto(); return; }
    state.timer = window.setInterval(function () {
      var prev = state.pc;
      stepOnce();
      // delay 行停留久一点，让“等待”看得见
      if (PROGRAM[prev].delayMs > 0) { /* 保持节奏即可 */ }
    }, 900);
    $('btnAuto').setAttribute('aria-pressed', 'true');
    $('btnAuto').textContent = "Pause";
  }

  function stopAuto() {
    if (state.timer) { window.clearInterval(state.timer); state.timer = null; }
    var b = $('btnAuto');
    if (b) { b.setAttribute('aria-pressed', 'false'); b.textContent = "Run"; }
  }

  function render() {
    var vPin = pinVoltage(state.ddr, state.port);
    var iLed = ledCurrent(vPin);
    var line = PROGRAM[state.pc];

    // 代码层
    var items = document.querySelectorAll('#codeList li');
    for (var i = 0; i < items.length; i++) {
      items[i].setAttribute('data-active', String(i === state.pc));
    }
    $('hint').textContent = line.hint;
    $('codeCurrent').textContent = line.code;
    $('pcLabel').textContent = "Line " + (state.pc + 1) + "";

    // 位层
    $('bitDdr').textContent = String(state.ddr);
    $('bitPort').textContent = String(state.port);
    $('bitDdrRow').setAttribute('data-on', String(state.ddr === 1));
    $('bitPortRow').setAttribute('data-on', String(state.port === 1));

    // 物理层
    $('physVolt').textContent = (vPin === null) ? "Hi-Z" : vPin.toFixed(2) + ' V';
    $('physCurrent').textContent = fmtmA(iLed);
    $('physLed').textContent = iLed > 0 ? "On" : "Off";
    $('physLedDot').setAttribute('data-on', String(iLed > 0));

    // 结构图
    $('ffBit').textContent = String(state.port);
    $('upperState').textContent = (state.ddr && state.port) ? "On" : "Off";
    $('lowerState').textContent = (state.ddr && !state.port) ? "On" : "Off";
    $('upper').setAttribute('data-on', String(state.ddr === 1 && state.port === 1));
    $('lower').setAttribute('data-on', String(state.ddr === 1 && state.port === 0));
    $('pinLabel').textContent = (vPin === null) ? "Hi-Z" : vPin.toFixed(2) + ' V';
    $('ledGlyph').setAttribute('data-on', String(iLed > 0));
    $('timeLabel').textContent = (state.elapsedMs / 1000).toFixed(1) + ' s';

    drawScope(vPin, state.elapsedMs);
  }

  /* ---------- 波形：代码里的数字怎样变成真实时间 ---------- */

  function drawScope(vPin, elapsedMs) {
    var c = $('scope');
    if (!c) { return; }
    var dpr = window.devicePixelRatio || 1;
    var w = c.clientWidth || 600;
    var h = 150;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    var g = c.getContext('2d');
    if (!g) { return; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    var padL = 42, padR = 14, padT = 16, padB = 26;
    var x0 = padL, x1 = w - padR, y0 = padT, y1 = h - padB;
    var css = getComputedStyle(document.documentElement);
    var line = css.getPropertyValue('--line').trim() || '#d5dfe7';
    var muted = css.getPropertyValue('--muted').trim() || '#596a78';
    var out = css.getPropertyValue('--out').trim() || '#287eac';

    function xOf(t) { return x0 + (t / PERIOD_MS) * (x1 - x0); }
    function yOf(v) { return y1 - (v / VCC) * (y1 - y0); }

    g.strokeStyle = line; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x0, y1); g.lineTo(x1, y1);
    g.moveTo(x0, y0); g.lineTo(x0, y1);
    g.stroke();

    g.fillStyle = muted; g.font = '11px system-ui, sans-serif';
    g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillText('5 V', x0 - 6, yOf(5));
    g.fillText('0 V', x0 - 6, yOf(0));
    g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText('0', x0, y1 + 6);
    g.fillText('0.5 s', xOf(500), y1 + 6);
    g.fillText('1.0 s', x1, y1 + 6);

    // 目标方波：亮 0.5 s、灭 0.5 s
    g.strokeStyle = line; g.lineWidth = 1.5; g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(xOf(0), yOf(0)); g.lineTo(xOf(0), yOf(5));
    g.lineTo(xOf(500), yOf(5)); g.lineTo(xOf(500), yOf(0));
    g.lineTo(xOf(1000), yOf(0));
    g.stroke();
    g.setLineDash([]);

    // 已走过的部分用实线
    var t = elapsedMs % PERIOD_MS;
    var v = (vPin === null) ? 0 : vPin;
    g.strokeStyle = out; g.lineWidth = 2;
    g.beginPath();
    var segs = t <= 500 ? [[0, 5], [t, 5]] : [[0, 5], [500, 5], [500, 0], [t, 0]];
    for (var k = 0; k < segs.length; k++) {
      var p = segs[k];
      if (k === 0) { g.moveTo(xOf(p[0]), yOf(p[1])); } else { g.lineTo(xOf(p[0]), yOf(p[1])); }
    }
    g.stroke();

    // 当前时刻游标
    g.strokeStyle = muted; g.lineWidth = 1;
    g.beginPath(); g.moveTo(xOf(t), y0); g.lineTo(xOf(t), y1); g.stroke();
    g.fillStyle = out;
    g.beginPath(); g.arc(xOf(t), yOf(v), 3.5, 0, Math.PI * 2); g.fill();

    g.fillStyle = muted; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText("Dashed = target · Solid = executed", x0, 2);
  }

  /* ============================================================
     面板 B：输入方向 —— 电压怎样变成代码里的分支
     ============================================================ */

  var input = { pressed: false, pullup: true, manual: false, manualV: 2.2 };

  function renderInput() {
    var vPin, zone;
    if (input.manual) {
      vPin = input.manualV;
      zone = (vPin <= V_IL_MAX) ? 'low' : (vPin >= V_IH_MIN ? 'high' : 'unsure');
    } else {
      vPin = buttonPinVoltage(input.pressed, input.pullup);
      zone = (vPin === null) ? 'float' : (vPin === 0 ? 'low' : 'high');
    }
    var bit = bufferRead(vPin);

    $('vinValue').textContent = (vPin === null) ? "Floating · Unknown" : vPin.toFixed(2) + ' V';
    $('vinBit').textContent = (bit === null) ? "Unknown" : String(bit);
    $('vinBit').setAttribute('data-bit', (bit === null) ? 'x' : String(bit));
    $('pindBit').textContent = (bit === null) ? "Unknown" : String(bit);

    var branch = (bit === 0) ? "digitalRead(2) == LOW is true → LED on"
               : (bit === 1) ? "digitalRead(2) == LOW is false → LED stays off"
               : "The reading is uncertain. Give the pin a defined voltage before relying on it.";
    $('branch').textContent = branch;

    var zoneText = zone === 'low' ? "Low (≤ " + V_IL_MAX.toFixed(1) + " V)"
                 : zone === 'high' ? "High (≥ " + V_IH_MIN.toFixed(1) + " V)"
                 : zone === 'float' ? "Floating input with no defined voltage"
                 : "Uncertain region. The chip may read 0 or 1";
    $('vinZone').textContent = zoneText;

    $('btnPress').setAttribute('aria-pressed', String(input.pressed));
    $('btnPress').textContent = input.pressed ? "Release button" : "Press button";
    $('pullupState').textContent = input.pullup ? "On" : "Off";
    $('btnPress').disabled = input.manual;
    $('pullupToggle').disabled = input.manual;
    $('btnManual').setAttribute('aria-pressed', String(input.manual));
    $('btnManual').textContent = input.manual ? "Use button" : "Use voltage slider";
    $('vinRangeWrap').hidden = !input.manual;
  }

  /* ============================================================
     初始化
     ============================================================ */

  function buildCodeList() {
    var ol = $('codeList');
    ol.innerHTML = '';
    for (var i = 0; i < PROGRAM.length; i++) {
      var li = document.createElement('li');
      var code = document.createElement('code');
      code.textContent = PROGRAM[i].code;
      li.appendChild(code);
      ol.appendChild(li);
    }
  }

  function bind() {
    $('btnStep').addEventListener('click', function () { stopAuto(); stepOnce(); });
    $('btnAuto').addEventListener('click', toggleAuto);
    $('btnReset').addEventListener('click', resetState);

    $('btnPress').addEventListener('click', function () {
      input.pressed = !input.pressed;
      renderInput();
    });
    $('pullupToggle').addEventListener('click', function () {
      input.pullup = !input.pullup;
      renderInput();
    });
    $('btnManual').addEventListener('click', function () {
      input.manual = !input.manual;
      renderInput();
    });
    $('vinRange').addEventListener('input', function (e) {
      input.manualV = Number(e.target.value);
      $('vinRangeValue').textContent = input.manualV.toFixed(1) + ' V';
      renderInput();
    });

    window.addEventListener('resize', function () { drawScope(pinVoltage(state.ddr, state.port), state.elapsedMs); });

    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') { return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); stopAuto(); stepOnce(); }
    });
  }

  function init() {
    buildCodeList();
    bind();
    $('vinRangeValue').textContent = input.manualV.toFixed(1) + ' V';
    $('cyclesLabel').textContent = cyclesForDelay(500).toLocaleString('en-US');
    $('boundsLabel').textContent =
      "Typical " + fmtmA(ledCurrent(VCC)) + ", upper bound " + fmtmA(ledCurrentUpperBound()) +
      ", resistor power bound " + ledPowerUpperBound().toFixed(4) + ' W';
    render();
    renderInput();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
