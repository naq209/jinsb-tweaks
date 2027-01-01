// PianoPad for jinsb, iOS 27: the passcode on the Lock Screen is played on a piano.
//
// The ten white keys are the ten digits: 1 is Do, 2 is Re, and so on up to 0, the high Mi. So every passcode has a tune. The
// black keys only sound, for a fuller tune or to mislead whoever looks on. A button changes to the number pad of iOS and back.
//
// Nothing about the passcode changes. The number pad of iOS stays where it is, unseen, and a key of the piano presses the
// button of its digit there: iOS takes the digit, checks the passcode and counts the wrong ones, as always. After a restart
// there is only the number pad until jinsb injects.
//
// Or the piano has a password of its own: a tune of up to 30 notes from the settings, whatever the passcode is. Only then this
// script has to know the passcode, see "a password of its own"; without such a tune it never asks what has been entered.
//
// GPL-3.0. After two tweaks for older iPhones: Piano Passcode (2013) and PianoPass by SparkDev (2019). No code or sound of
// theirs is in here: the notes are worked out below. How touches reach a script follows Edge Launcher by Jond_ie
// (https://github.com/Jond-ie/jinsb-repo, GPL-3.0).
const VERSION = "0.2", SOUND = 1;                              // SOUND goes up when the notes are worked out in another way
const TARGET = "SBFloatingDockController", ACTION = "handlePresentFloatingDockHoverGesture:", NAME = "pianopad.";     // takes our gestures; the object is never set up
const LOCK = "SBUIPasscodeLockViewWithKeypad", PAD = "SBUIPasscodeLockNumberPad";
const DOWN = "passcodeLockNumberPad:keyDown:", UP = "passcodeLockNumberPad:keyUp:", OFF = "passcodeLockNumberPad:keyCancelled:";
const DIGITS = "1234567890", STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16], NAMES = ["Đô", "Rê", "Mi", "Fa", "Sol", "La", "Si", "Đô", "Rê", "Mi"];
const BLACK = [[0, 1, -0.1], [1, 3, 0.1], [3, 6, -0.13], [4, 8, 0], [5, 10, 0.13], [7, 13, -0.1], [8, 15, 0.1]];      // after which white key, semitones above the first, how far from the middle
const CODES = new Map([...STEPS.map((s, i) => [DIGITS[i], s]), ...BLACK.map(b => [DIGITS[b[0]] + "#", b[1]])]);      // as a tune is written: 1 to 0 the white keys, 1# the black one after 1
const SIGNS = new Map([...CODES].map(([c, s]) => [s, c]));
const LEAST = 4, MOST = 30, CHANCES = 5;                      // notes of a tune; and how often it may be wrong until the phone is opened in another way
const BASE = { "Trầm": 48, "Vừa": 60, "Cao": 72 };            // the note of the first key
const SHADE_W = "iVBORw0KGgoAAAANSUhEUgAAAAEAAACgCAYAAADNVQbCAAAAO0lEQVR42u3IoQ2AQBBFwckPdICgBGqh/2pYEnCLw5078zJ5tv04gwquVv2+Cu5A8LTMN/DNjMzaWT69chkeqvAnLIAAAAAASUVORK5CYII=";
const SHADE_B = "iVBORw0KGgoAAAANSUhEUgAAAAEAAACACAYAAADK+QP0AAAANUlEQVR42mP4//8/BxMDAwMDnGAcHNzB5JZRp0EJHQSX4f///5JMDAwM/5gYGBj+oxJEiwEAaBwUVrki5GoAAAAASUVORK5CYII=";
const PLAIN = [1, 0, 0, 1, 0, 0], LOW = [1, 0, 0, 1, 0, 26];

const make = name => cls(name).alloc();
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const ask = (obj, sel) => has(obj, sel) ? obj.call(sel) : null;
const paint = (r, g, b, a) => cls("UIColor").call("colorWithRed:green:blue:alpha:", r / 255, g / 255, b / 255, a === undefined ? 1 : a);
const clamp = (v, low, high) => Math.min(Math.max(v, low), Math.max(low, high));
const key = obj => String(obj.hash());
const kind = obj => String(obj.call("class"));
const listed = value => Array.isArray(value) ? value : [];
const resident = typeof callback === "function";              // jinsb 2.4.0 and later: the script lives in SpringBoard

let on = true, ui = null, failed = "";
let now = null;                                               // the passcode view that is on the screen, see find()
let last = true, trying = false;                              // the piano, or the number pad: what was used last; only trying it out
let changes = 0, way = 0;                                     // how often what has been entered has changed, and how iOS is given a digit

// ---- motion ----
let job = null, ran = false, block = null;
const jobs = change => { job = change; ran = false; if (!block) block = callback(() => { ran = true; if (job) job(); }); return block; };
function plainly(seconds, delay, change) {                    // without a block, for an older jinsb
  const view = cls("UIView");
  view.call("beginAnimations:context:", null, null);
  try {
    view.call("setAnimationDuration:", seconds);
    view.call("setAnimationDelay:", delay);
    view.call("setAnimationCurve:", 2);
    view.call("setAnimationBeginsFromCurrentState:", true);
    change();
  } finally { view.call("commitAnimations"); }
}
function animate(sel, seconds, delay, args, change) {
  if (resident && has(cls("UIView"), sel)) {
    try { cls("UIView").call(sel, ...args(jobs(change))); } catch (e) { log("PianoPad: no animation:", String(e)); }
    job = null;
    if (ran) return;
  }
  plainly(seconds, delay, change);
}
const spring = (response, damping, change) => animate("animateWithSpringDuration:bounce:initialSpringVelocity:delay:options:animations:completion:", response * 0.8, 0, b => [response, 1 - damping, 0, 0, 6, b, null], change);
const fade = (seconds, change) => animate("animateWithDuration:delay:options:animations:completion:", seconds, 0, b => [seconds, 0, 6, b, null], change);

// ---- the notes ----
// A string that is struck sounds in many partials at once, the upper ones a little too high and gone sooner. Each is a wave that
// dies away; the lower ones come from two strings that are not quite in tune, which gives the slow beat of a piano.
const RATE = 22050, LASTS = 1.6;
function tone(note) {
  const { sin, cos, exp, sqrt, pow, abs, PI } = Math;
  let N = Math.floor(RATE * LASTS);
  N += 2 - N % 3;                                             // so that the file goes into base64 without a rest
  const out = new Float64Array(N), f = 440 * pow(2, (note - 69) / 12), q = f / 261.63, stiff = 0.0004 * pow(q, 1.5);
  for (let k = 1; k <= 16; k++) {
    const h = k * f * sqrt(1 + stiff * k * k);
    if (h > RATE * 0.42) break;
    const loud = (abs(sin(PI * k * 0.118)) + 0.03) * pow(k, -1.1) * exp(-0.16 * (k - 1) * pow(q, 0.35)), fades = 0.62 / pow(q, 0.45) / (1 + 0.3 * (k - 1));
    for (const [part, seconds, off] of k < 5 ? [[0.7, fades, -0.25 * k], [0.3, fades * 4, 0.25 * k]] : [[1, fades, 0]]) {
      const w = 2 * PI * (h + off) / RATE, r = exp(-1 / (seconds * RATE)), a = 2 * r * cos(w), b = r * r;
      let y0 = 0, y1 = loud * part * r * sin(w);
      for (let n = 1; n < N; n++) { out[n] += y1; const y = a * y1 - b * y0; y0 = y1; y1 = y; }
    }
  }
  const felt = Math.floor(RATE * 0.05), end = Math.floor(RATE * 0.35), slope = 1 / (RATE * 0.0012), knock = 1 / (RATE * 0.007);
  let seed = 7 + note, low = 0, top = 0;
  for (let n = 0; n < felt; n++) {                            // the hammer: soft, with a little noise
    seed = seed * 16807 % 2147483647;
    low += 0.28 * (seed / 1073741823.5 - 1 - low);
    out[n] = (out[n] + 0.2 * low * exp(-n * knock)) * (1 - exp(-n * slope));
  }
  const d1 = Math.floor(RATE * 0.0231), d2 = Math.floor(RATE * 0.0373), d3 = Math.floor(RATE * 0.0517);
  for (let n = N - 1; n >= d3; n--) out[n] += 0.15 * out[n - d1] + 0.11 * out[n - d2] + 0.08 * out[n - d3];                // a small room
  for (let n = 0; n < end; n++) out[N - 1 - n] *= n / end;
  for (let n = 0; n < N; n++) { const v = abs(out[n]); if (v > top) top = v; }
  for (let n = 0; n < N; n++) out[n] *= 0.8 / top;
  return out;
}
const PAIRS = [];
function wave(note) {                                         // the note as a WAV file, in base64
  const out = tone(note), N = out.length, size = 44 + 2 * N, bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  [0x46464952, size - 8, 0x45564157, 0x20746d66, 16, 0x10001, RATE, RATE * 2, 0x100002, 0x61746164, 2 * N].forEach((v, i) => view.setUint32(4 * i, v, true));      // RIFF, WAVE, fmt, data
  for (let n = 0, at = 44; n < N; n++, at += 2) { const v = Math.round(out[n] * 32767); bytes[at] = v & 255; bytes[at + 1] = v >> 8 & 255; }
  if (!PAIRS.length) { const s = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; for (const a of s) for (const b of s) PAIRS.push(a + b); }
  const pairs = PAIRS, parts = [];
  for (let at = 0; at < size;) {
    let s = "";
    for (const end = Math.min(size, at + 6144); at < end; at += 3) { const v = bytes[at] << 16 | bytes[at + 1] << 8 | bytes[at + 2]; s += pairs[v >> 12] + pairs[v & 4095]; }
    parts.push(s);
  }
  return parts.join("");
}
const sounds = new Map();                                     // note -> { url, ids, turn }
const first = () => BASE[pref("octave")] || BASE["Vừa"];
function tune() {                                             // the seventeen notes one after the other, so that the phone never waits for them
  const base = first(), notes = [...STEPS, ...BLACK.map(b => b[1])].map(s => base + s).filter(n => !sounds.has(n));
  const step = () => guarded("sound", () => {
    const note = notes.shift();
    if (note === undefined) return void (ui || build());      // and the keys, long before they are needed
    after(0.07, step);
    if (sounds.has(note)) return;
    const files = cls("NSFileManager").defaultManager(), url = files.temporaryDirectory().call("URLByAppendingPathComponent:", "pianopad-" + SOUND + "-" + note + ".wav");
    if (!files.fileExistsAtPath_(url.path())) {
      const data = make("NSData").call("initWithBase64EncodedString:options:", wave(note), 0);
      if (!data || !data.call("writeToURL:atomically:", url, true)) throw new Error("a note could not be written");
    }
    const sound = { url, ids: [], keep: [], turn: 0 };
    if (cls("TLSystemSound")) for (let i = 0; i < 2; i++) {   // two of each, for the same key twice in a row
      const s = make("TLSystemSound").call("initWithSoundFileURL:soundID:requiresLongFormPlayback:", url, 0, false);
      ask(s, "beginRequiringUnderlyingSoundLoaded");
      sound.keep.push(s);
      sound.ids.push(Number(s.soundID()) || 0);
    }
    sounds.set(note, sound);
  });
  step();
}
// As a sound of the system it mixes with music, follows the volume of the ringer, and is silent when the phone is.
const VOICES = [
  s => s.ids[s.turn] && cls("SBUISound") ? !!cls("SBSoundController").sharedInstance().call("playSoundWithDefaultEnvironment:", make("SBUISound").call("initWithSystemSoundID:behavior:vibrationPattern:", s.ids[s.turn], 0, null)) : false,
  s => { const d = cls("UIDevice").currentDevice(); if (!s.ids[s.turn] || !has(d, "_playSystemSound:")) return false; d.call("_playSystemSound:", s.ids[s.turn]); return true; },
  s => {
    if (!cls("AVAudioPlayer")) return false;
    if (!s.players) { cls("AVAudioSession").sharedInstance().call("setCategory:error:", "AVAudioSessionCategoryAmbient", null); s.players = [0, 1].map(() => make("AVAudioPlayer").call("initWithContentsOfURL:error:", s.url, null)); }
    const p = s.players[s.turn];
    if (!p) return false;
    p.setCurrentTime_(0);
    return !!p.play();
  },
];
let voice = 0;
function sound(note) {
  const s = sounds.get(note), chosen = ["Cách 1", "Cách 2", "Cách 3"].indexOf(pref("voice"));
  if (!s || !pref("sound")) return;
  s.turn ^= 1;
  if (chosen >= 0) return void VOICES[chosen](s);
  for (; voice < VOICES.length; voice++) {
    try { if (VOICES[voice](s)) return; } catch (e) { log("PianoPad: sound", voice + 1, String(e)); }
    log("PianoPad: sound", voice + 1, "is not possible here");
  }
}
let knock = null;
function tick() {
  if (!pref("haptic")) return;
  if (!knock) knock = make("UIImpactFeedbackGenerator").call("initWithStyle:", 0);
  knock.impactOccurred();
}

// ---- the piano ----
const box = frame => make("UIView").initWithFrame_(frame || [0, 0, 10, 10]);
const picture = base64 => cls("UIImage").call("imageWithData:", make("NSData").call("initWithBase64EncodedString:options:", base64, 0));
function round(view, radius, corners) { const l = view.layer(); l.setCornerRadius_(radius); l.setCornerCurve_("continuous"); if (corners) l.setMaskedCorners_(corners); }
function glass(radius) {                                      // Liquid Glass, or the blur of earlier systems
  const g = cls("UIGlassEffect"), view = make("UIVisualEffectView").initWithEffect_(g ? g.call("effectWithStyle:", 0) : cls("UIBlurEffect").call("effectWithStyle:", 17));
  const c = cls("UICornerConfiguration"), fixed = cls("UICornerRadius");
  if (g && has(view, "setCornerConfiguration:") && has(c, "configurationWithRadius:") && has(fixed, "fixedRadius:")) view.setCornerConfiguration_(c.call("configurationWithRadius:", fixed.call("fixedRadius:", radius)));
  else { view.setClipsToBounds_(true); round(view, radius); }
  return view;
}
function symbol(name, size) {
  const v = make("UIImageView").initWithImage_(cls("UIImage").call("systemImageNamed:withConfiguration:", name, cls("UIImageSymbolConfiguration").call("configurationWithPointSize:weight:", size, 5)));
  v.setContentMode_(4);
  v.setTintColor_(paint(255, 255, 255));
  return v;
}
function text(size, weight, tint) {
  const l = make("UILabel").initWithFrame_([0, 0, 10, 10]);
  l.setFont_(cls("UIFont").call("systemFontOfSize:weight:", size, weight));
  l.setTextColor_(tint);
  l.setTextAlignment_(1);
  return l;
}
function gesture(type, name, view) {
  const g = make(type).call("initWithTarget:action:", ui.target, ACTION);
  g.setName_(NAME + name);
  view.addGestureRecognizer_(g);
  return g;
}
function word(size, weight, tint) {                           // text above the piano or over the whole window: as small as it has to be
  const l = text(size, weight, tint);
  l.setAdjustsFontSizeToFitWidth_(true);
  l.setMinimumScaleFactor_(0.5);
  return l;
}
function keyView(note, digit, shade) {
  const k = { note, digit, view: box(), lit: box(), shade: make("UIImageView").initWithImage_(shade) };
  k.view.setClipsToBounds_(true);
  k.shade.setContentMode_(0);
  k.lit.setAlpha_(0);
  const dark = digit === null;
  k.view.setBackgroundColor_(dark ? paint(24, 25, 30) : paint(250, 251, 254, 0.94));
  k.lit.setBackgroundColor_(dark ? paint(120, 170, 255, 0.55) : paint(64, 132, 255, 0.34));
  if (has(k.lit.layer(), "setDisableUpdateMask:")) k.lit.layer().setDisableUpdateMask_(18);                // a recording of the screen does not show which key it was, as with iOS's own
  [k.shade, k.lit].forEach(v => { v.setUserInteractionEnabled_(false); k.view.addSubview_(v); });
  if (!dark) {
    k.name = text(11, 0.23, paint(60, 64, 80, 0.62));
    k.number = text(20, 0.23, paint(34, 37, 48, 0.86));
    [k.name, k.number].forEach(v => k.view.addSubview_(v));
  }
  k.view.setIsAccessibilityElement_(true);
  k.view.setAccessibilityLabel_(dark ? "phím đen" : digit + ", " + NAMES[DIGITS.indexOf(digit)]);
  const g = gesture("UILongPressGestureRecognizer", "key", k.view);                 // from the first touch to the last: no waiting, and several fingers at once
  g.setMinimumPressDuration_(0);
  g.setAllowableMovement_(3000);
  ui.keys.push(k);
  ui.bed.addSubview_(k.view);
}
function build() {
  ui = { target: make(TARGET), keys: [], placed: "" };
  try {
    ui.stage = make("SBFTouchPassThroughView").initWithFrame_([0, 0, 10, 10]);
    ui.board = make("SBFTouchPassThroughView").initWithFrame_([0, 0, 10, 10]);
    ui.tray = glass(24);
    ui.tray.setUserInteractionEnabled_(false);
    ui.bed = box();
    ui.bed.setClipsToBounds_(true);
    round(ui.bed, 18);
    ui.bed.setBackgroundColor_(paint(12, 13, 18, 0.62));      // what one sees between the keys
    ui.dots = word(24, 0.3, paint(255, 255, 255));            // above the keys: a dot for each note of its own password, or why it does not open
    ui.hint = word(15, 0.23, paint(255, 255, 255, 0.9));
    [ui.tray, ui.bed, ui.dots, ui.hint].forEach(v => ui.board.addSubview_(v));
    const white = picture(SHADE_W), black = picture(SHADE_B);
    STEPS.forEach((s, i) => keyView(s, DIGITS[i], white));
    BLACK.forEach(b => keyView(b[1], null, black));
    ui.flip = glass(25);
    ui.signs = ["circle.grid.3x3.fill", "pianokeys", "xmark"].map(n => symbol(n, n === "xmark" ? 17 : 20));
    ui.signs.forEach(v => { v.setFrame_([0, 0, 50, 50]); ui.flip.contentView().addSubview_(v); });
    ui.flip.setIsAccessibilityElement_(true);
    gesture("UITapGestureRecognizer", "flip", ui.flip);
    [ui.board, ui.flip].forEach(v => ui.stage.addSubview_(v));
  } catch (e) { ui = null; throw e; }
}
const lay = (view, x, y, w, h) => { view.setBounds_([0, 0, w, h]); view.setCenter_([x + w / 2, y + h / 2]); };      // (frames mean nothing while a view is moved by its transform)
function fit(p) {                                             // p: { x, y, w, h: the piano; cx, cy: the button }
  const names = pref("labels") || "Số", mark = JSON.stringify(p) + names;
  if (ui.placed === mark) return;
  ui.placed = mark;
  const pad = 5, w = p.w - 2 * pad, h = p.h - 2 * pad, step = w / 10, bw = step * 0.64, bh = h * 0.6;
  lay(ui.board, p.x, p.y, p.w, p.h);
  lay(ui.tray, 0, 0, p.w, p.h);
  lay(ui.bed, pad, pad, w, h);
  [ui.dots, ui.hint].forEach(v => lay(v, 8, -42, p.w - 16, 28));
  ui.keys.forEach((k, i) => {
    if (k.digit !== null) {
      const kw = step - 1.6;
      lay(k.view, i * step + 0.8, 0, kw, h);
      round(k.view, 8, 12);                                   // 12: the two corners below
      const both = names === "Số và nốt", n = k.digit;
      k.number.setText_(names === "Không" || names === "Nốt" ? "" : n);
      k.name.setText_(both || names === "Nốt" ? NAMES[i] : "");
      lay(k.number, 0, h - 38, kw, 26);
      lay(k.name, 0, h - (both ? 54 : 32), kw, 16);
    } else {
      const [after_, , off] = BLACK[i - 10];
      lay(k.view, (after_ + 1 + off) * step - bw / 2, 0, bw, bh);
      round(k.view, 6, 12);
    }
    const [, , kw, kh] = k.view.bounds();
    [k.shade, k.lit].forEach(v => lay(v, 0, 0, kw, kh));
  });
  lay(ui.flip, p.cx - 25, p.cy - 25, 50, 50);
}
function light(k, down) {                                     // a key goes down at once and comes up softly
  if (down) { k.view.layer().removeAllAnimations(); k.lit.layer().removeAllAnimations(); k.lit.setAlpha_(1); k.view.setTransform_([1, 0, 0, 1, 0, 2]); }
  else fade(0.22, () => { k.lit.setAlpha_(0); k.view.setTransform_(PLAIN); });
}

// ---- the number pad of iOS ----
function inside(view, outer) { for (let v = view, i = 0; v && i < 20; v = v.superview(), i++) if (key(v) === key(outer)) return true; return false; }
function find(lock) {                                         // all that is needed of it, or null if it is not as it is known
  const pad = ask(lock, "_numberPad") || lock.call("valueForKey:", "_numberPad"), buttons = {};
  if (!pad) return null;
  listed(ask(pad, "buttons")).forEach(b => { const s = String(ask(b, "stringCharacter") || ""); if (/^[0-9]$/.test(s)) buttons[s] = b; });
  if (Object.keys(buttons).length !== 10) { log("PianoPad: not the number pad that is known:", Object.keys(buttons).length, "digits"); return null; }
  const beside = ["emergencyCallButton", "cancelButton", "backspaceButton"].map(n => ask(pad, n)).filter(v => v && v.superview());
  let grid = buttons["1"].superview();                        // what holds the digits, and nothing else
  while (grid && key(grid) !== key(pad) && !inside(buttons["0"], grid)) grid = grid.superview();
  const covers = !grid || key(grid) === key(pad) || beside.some(v => inside(v, grid)) ? Object.values(buttons) : [grid];
  const chain = [pad];                                        // whoever of these is unseen hides the pad, and so the piano
  let place = pad.superview();
  while (place && key(place) !== key(lock)) {
    const [, , w, h] = place.bounds();
    if (w >= device.width - 1 && h >= device.height * 0.6 && !/VisualEffect/.test(kind(place))) break;
    chain.push(place);
    place = place.superview();
  }
  return { lock, pad, buttons, beside, covers, chain, place: place || lock, deputy: ask(pad, "delegate") || lock, piano: true, fits: false, gone: false, dead: false, seen: -1, held: null, tries: 0, stop: null, clicks: null };
}
function room(n) {                                            // where the piano lies: in the lower part of the digits, near the thumbs
  const at = v => v.call("convertRect:toView:", v.bounds(), n.place), [, , w, h] = n.place.bounds(), one = at(n.buttons["1"]), nought = at(n.buttons["0"]);
  if (w > h) return null;
  const top = one[1], below = n.beside.map(at).filter(f => f[3] > 0 && f[1] + f[3] / 2 > nought[1] + nought[3] + 8), edge = Math.min(h - 96, nought[1] + nought[3], ...below.map(f => f[1] - 12));
  if (edge - top < 170) return null;
  const width = Math.min(w - 12, 520), height = clamp((edge - top) * 0.64, 168, 240);
  const cy = below.length ? below[0][1] + below[0][3] / 2 : 0;
  return { x: (w - width) / 2, y: edge - height, w: width, h: height, cx: below.length ? w / 2 : w - 40, cy: below.length ? Math.min(Math.max(cy, edge + 37), h - 33) : Math.max(top - 40, 60) };
}
function cover(n) { const hide = n.piano && n.fits && !n.gone && !n.dead; n.covers.forEach(v => { if (v.isHidden() !== hide) v.setHidden_(hide); }); }        // never neither of the two
function arrange(lock) {
  if (!on) return;
  if (!now || key(now.lock) !== key(lock)) {
    if (!lock.window()) return;
    if (now) leave();
    const n = find(lock);
    if (!n) return;
    if (!ui) build();
    if (trying) endTry();
    const start = pref("first");
    n.piano = own && !ready() ? false : start === "Đàn" ? true : start === "Bàn phím số" ? false : last;
    n.clicks = has(lock, "setPlaysKeypadSounds:") ? !!lock.playsKeypadSounds() : null;
    now = n;
    n.place.addSubview_(ui.stage);
    n.stop = every(0.05, () => safely("watch", () => watch(n)));
  }
  if (now.dead) return;
  const where = room(now), [, , w, h] = now.place.bounds();
  now.fits = !!where;
  if (!where) {                                               // not laid out yet, or on its side: the digits of iOS until there is room
    ui.stage.setAlpha_(0);
    ui.stage.setUserInteractionEnabled_(false);
    now.seen = -1;
    return cover(now);
  }
  lay(ui.stage, 0, 0, w, h);
  fit(where);
  if (now.seen < 0) { mode(now.piano, false); score(now); watch(now); }
}
function watch(n) {
  if (n !== now) return n.stop && n.stop();
  if (!n.lock.window()) return leave();
  if (n.dead || !n.fits) return;
  let seen = n.gone ? 0 : 1;
  for (const v of n.chain) seen *= v.isHidden() ? 0 : clamp(v.alpha(), 0, 1);
  if (Math.abs(seen - n.seen) < 0.01) return;
  const jump = n.seen >= 0 && Math.abs(seen - n.seen) > 0.3, show = () => ui.stage.setAlpha_(seen);
  n.seen = seen;
  ui.stage.setUserInteractionEnabled_(seen > 0.5);
  cover(n);
  if (jump) fade(0.2, show); else show();
}
function mode(piano, moving) {
  const n = now;
  n.piano = piano;
  if (!own || ready()) last = piano;                          // (not if there was no choice)
  if (n.held) release(false);
  ui.board.setHidden_(false);
  ui.board.setUserInteractionEnabled_(piano);
  ui.flip.setAccessibilityLabel_(piano ? "Bàn phím số" : "Phím đàn");
  if (n.clicks !== null) n.lock.setPlaysKeypadSounds_(piano && pref("sound") ? false : n.clicks);          // not the click of iOS and the note together
  const mine = () => { ui.board.setAlpha_(piano ? 1 : 0); ui.board.setTransform_(piano ? PLAIN : LOW); ui.signs.forEach((s, i) => s.setAlpha_(i === (piano ? 0 : 1) ? 1 : 0)); };
  if (!moving) { mine(); return cover(n); }
  if (!n.still) n.still = n.covers.map(v => { const a = v.alpha(); return a > 0.05 ? a : 1; });          // as iOS has them: so they are again as soon as nothing moves
  if (!piano) n.covers.forEach(v => { v.setHidden_(false); v.setAlpha_(0); });
  spring(0.42, 0.88, () => { mine(); n.covers.forEach((v, i) => v.setAlpha_(piano ? 0 : n.still[i])); });
  const turn = n.turn = (n.turn || 0) + 1;
  after(0.3, () => safely("change", () => { if (n !== now || n.dead || n.turn !== turn) return; cover(n); settle(n); }));
}
function settle(n) { if (n.still) n.covers.forEach((v, i) => v.setAlpha_(n.still[i])); n.still = null; }
function leave() {
  const n = now;
  now = null;
  if (n.stop) n.stop();
  settle(n);
  n.covers.forEach(v => v.setHidden_(false));
  if (n.clicks !== null) n.lock.setPlaysKeypadSounds_(n.clicks);
  if (!trying) ui.stage.removeFromSuperview();
  if (own) after(1.5, () => guarded("open", () => { if (isOpen()) { misses = 0; sending = false; } }));
  ui.keys.forEach(k => { k.lit.setAlpha_(0); k.view.setTransform_(PLAIN); });
}
function retreat(why) {                                       // whatever goes wrong: the number pad of iOS is there
  log("PianoPad: back to the number pad:", why);
  const n = now;
  if (!n) return;
  n.dead = true;
  try { settle(n); n.covers.forEach(v => v.setHidden_(false)); } catch (e) { }
  try { ui.stage.setAlpha_(0); ui.stage.setUserInteractionEnabled_(false); } catch (e) { }
  try { if (n.clicks !== null) n.lock.setPlaysKeypadSounds_(n.clicks); } catch (e) { }
}

// ---- playing ----
// How iOS is told of a digit: as its number pad tells it, or as a touch tells the number pad.
const WAYS = [
  { can: n => has(n.deputy, DOWN) && has(n.deputy, UP), down: (n, b) => n.deputy.call(DOWN, n.pad, b), up: (n, b, good) => n.deputy.call(good || !has(n.deputy, OFF) ? UP : OFF, n.pad, b) },
  { can: () => true, down: (n, b) => b.sendActionsForControlEvents_(1), up: (n, b, good) => b.sendActionsForControlEvents_(good ? 64 : 256) },           // 1 touch down, 64 up inside, 256 cancelled
];
const taken = n => changes !== n.mark || !!ask(n.pad, "showsBackspaceButton");
function enter(k) {
  const n = now, b = n.buttons[k.digit];
  if (n.held) release(true);                                  // iOS knows one key at a time
  while (!WAYS[way].can(n) && way < WAYS.length - 1) way++;
  n.mark = changes;
  n.held = { b, way };
  WAYS[way].down(n, b);
}
function release(good) {
  const n = now, h = n.held;
  n.held = null;
  WAYS[h.way].up(n, h.b, good);
  if (taken(n)) { n.tries = -1; return; }
  if (n.tries < 0 || !good) return;                           // it has worked here before: iOS has its reasons
  // Three keys and not one digit: the other way, but not now, or one key could count twice.
  if (++n.tries >= 3) { way = (way + 1) % WAYS.length; retreat("iOS takes no digit from the piano, next time another way is tried"); }
}

// ---- a password of its own ----
// iOS opens for its passcode alone. So if the piano is to open the phone with a tune that has nothing to do with it, the piano
// has to know the passcode. It is taken over when it has just opened the phone on the number pad, and then entered on that pad
// when the tune was right. It is held in memory and nowhere else, never written to a file or to the log, and forgotten when iOS
// refuses it, when the tune is taken out of the settings, when the tweak is switched off, and when SpringBoard ends.
let own = null;                                               // null: no tune in the settings; { notes }: null if what is there is none
let secret = null, misses = 0, learning = 0, sending = false;
const ready = () => !!(own && own.notes && secret && misses < CHANCES);
const isOpen = () => { const c = cls("SBLockScreenManager"), locked = c ? ask(c.sharedInstance(), "isUILocked") : null; return locked === null ? null : !locked; };
function read() {                                             // "5 5 6 5 8 7", "1 1# 2"
  const text = String(pref("melody") || "").replace(/♯/g, "#").replace(/[\s,.;-]+/g, "");
  learning++;
  if (!text) { own = secret = null; return; }
  const all = text.match(/[0-9]#?/g) || [], notes = all.map(c => CODES.get(c));
  own = { notes: all.join("") === text && all.length >= LEAST && all.length <= MOST && !notes.includes(undefined) ? notes : null };
  misses = 0;
}
const ends = tape => { const n = own.notes, from = tape.length - n.length; return from >= 0 && n.every((s, i) => tape[from + i] === s); };
const why = () => !own || ready() ? "" : !own.notes ? "Mật khẩu đàn trong cài đặt chưa đúng" : !secret ? "Mở khoá bằng số một lần để đàn nhớ" : "Đàn đang nghỉ, hãy mở khoá bằng số";
const beads = count => Array(Math.min(count, MOST)).fill("•").join(" ");
function score(n) {
  ui.hint.setText_(trying ? "" : why());
  ui.dots.setText_(!trying && ready() ? beads(n.count || 0) : "");
}
function play(k) {                                            // the tune counts from any note on: after a wrong one just begin again
  const n = now, turn = n.quiet = (n.quiet || 0) + 1;
  n.tape = [...(n.tape || []), k.note].slice(-MOST);
  n.count = (n.count || 0) + 1;
  after(4, () => safely("quiet", () => { if (n === now && !n.dead && n.quiet === turn) { n.tape = []; n.count = 0; score(n); } }));
  if (ready() && ends(n.tape)) return open(n);
  score(n);
  if (!ready() || n.count < own.notes.length) return;
  n.count = 0;                                                // as iOS with a wrong passcode: it shakes, and not too often
  misses++;
  bump(2);
  ui.dots.setTransform_([1, 0, 0, 1, -18, 0]);
  spring(0.26, 0.24, () => ui.dots.setTransform_(PLAIN));
  after(0.4, () => safely("wrong", () => { if (n !== now || n.dead) return; score(n); if (misses >= CHANCES && n.piano) after(1.2, () => safely("rest", () => { if (n === now && !n.dead && n.piano) mode(false, true); })); }));
}
let bell = null;
function bump(how) {                                          // 0 right, 2 wrong
  if (!pref("haptic")) return;
  if (!bell) bell = make("UINotificationFeedbackGenerator").init();
  bell.notificationOccurred_(how);
}
function open(n) {
  n.tape = []; n.count = 0;
  ui.dots.setText_(beads(own.notes.length));
  sending = true;
  if (n.clicks !== null) n.lock.setPlaysKeypadSounds_(false);
  for (let i = 0; i < 12 && ask(n.pad, "showsBackspaceButton"); i++) n.deputy.call("passcodeLockNumberPadBackspaceButtonHit:", n.pad);       // what had been begun on the number pad
  send(n, secret);
  after(4, () => guarded("open", () => { if (sending && isOpen() === false) forget(); sending = false; }));
}
function send(n, code) {                                      // on the buttons of iOS, as a finger would
  const press = d => { const b = n.buttons[d]; n.mark = changes; WAYS[way].down(n, b); WAYS[way].up(n, b, true); return taken(n); };
  while (!WAYS[way].can(n) && way < WAYS.length - 1) way++;
  [...code].forEach((d, i) => {
    if (press(d) || i) return;
    way = (way + 1) % WAYS.length;
    if (!WAYS[way].can(n) || !press(d)) { sending = false; throw new Error("iOS takes no digit from the piano"); }
  });
  const field = ask(n.lock, "_entryField");
  if (field && ask(field, "autoAcceptWhenMaxNumbersMet") === false) ask(field, "notePasscodeFieldDidAcceptEntry");      // a passcode of any length ends with OK
}
function forget() {
  secret = null;
  sending = false;
  log("PianoPad: iOS has another passcode now: open the phone once on the number pad");
  if (now && !now.dead && now.seen >= 0) { score(now); if (now.piano) mode(false, true); }
}
function entered(lock) {                                      // iOS is about to check a whole passcode: if it opens the phone, the piano knows it from then on
  if (!on || !own || !own.notes || sending || isOpen() !== false) return;
  const code = String(ask(lock, "passcode") || ""), turn = ++learning;
  if (!/^[0-9]{4,}$/.test(code)) return;
  let waits = 0;
  const stop = every(0.25, () => guarded("learn", () => {
    if (turn !== learning || ++waits > 20) return stop();
    if (!isOpen()) return;
    stop();
    if (!secret) log("PianoPad: its own password opens the phone from now on");
    secret = code;
    misses = 0;
  }));
}
function touched(name, g) {
  const state = g.call("state");
  if (name === "flip") { if (state === 3) { tick(); if (trying) endTry(); else if (now) mode(!now.piano, true); } return; }
  const k = ui.keys.find(k => key(k.view) === key(g.view()));
  if (!k) return;
  if (state === 1) {
    guarded("sound", () => sound(first() + k.note));          // (a passcode can be entered without it)
    guarded("tick", tick);
    light(k, true);
    if (trying) return shown(k);
    if (!now || now.dead) return;
    if (own) play(k); else if (k.digit !== null) { enter(k); now.by = k; }
  } else if (state >= 3) {
    light(k, false);
    if (now && now.held && now.by === k) release(state === 3);
  }
}

// ---- trying it out, with nothing behind it ----
function startTry() {
  if (now) return;
  if (!ui) build();
  const scene = cls("UIApplication").sharedApplication().windowSceneManager().embeddedDisplayWindowScene(), [, , a, b] = scene.screen().bounds(), w = Math.min(a, b), h = Math.max(a, b);
  if (!ui.window) {
    ui.window = make("SBFTouchPassThroughWindow").call("initWithWindowScene:role:debugName:", scene, null, "PianoPad");
    ui.window.setHidden_(true);
    ui.window.setFrame_([0, 0, w, h]);
    ui.window.setWindowLevel_(2500);
    whenGone(ui.window, "setHidden:", 1);
    ui.back = make("UIVisualEffectView").initWithEffect_(cls("UIBlurEffect").call("effectWithStyle:", 2));       // dark
    ui.back.setFrame_([0, 0, w, h]);
    ui.title = text(22, 0.3, paint(255, 255, 255));
    ui.title.setText_("Đánh thử");
    ui.title.setFrame_([20, h * 0.15, w - 40, 30]);
    ui.heard = text(34, 0.3, paint(255, 255, 255));
    ui.heard.setFrame_([20, h * 0.24, w - 40, 44]);
    ui.tune = word(20, 0.23, paint(255, 255, 255, 0.92));
    ui.tune.setNumberOfLines_(2);
    ui.tune.setFrame_([20, h * 0.325, w - 40, 54]);
    ui.about = word(14, 0, paint(255, 255, 255, 0.6));
    ui.about.setNumberOfLines_(2);
    ui.about.setFrame_([20, h * 0.4, w - 40, 40]);
    [ui.back, ui.title, ui.heard, ui.tune, ui.about].forEach(v => ui.window.addSubview_(v));
  }
  trying = true;
  ui.take = [];
  ui.heard.setText_("♪");
  ui.tune.setText_("");
  ui.about.setText_(!own ? "Dãy số hiện ở trên ghi được vào ô Mật khẩu đàn" : own.notes ? "Đánh thử mật khẩu đàn của bạn" : "Mật khẩu đàn trong cài đặt chưa đúng: cần 4 đến 30 nốt, chỉ gồm số và dấu #");
  ui.title.setText_("Đánh thử");
  ui.title.setTextColor_(paint(255, 255, 255));
  [ui.dots, ui.hint].forEach(v => v.setText_(""));
  ui.window.addSubview_(ui.stage);
  lay(ui.stage, 0, 0, w, h);
  const height = Math.min(228, h * 0.27), edge = h * 0.83;
  fit({ x: 6, y: edge - height, w: w - 12, h: height, cx: w / 2, cy: edge + 50 });
  ui.signs.forEach((s, i) => s.setAlpha_(i === 2 ? 1 : 0));
  ui.flip.setAccessibilityLabel_("Đóng");
  ui.stage.setUserInteractionEnabled_(true); ui.board.setUserInteractionEnabled_(true);
  ui.board.setHidden_(false); ui.board.setAlpha_(0); ui.board.setTransform_(LOW); ui.stage.setAlpha_(1);
  ui.window.setAlpha_(0);
  ui.window.setHidden_(false);
  spring(0.45, 0.86, () => { ui.window.setAlpha_(1); ui.board.setAlpha_(1); ui.board.setTransform_(PLAIN); });
}
function shown(k) {                                           // what was played, as it is written in the settings
  const t = ui.take, turn = ui.quiet = (ui.quiet || 0) + 1, right = () => own && own.notes && ends(t);
  t.push(k.note);
  if (t.length > MOST) t.shift();
  ui.heard.setText_(k.digit === null ? "♯  ·  " + SIGNS.get(k.note) : NAMES[DIGITS.indexOf(k.digit)] + "  ·  " + k.digit);
  ui.tune.setText_(t.map(s => SIGNS.get(s)).join(" "));
  ui.title.setText_(right() ? "Đúng mật khẩu đàn" : "Đánh thử");
  ui.title.setTextColor_(right() ? paint(48, 209, 88) : paint(255, 255, 255));
  if (right()) { bump(0); ui.take = []; }
  after(4, () => guarded("try", () => { if (trying && ui.quiet === turn) ui.take = []; }));        // what comes next is a new tune
}
function endTry() {
  trying = false;
  fade(0.2, () => ui.window.setAlpha_(0));
  after(0.25, () => guarded("try", () => { if (trying) return; ui.window.setHidden_(true); if (!now) ui.stage.removeFromSuperview(); }));
}

function guarded(what, fn) {                                  // an error is written down once
  try { fn(); return true; } catch (e) {
    const line = what + ": " + e;
    if (failed !== line) { failed = line; log("PianoPad:", line); }
    return false;
  }
}
const safely = (what, fn) => { if (!guarded(what, fn) && now && !now.dead) retreat("error"); };

hook(TARGET, ACTION, (self, orig, recognizer) => {
  let name = "";
  try { name = recognizer ? String(recognizer.name()) : ""; } catch (e) { }
  if (!name.startsWith(NAME)) return orig();
  safely("touch", () => { if (on && ui) touched(name.slice(NAME.length), recognizer); });
});
hook(LOCK, "layoutSubviews", (self, orig) => { orig(); safely("layout", () => arrange(self)); });
hook(LOCK, "didMoveToWindow", (self, orig) => { orig(); safely("window", () => { if (self.window()) arrange(self); else if (now && key(now.lock) === key(self)) leave(); }); });
hook(LOCK, "passcodeEntryFieldTextDidChange:", (self, orig) => { orig(); changes++; });                     // that it has changed, not what it says
["_notifyDelegatePasscodeEntered", "passcodeEntryFieldDidAcceptEntry:"].some(sel => hook(LOCK, sel, (self, orig) => { guarded("learn", () => entered(self)); return orig(); }));
hook(LOCK, "resetForFailedPasscode", (self, orig) => { orig(); guarded("refused", () => { learning++; if (sending) forget(); }); });
hook(PAD, "setVisible:animated:", (self, orig, visible) => { orig(); safely("visible", () => { if (now && key(now.pad) === key(self)) { now.gone = !visible; if (now.seen >= 0) { cover(now); watch(now); } } }); });
let asked = null, octave = null, written = null;
onPrefs(() => guarded("settings", () => {
  if (pref("melody") !== written) { written = pref("melody"); read(); }
  const wanted = !!pref("try");
  if (wanted !== asked) { asked = wanted; if (wanted) startTry(); else if (trying) endTry(); }
  if (pref("octave") !== octave) { octave = pref("octave"); tune(); }
}));
onSwitch(value => guarded("switch", () => { on = !!value; if (!on) { secret = null; learning++; if (trying) endTry(); if (now) leave(); } }));
after(2, () => guarded("start", () => {
  asked = !!pref("try"); octave = pref("octave"); written = pref("melody");
  read();
  log("PianoPad", VERSION, "ready on", device.model, "iOS", device.system, resident ? "" : "- jinsb is older than 2.4.0", cls(LOCK) ? "" : "- no number pad found");
  tune();
}));
