const $ = id => document.getElementById(id);
const canvas = $("canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const toolButtons = document.querySelectorAll("[data-tool]");
let tool = "pencil", drawing = false, start, last, snapshot;
const undoStack = [], redoStack = [];

// The white background is painted so saved PNGs are not transparent.
function paintWhite() { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
const grab = () => ctx.getImageData(0, 0, canvas.width, canvas.height);

function updateButtons() {
  $("undo").disabled = !undoStack.length;
  $("redo").disabled = !redoStack.length;
}
function remember() {
  undoStack.push(grab());
  if (undoStack.length > 30) undoStack.shift();
  redoStack.length = 0;
  updateButtons();
}
function step(from, to) {
  if (drawing || !from.length) return;
  to.push(grab());
  ctx.putImageData(from.pop(), 0, 0);
  updateButtons();
}

// Convert screen coordinates to canvas pixels (the canvas is scaled by CSS).
function position(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * canvas.width / r.width,
           y: (e.clientY - r.top) * canvas.height / r.height };
}
function setStyle() {
  const size = Number($("size").value);
  const color = tool === "eraser" ? "#ffffff" : $("color").value;
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = tool === "pencil" ? size : tool === "brush" ? size * 2 : size;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = tool === "brush" ? size : 0;
}
function segment(a, b) {
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function shape(a, b) {
  if (tool === "line") return segment(a, b);
  ctx.beginPath();
  if (tool === "rect") ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y);
  else ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2,
    Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
  if ($("filled").checked) ctx.fill();
  ctx.stroke();
}

// Stack-based flood fill with a small tolerance for soft edges.
function floodFill(p) {
  const img = grab(), d = img.data, w = canvas.width, h = canvas.height;
  const first = (Math.floor(p.y) * w + Math.floor(p.x)) * 4;
  const target = [d[first], d[first + 1], d[first + 2]];
  const hex = $("color").value;
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const seen = new Uint8Array(w * h);
  const stack = [first / 4];
  while (stack.length) {
    const n = stack.pop(), i = n * 4;
    if (seen[n] || target.some((v, k) => Math.abs(d[i + k] - v) > 40)) continue;
    seen[n] = 1;
    [d[i], d[i + 1], d[i + 2], d[i + 3]] = [...rgb, 255];
    const x = n % w;
    if (x > 0) stack.push(n - 1);
    if (x < w - 1) stack.push(n + 1);
    if (n >= w) stack.push(n - w);
    if (n < w * (h - 1)) stack.push(n + w);
  }
  ctx.putImageData(img, 0, 0);
}

canvas.addEventListener("pointerdown", e => {
  if (e.button !== 0 || drawing) return;
  const p = position(e);
  if (p.x < 0 || p.y < 0 || p.x >= canvas.width || p.y >= canvas.height) return;
  remember();
  if (tool === "fill") return floodFill(p);
  canvas.setPointerCapture(e.pointerId);
  drawing = true;
  start = last = p;
  snapshot = grab();
  setStyle();
  if (["pencil", "brush", "eraser"].includes(tool)) segment(p, p);
});
canvas.addEventListener("pointermove", e => {
  if (!drawing) return;
  const p = position(e);
  if (["line", "rect", "circle"].includes(tool)) {
    ctx.putImageData(snapshot, 0, 0); // live preview
    shape(start, p);
  } else segment(last, p);
  last = p;
});
["pointerup", "pointercancel"].forEach(type =>
  canvas.addEventListener(type, () => { drawing = false; ctx.shadowBlur = 0; }));

function selectTool(name) {
  tool = name;
  toolButtons.forEach(b => b.classList.toggle("active", b.dataset.tool === name));
}
toolButtons.forEach(b => b.onclick = () => selectTool(b.dataset.tool));

["#000000", "#ffffff", "#e63946", "#f4a261", "#ffd60a",
 "#2a9d8f", "#3a86ff", "#1d3557", "#8338ec", "#8d5524"].forEach(c => {
  const b = document.createElement("button");
  b.style.background = c;
  b.setAttribute("aria-label", "Color " + c);
  b.onclick = () => $("color").value = c;
  $("swatches").appendChild(b);
});

$("size").oninput = e => $("sizeOut").value = e.target.value;
$("undo").onclick = () => step(undoStack, redoStack);
$("redo").onclick = () => step(redoStack, undoStack);
$("clear").onclick = () => { remember(); paintWhite(); };
function save() {
  const link = document.createElement("a");
  link.download = "drawing.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}
$("save").onclick = save;

document.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k === "z") step(undoStack, redoStack);
    else if (k === "y") step(redoStack, undoStack);
    else if (k === "s") save();
    else return;
    e.preventDefault();
  } else {
    const map = { p: "pencil", b: "brush", e: "eraser", l: "line", r: "rect", c: "circle", f: "fill" };
    if (map[k]) selectTool(map[k]);
  }
});

paintWhite();
updateButtons();
