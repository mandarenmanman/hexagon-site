(function () {
  'use strict';

  /* ============================================================
     纯模型：反相器的传递曲线、增益与级联再生
     可在 Node 中单独 require 验证，不依赖 DOM
     ============================================================ */

  var VCC = 5.0;    // V，供电
  var VM = VCC / 2; // V，转换点（对称设计下约在供电中点）
  var VS = 0.25;    // V，转换区宽度参数

  // 反相器传递曲线。输入 0 V 得约 5 V，输入 5 V 得约 0 V，中间平滑过渡。
  function inverter(v) {
    return VM * (1 - Math.tanh((v - VM) / VS));
  }

  // 曲线在该点的斜率，也就是小信号增益。负号表示反相。
  function gain(v) {
    var s = 1 / Math.cosh((v - VM) / VS);
    return -(VM / VS) * s * s;
  }

  // 增益绝对值大于 1 的区间。这一段才是「把小变化放大成大变化」的地方。
  function gainRegion() {
    var u = Math.acosh(Math.sqrt(VM / VS));
    return [VM - u * VS, VM + u * VS];
  }

  // 串 n 级反相器
  function cascade(v, n) {
    var out = v;
    for (var i = 0; i < n; i++) { out = inverter(out); }
    return out;
  }

  // 确定性的「噪声」：两个不成整数倍的频率叠加，便于复现和核对
  function noise(t) {
    return 0.6 * Math.sin(2 * Math.PI * 3 * t) + 0.4 * Math.sin(2 * Math.PI * 4.7 * t);
  }

  function noisyInput(t, center, amp) {
    return center + amp * noise(t);
  }

  // 某一级输出在整个时间窗内的跨度（最大值 − 最小值）
  function stageSpread(center, amp, stage, samples) {
    samples = samples || 400;
    var lo = Infinity, hi = -Infinity;
    for (var i = 0; i <= samples; i++) {
      var v = cascade(noisyInput(i / samples, center, amp), stage);
      if (v < lo) { lo = v; }
      if (v > hi) { hi = v; }
    }
    return { lo: lo, hi: hi, span: hi - lo };
  }

  // 某一级输出停在「转换区」内的时间占比。
  // 这才是「这个信号有多含糊」的正确度量：切换中的信号跨度本来就会铺满 0～5 V，
  // 关键不是它摆多宽，而是它有多长时间赖在增益区里没做决定。
  function timeInRegion(center, amp, stage, samples) {
    samples = samples || 2000;
    var R = gainRegion();
    var inside = 0, total = 0;
    for (var i = 0; i <= samples; i++) {
      var v = cascade(noisyInput(i / samples, center, amp), stage);
      total++;
      if (v > R[0] && v < R[1]) { inside++; }
    }
    return inside / total;
  }

  // 需要几级才能让「停在转换区内的时间」降到阈值以下。达到不了就返回 null。
  function stagesToCrisp(center, amp, threshold, maxStages) {
    threshold = (threshold === undefined) ? 0.05 : threshold;
    maxStages = maxStages || 6;
    for (var n = 0; n <= maxStages; n++) {
      if (timeInRegion(center, amp, n) < threshold) { return n; }
    }
    return null;
  }

  var MODEL = {
    VCC: VCC, VM: VM, VS: VS,
    inverter: inverter,
    gain: gain,
    gainRegion: gainRegion,
    cascade: cascade,
    noise: noise,
    noisyInput: noisyInput,
    stageSpread: stageSpread,
    timeInRegion: timeInRegion,
    stagesToCrisp: stagesToCrisp
  };

  if (typeof module !== 'undefined' && module.exports) { module.exports = MODEL; }
  if (typeof document === 'undefined') { return; }

  /* ============================================================
     页面
     ============================================================ */

  function $(id) { return document.getElementById(id); }

  function palette() {
    var css = getComputedStyle(document.documentElement);
    var out = {};
    ['text', 'muted', 'line', 'card', 'soft', 'out', 'bit', 'active'].forEach(function (k) {
      out[k] = css.getPropertyValue('--' + k).trim();
    });
    return out;
  }

  function prep(id, h) {
    var el = $(id);
    var dpr = window.devicePixelRatio || 1;
    var w = el.clientWidth || 600;
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
    }
    var g = el.getContext('2d');
    if (!g) { return null; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h };
  }

  /* ---------- 面板 A：传递曲线 ---------- */

  var stateA = { vin: 2.2 };

  function drawCurve() {
    var c = prep('curve', 260);
    if (!c) { return; }
    var g = c.g, w = c.w, h = c.h, p = palette();
    var padL = 46, padR = 16, padT = 22, padB = 34;
    var x0 = padL, x1 = w - padR, y0 = padT, y1 = h - padB;
    var X = function (v) { return x0 + (v / VCC) * (x1 - x0); };
    var Y = function (v) { return y1 - (v / VCC) * (y1 - y0); };

    var region = gainRegion();

    // 转换区底色
    g.fillStyle = p.soft;
    g.fillRect(X(region[0]), y0, X(region[1]) - X(region[0]), y1 - y0);

    // 网格与坐标
    g.strokeStyle = p.line; g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x0, y1); g.lineTo(x1, y1);
    g.moveTo(x0, y0); g.lineTo(x0, y1);
    g.stroke();
    g.fillStyle = p.muted; g.font = '11px system-ui, sans-serif';
    g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillText('5 V', x0 - 6, Y(5));
    g.fillText('0 V', x0 - 6, Y(0));
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (var t = 0; t <= 5; t++) { g.fillText(t + '', X(t), y1 + 6); }
    g.fillText("Input voltage / V", (x0 + x1) / 2, y1 + 20);
    g.save();
    g.translate(13, (y0 + y1) / 2); g.rotate(-Math.PI / 2);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText("Output voltage / V", 0, 0);
    g.restore();

    // 转换区标注
    g.fillStyle = p.muted; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText("Transition " + region[0].toFixed(2) + "–" + region[1].toFixed(2) + ' V', X(VM), y0 + 2);

    // 传递曲线
    g.strokeStyle = p.out; g.lineWidth = 2.2;
    g.beginPath();
    for (var i = 0; i <= 400; i++) {
      var v = i / 400 * VCC;
      var y = Y(inverter(v));
      if (i === 0) { g.moveTo(X(v), y); } else { g.lineTo(X(v), y); }
    }
    g.stroke();

    // 1:1 参考线
    g.strokeStyle = p.line; g.lineWidth = 1; g.setLineDash([4, 4]);
    g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(VCC), Y(VCC)); g.stroke();
    g.setLineDash([]);

    // 当前点与其切线
    var vOut = inverter(stateA.vin);
    var slope = gain(stateA.vin);
    g.strokeStyle = p.bit; g.lineWidth = 1.4; g.setLineDash([3, 3]);
    g.beginPath();
    var dv = 1.2;
    g.moveTo(X(stateA.vin - dv), Y(vOut - slope * dv));
    g.lineTo(X(stateA.vin + dv), Y(vOut + slope * dv));
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = p.bit;
    g.beginPath(); g.arc(X(stateA.vin), Y(vOut), 4.5, 0, Math.PI * 2); g.fill();

    // 竖线指示输入位置
    g.strokeStyle = p.muted; g.lineWidth = 1;
    g.beginPath(); g.moveTo(X(stateA.vin), y0); g.lineTo(X(stateA.vin), y1); g.stroke();

    g.fillStyle = p.muted; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText("Dashed = 1:1 · Slope = gain", x0, 2);
  }

  function renderA() {
    var vOut = inverter(stateA.vin);
    var slope = gain(stateA.vin);
    var region = gainRegion();
    var inRegion = stateA.vin > region[0] && stateA.vin < region[1];

    $('aVin').textContent = stateA.vin.toFixed(2) + ' V';
    $('aVin2').textContent = stateA.vin.toFixed(2) + ' V';
    $('aVout').textContent = vOut.toFixed(2) + ' V';
    $('aGain').textContent = slope.toFixed(1) + "×";
    $('aZone').textContent = inRegion ? "Transition region. The magnitude of gain exceeds 1 and the output is sensitive to small changes."
      : (stateA.vin < region[0] ? "Left plateau. The output remains near 5 V."
        : "Right plateau. The output remains near 0 V.");
    $('aZone').setAttribute('data-zone', inRegion ? 'steep' : 'flat');
    // 位由「输出」决定，而不是由输入决定；输出落在转换区内就没有确定的位。
    $('aBit').textContent = vOut > region[1] ? '1' : (vOut < region[0] ? '0' : "Unknown");
    drawCurve();
  }

  /* ---------- 面板 B：级联再生 ---------- */

  var stateB = { center: 2.5, amp: 0.30, stages: 2 };

  var STAGE_LABEL = ["Input", "Stage 1", "Stage 2", "Stage 3", "Stage 4"];

  function drawCascade() {
    var rows = 4;
    var c = prep('cascade', 40 + rows * 64);
    if (!c) { return; }
    var g = c.g, w = c.w, p = palette();
    var padL = 78, padR = 16, padT = 30;
    var rowH = 64, plotH = 42;
    var x0 = padL, x1 = w - padR;

    g.font = '11px system-ui, sans-serif';
    g.fillStyle = p.muted; g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText("The same signal through each stage", x0, 4);

    for (var r = 0; r < rows; r++) {
      var top = padT + r * rowH;
      var base = top + plotH;
      var Y = function (v) { return base - (v / VCC) * plotH; };

      // 该级的上下参考
      g.strokeStyle = p.line; g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x0, Y(0)); g.lineTo(x1, Y(0));
      g.moveTo(x0, Y(VCC)); g.lineTo(x1, Y(VCC));
      g.stroke();

      g.fillStyle = p.muted; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillText(STAGE_LABEL[r], x0 - 8, (top + base) / 2);

      // 波形
      g.strokeStyle = r === 0 ? p.bit : (r >= 2 ? p.active : p.out);
      g.lineWidth = r === 0 ? 1.6 : 2;
      g.beginPath();
      for (var i = 0; i <= 400; i++) {
        var t = i / 400;
        var v = cascade(noisyInput(t, stateB.center, stateB.amp), r);
        var x = x0 + t * (x1 - x0);
        if (i === 0) { g.moveTo(x, Y(v)); } else { g.lineTo(x, Y(v)); }
      }
      g.stroke();

      // 跨度
      var sp = stageSpread(stateB.center, stateB.amp, r);
      g.fillStyle = p.muted; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText("Span " + sp.span.toFixed(2) + ' V', x1 - 74, top + 6);
    }
  }

  function renderB() {
    $('bCenter').textContent = stateB.center.toFixed(2) + ' V';
    $('bAmp').textContent = stateB.amp.toFixed(2) + ' V';
    $('bStages').textContent = String(stateB.stages);

    var sp = stageSpread(stateB.center, stateB.amp, stateB.stages);
    var frac = timeInRegion(stateB.center, stateB.amp, stateB.stages);
    var settled = frac < 0.05;

    $('bSpan').textContent = sp.span.toFixed(2) + ' V';
    $('bInside').textContent = (frac * 100).toFixed(1) + ' %';
    $('bInside').setAttribute('data-settled', String(settled));
    $('bSettled').textContent = settled ? "Sharp" : "In transition";

    var need = stagesToCrisp(stateB.center, stateB.amp);
    var verdict;
    if (stateB.amp < 0.005 && stateB.center === VM) {
      verdict = "With the input fixed at the switching point, the ideal output stays at the midpoint. The slope magnitude is greatest here, but there is no change to amplify. A real floating pin behaves differently.";
    } else if (need === null) {
      verdict = "More stages are needed. The input is close to the switching point and varies so little that the available gain has yet to bring the signal to either plateau.";
    } else if (need === 0) {
      verdict = "The input is far enough from the transition region to give a clear reading before the first inverter. Pull-up and pull-down resistors help achieve this.";
    } else {
      verdict = "Stages needed to sharpen the signal — " + need + ". Viewing stage " + stateB.stages + "" +
        (settled ? ". The signal is sharp." : ". The signal is still in transition.");
    }
    $('bVerdict').textContent = verdict;

    for (var n = 0; n <= 3; n++) {
      var b = $('stage' + n);
      if (b) { b.setAttribute('aria-pressed', String(n === stateB.stages)); }
    }
    drawCascade();
  }

  /* ---------- 初始化 ---------- */

  function bind() {
    $('aRange').addEventListener('input', function (e) {
      stateA.vin = Number(e.target.value);
      renderA();
    });
    $('bCenterRange').addEventListener('input', function (e) {
      stateB.center = Number(e.target.value);
      renderB();
    });
    $('bAmpRange').addEventListener('input', function (e) {
      stateB.amp = Number(e.target.value);
      renderB();
    });
    for (var n = 0; n <= 3; n++) {
      (function (k) {
        $('stage' + k).addEventListener('click', function () {
          stateB.stages = k;
          renderB();
        });
      })(n);
    }
    window.addEventListener('resize', function () { drawCurve(); drawCascade(); });
  }

  function init() {
    bind();
    var region = gainRegion();
    $('regionLabel').textContent = region[0].toFixed(2) + "–" + region[1].toFixed(2) + ' V';
    $('peakGainLabel').textContent = Math.abs(gain(VM)).toFixed(1) + "×";
    $('vsLabel').textContent = VS.toFixed(2) + ' V';
    renderA();
    renderB();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
