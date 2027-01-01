// MilkyWay Fix for jinsb, iOS 27: keeps the windows of jinsb's MilkyWay within reach.
//
// The green button of MilkyWay makes a window as large as the screen. Its buttons then lie under the clock and the notch,
// where the status bar takes every touch, and nothing closes that window any more. Here the button fits the window between the
// status bar and the home bar, a second tap brings the old size back, and a window that was left out of reach returns by
// itself. Each window also gets a bar at its lower edge: swipe it up, and the window goes.
//
// MilkyWay runs in jinsb and sends UIView's messages past its own class, so a hook on its windows' setFrame: would never be
// asked. This script uses only the views it finds, and changes nothing in MilkyWay.
//
// GPL-3.0. How a window is given the keyboard and how the keyboard's place is known follow PullOver Pro by c1d3r and Jond_ie
// (https://github.com/Jond-ie/jinsb-repo, GPL-3.0). MilkyWay Reborn itself is part of jinsb by 34306.
const VERSION = "0.1";
const TARGET = "SBFloatingDockController", ACTION = "handlePresentFloatingDockHoverGesture:", NAME = "mwfix.";        // takes our gestures; the object is never set up
const SPRING = "animateWithSpringDuration:bounce:initialSpringVelocity:delay:options:animations:completion:";
const BAR = 24, CHIP = 40;                                    // MilkyWay's title bar; a window no higher than this is folded up
const TOUCH_UP = 64, ALL_EVENTS = 4294967295;                 // UIControlEvents
const make = name => cls(name).alloc();
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const ask = (obj, sel) => has(obj, sel) ? obj.call(sel) : null;
const color = name => cls("UIColor").call(name);
const app = () => cls("UIApplication").sharedApplication();
const clamp = (v, low, high) => Math.min(Math.max(v, low), Math.max(low, high));
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 2);
const kind = obj => String(obj.call("class"));
const listed = value => Array.isArray(value) ? value : [];

let on = true, target = null, scene = null, W = 0, H = 0;
let host = null, searched = 0;                                // MilkyWay's own window, in which its app windows lie
const known = new Map();                                      // address -> what this script knows of a window, see dress()
let holder = null;                                            // the window that has the keyboard: { r, lock }
let keyTop = null, failed = "", job = null, ran = false, block = null;

// ---- animation ----
function spring(response, damping, change) {
  const view = cls("UIView");
  if (typeof callback === "function" && has(view, SPRING)) {
    job = change; ran = false;
    try {
      if (!block) block = callback(() => { ran = true; if (job) job(); });
      view.call(SPRING, response, 1 - damping, 0, 0, 6, block, null);                // 6: touches are allowed, and it goes on from where it is
    } catch (e) { log("MilkyWay Fix: no animation block:", String(e)); }
    job = null;
    if (ran) return;
  }
  view.call("beginAnimations:context:", null, null);
  try {
    view.call("setAnimationDuration:", response * 0.8);
    view.call("setAnimationCurve:", 2);
    view.call("setAnimationBeginsFromCurrentState:", true);
    change();
  } finally { view.call("commitAnimations"); }
}

// ---- where a window may be ----
function area(r) {                                            // MilkyWay turns the view around its windows with the phone, so this is as the eye sees it
  const [, , w, h] = r.place.bounds();
  return w > h ? { l: 47, t: 4, r: w - 47, b: h - 22, low: false } : { l: 0, t: clamp(Number(pref("top")) || 50, 44, 80), r: w, b: h - 34, low: true };
}
// The largest size with the same proportions. Upright it also leaves the app's text field above the keyboard: the app keeps
// the lower two fifths free for it, as if it had the whole screen.
const KEYBOARD = 0.398;
function fitted(r, f) {
  const a = area(r), ratio = (f[3] - BAR) / f[2], room = a.b - a.t - BAR;
  const high = a.low ? Math.min(room, (H * (1 - KEYBOARD) - a.t - BAR) / (1 - KEYBOARD)) : room;
  const w = Math.min(a.r - a.l, high / ratio);
  return [(a.l + a.r - w) / 2, a.t, w, w * ratio + BAR];
}
function within(r, f) {
  const a = area(r);
  const [x, y, w, h] = f;
  if (h > CHIP && (w > a.r - a.l + 1 || h > a.b - a.t + 1)) return fitted(r, f);
  const seen = Math.min(w, 110);                              // so much of its title bar stays on the screen, to drag it by
  return [clamp(x, a.l + seen - w, a.r - seen), clamp(y, a.t, a.b - CHIP), w, h];
}
function move(r, to) {
  r.frame = null;
  spring(0.38, 0.86, () => { r.view.setFrame_(to); r.view.layoutIfNeeded(); arrange(r, to); });        // the app in it and what is ours move along
  after(0.42, () => guarded("layout", () => { if (known.has(r.id)) r.view.setNeedsLayout(); }));
}
function toggle(r) {
  const f = r.view.frame();
  if (f[3] <= CHIP) return;
  const full = fitted(r, f), grown = Math.abs(f[2] - full[2]) < 2;                    // it may have been moved since
  r.place.bringSubviewToFront_(r.view);
  if (grown && r.saved) { const back = r.saved; r.saved = null; return move(r, within(r, back)); }
  if (!grown) r.saved = f;
  move(r, full);
}

// ---- what a window gets ----
function gesture(type, name, view) {
  const g = make(type).call("initWithTarget:action:", target, ACTION);
  g.setName_(NAME + name);
  view.addGestureRecognizer_(g);
  return g;
}
const pansOf = view => listed(view.gestureRecognizers()).filter(g => kind(g) === "UIPanGestureRecognizer");
function dress(view, id, place) {
  const f = view.frame();
  if (f[3] <= CHIP) return null;                              // folded up: when it is open again
  const parts = listed(view.subviews()), at = parts.findIndex(p => { const q = p.frame(); return q[1] === 0 && q[3] > 0 && q[3] <= CHIP; });
  const bar = parts[at], main = parts.find((p, i) => i !== at);
  if (!bar || !main) return null;
  const buttons = listed(bar.subviews()).filter(b => kind(b) === "UIButton").map(b => [b.frame()[0], b]).sort((a, b) => a[0] - b[0]).map(b => b[1]);
  if (buttons.length !== 4) { log("MilkyWay Fix: a window with", buttons.length, "buttons, not the one that is known"); return null; }
  const [close, min, max, size] = buttons;
  const r = { id, view, place, bar, main, close, min, max, pans: [...pansOf(bar), ...pansOf(size)], name: listed(bar.subviews()).find(b => kind(b) === "UILabel"),
    frame: null, saved: null,                                 // its last frame; the one the green button brings back
    low: null, rest: [null, null],                            // which way up the phone was held, and where the window lay then: upright, on its side
    before: null, dodged: 0 };                                // while the keyboard is up
  r.small = [close, min, max].map(b => b.frame());
  if (pref("big")) [close, min, max].forEach((b, i) => { b.setFrame_([6 + 28 * i, 2, 20, 20]); b.layer().setCornerRadius_(10); });
  max.call("removeTarget:action:forControlEvents:", null, null, ALL_EVENTS);
  r.tap = gesture("UITapGestureRecognizer", "max", max);

  r.pill = make("UIView").initWithFrame_([0, 0, 10, 10]);     // in the strip every app leaves free for the home bar
  r.pill.setBackgroundColor_(color("blackColor").call("colorWithAlphaComponent:", 0.05));       // not clear: iOS gives a touch to the app below then
  if (has(r.pill.layer(), "setHitTestsAsOpaque:")) r.pill.layer().setHitTestsAsOpaque_(true);
  r.grip = make("UIView").initWithFrame_([0, 0, 10, 4]);
  r.grip.setBackgroundColor_(color("systemGrayColor"));
  r.grip.layer().setCornerRadius_(2);
  r.grip.setUserInteractionEnabled_(false);
  r.pill.addSubview_(r.grip);
  r.pill.setAutoresizingMask_(13);                            // it stays at the middle of the lower edge while the window is resized
  main.addSubview_(r.pill);
  gesture("UISwipeGestureRecognizer", "exit", r.pill).setDirection_(4);               // up
  if (pref("keys")) {
    r.keys = make("UIImageView").initWithImage_(cls("UIImage").call("systemImageNamed:", "keyboard"));
    r.keys.setContentMode_(4);
    r.keys.setUserInteractionEnabled_(true);
    r.keys.setBackgroundColor_(bar.backgroundColor());
    r.keys.setTintColor_(color("systemGrayColor"));
    r.keys.setAutoresizingMask_(1);                           // it stays at the right
    bar.addSubview_(r.keys);
    gesture("UITapGestureRecognizer", "keys", r.keys);
    if (r.name) { r.name.setAdjustsFontSizeToFitWidth_(true); r.name.setMinimumScaleFactor_(0.7); }
  }
  log("MilkyWay Fix: a window is looked after");
  return r;
}
function arrange(r, f) {
  if (f[3] <= CHIP) { if (r.keys) r.keys.setHidden_(true); return; }
  const high = f[3] - BAR, w = clamp(f[2] * 0.42, 70, 160), h = clamp(34 * high / H, 20, 30);
  r.pill.setFrame_([(f[2] - w) / 2, high - h, w, h]);
  r.pill.layer().setCornerRadius_(h / 2);
  r.grip.setFrame_([14, h - 9, w - 28, 4]);
  if (r.keys) { r.keys.setHidden_(f[2] < 150); r.keys.setFrame_([f[2] - BAR - 32, 0, 30, BAR]); }
}
// MilkyWay lets the name run on to the handle at the right, at every layout of its own. Here it ends at the keyboard button.
function trim(r, f) {
  if (!r.keys || !r.name || f[2] < 150) return;
  const q = r.name.frame(), end = f[2] - BAR - 36;
  if (q[0] + q[2] > end + 1) r.name.setFrame_([q[0], q[1], Math.max(0, end - q[0]), q[3]]);
}
function undress(r) {
  release(r);
  r.pill.removeFromSuperview();
  if (r.keys) r.keys.removeFromSuperview();
  r.max.removeGestureRecognizer_(r.tap);
  r.max.call("addTarget:action:forControlEvents:", r.view, "maxButtonAction:", TOUCH_UP);
  if (r.view.frame()[3] > CHIP) [r.close, r.min, r.max].forEach((b, i) => { b.setFrame_(r.small[i]); b.layer().setCornerRadius_(r.small[i][3] / 2); });
}
const held = r => r.pans.some(p => { const s = p.call("state"); return s === 1 || s === 2; });
function tend(r) {
  const f = r.view.frame();
  if (!r.frame || !f.every((v, i) => v === r.frame[i])) { r.frame = f; arrange(r, f); return; }          // it moves: the next time
  const way = area(r).low ? 0 : 1, turned = r.low !== null && r.low !== way, back = r.rest[way];
  r.low = way;
  if (f[3] <= CHIP) release(r);
  else {
    trim(r, f);
    if (turned && back) return move(r, within(r, back));     // the phone is held as before, and the window lies as before
  }
  const to = within(r, f);
  if (near(f, to)) { if (f[3] > CHIP && r.before === null) r.rest[way] = f; } else if (!held(r)) move(r, to);
}

// ---- the keyboard ----
function sceneOf(id) {
  const usual = cls("FBSceneManager").sharedInstance().call("sceneWithIdentifier:", "sceneID:" + id + "-default");
  if (usual && usual.isValid()) return usual;
  const handles = app().sceneManager().call("externalApplicationSceneHandlesForBundleIdentifiers:", [id]);
  for (const handle of listed(handles && handles.allObjects())) { const s = handle.sceneIfExists(); if (s && s.isValid()) return s; }
  return null;
}
// SpringBoard keeps the keyboard from an app it does not show itself. Its overlays that need one lock the keyboard to a scene
// for as long as they are open, and so does this. SpringBoard ends if it is asked to lock it to nothing.
function give(r) {
  release();
  const id = ask(r.view, "bundleIdentifier"), s = id && sceneOf(String(id)), focus = app().keyboardFocusController();
  const to = s && cls("SBKeyboardFocusTarget").call("targetForFBScene:", s);
  if (!to || !has(focus, "deferFromSBWindowScene:toTarget:lockReason:")) return log("MilkyWay Fix: no keyboard for this window:", !id ? "no app" : !s ? "no scene" : !to ? "no process" : "no method");
  const lock = focus.call("deferFromSBWindowScene:toTarget:lockReason:", scene, to, cls("SBKeyboardFocusLockReason").transientOverlayOwningKeyboard());
  if (!lock) return log("MilkyWay Fix: the keyboard was refused");
  whenGone(lock, "invalidate", 0);
  holder = { r, lock };
  if (r.keys) r.keys.setTintColor_(color("systemBlueColor"));
  log("MilkyWay Fix: the keyboard goes to the window");
}
function release(r) {                                         // r: only if it is this window's
  if (!holder || (r && holder.r !== r)) return;
  const h = holder;
  holder = null;
  h.lock.invalidate();
  if (h.r.keys) h.r.keys.setTintColor_(color("systemGrayColor"));
}
// The app in a window leaves room for the keyboard as if it had the whole screen. So the window goes up until that room lies
// behind the real keyboard, and comes back after.
function dodge(r) {
  const f = r.view.frame();
  if (f[3] <= CHIP) return;
  if (keyTop !== null && area(r).low) {
    const y = Math.max(area(r).t, keyTop - BAR - (f[3] - BAR) * keyTop / H);
    if (f[1] <= y + 1) return;
    if (r.before === null) r.before = f[1];
    r.dodged = y;
    move(r, [f[0], y, f[2], f[3]]);
  } else if (r.before !== null) {
    const y = r.before;
    r.before = null;
    if (Math.abs(f[1] - r.dodged) < 2) move(r, [f[0], y, f[2], f[3]]);               // not if it was moved by hand
  }
}
function keyboardAt(up, frame) {
  const [, , w, h] = frame || [0, 0, 0, 0], top = up && w >= W - 1 && h > 100 && h < H - 100 ? H - h : null;
  if (top === keyTop) return;
  keyTop = top;
  if (on && pref("avoid")) known.forEach(dodge);
}

// ---- looking ----
function search() {
  if (Date.now() - searched < 3000) return false;
  searched = Date.now();
  const c = cls("MWPassthroughWindow"), w = has(c, "sharedInstance") ? c.sharedInstance() : null;
  if (!w || w.isHidden()) return false;                       // MilkyWay is off, or jinsb has ended and its window went with it
  release();
  known.clear();
  host = w;
  log("MilkyWay Fix: MilkyWay found");
  return true;
}
function walk(place, seen, depth) {
  for (const view of listed(place.subviews())) {
    const id = String(view.hash());
    let r = known.get(id);
    if (!r) {
      const name = kind(view);
      if (name.startsWith("MWPassthroughView") && depth < 3) { walk(view, seen, depth + 1); continue; }       // with a second display its windows lie in one more view
      if (!name.startsWith("MWWindowView")) continue;
      r = dress(view, id, place);
      if (!r) continue;
      known.set(id, r);
    }
    seen.add(id);
    tend(r);
  }
}
function look() {
  if (!on) return;
  if (!host || host.isHidden()) { release(); if (!search()) return; }
  const seen = new Set();
  walk(host, seen, 0);
  known.forEach((r, id) => { if (!seen.has(id)) { release(r); known.delete(id); } });
}

// ---- touches ----
function ownerOf(view) {
  for (let v = view, i = 0; v && i < 6; i++, v = v.superview()) { const r = known.get(String(v.hash())); if (r) return r; }
  return null;
}
function touched(name, recognizer) {
  const r = ownerOf(recognizer.view());
  if (!r) return;
  if (name === "max") return toggle(r);
  if (name === "keys") return holder && holder.r === r ? release(r) : give(r);
  if (name !== "exit") return;
  if (pref("exit") === "Thu nhỏ") return r.min.sendActionsForControlEvents_(TOUCH_UP);
  spring(0.28, 1, () => { r.view.setAlpha_(0); r.view.setTransform_([0.85, 0, 0, 0.85, 0, -30]); });
  after(0.24, () => guarded("close", () => {
    r.close.sendActionsForControlEvents_(TOUCH_UP);           // MilkyWay's own red button
    after(0.6, () => guarded("close", () => { if (r.view.superview()) { r.view.setAlpha_(1); r.view.setTransform_([1, 0, 0, 1, 0, 0]); } }));      // still there: seen again
  }));
}
function guarded(what, fn) {                                  // an error is written down once
  try { fn(); } catch (e) {
    const text = what + ": " + e;
    if (failed !== text) { failed = text; log("MilkyWay Fix:", text); }
  }
}
hook(TARGET, ACTION, (self, orig, recognizer) => {
  let name = "";
  try { name = recognizer ? String(recognizer.name()) : ""; } catch (e) { }
  if (!name.startsWith(NAME)) return orig();
  guarded("touch", () => { if (on && recognizer.call("state") === 3) touched(name.slice(NAME.length), recognizer); });
});
// The keyboard arbiter runs in SpringBoard and is told about the keyboard of every app.
hook("_UIKeyboardArbiterClientInputDestination", "_didHandleKeyboardClientChange:shouldConsiderSnapshottingKeyboard:isLocalEvent:", (self, orig, info) => {
  const handled = orig();
  guarded("keyboard", () => { if (info && host) keyboardAt(!!info.keyboardOnScreen() && !info.isFloating(), info.keyboardPosition()); });
  return handled;
});
// Nobody keeps the keyboard on the Lock Screen: a passcode may need it.
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => { orig(); guarded("lock", () => { if (holder && self.lockState() !== 0) release(); }); });
const undressAll = () => { known.forEach(r => guarded("undress", () => undress(r))); known.clear(); };
onPrefs(() => guarded("settings", undressAll));               // dressed again at the next look
onSwitch(value => { on = !!value; if (!on) guarded("switch", undressAll); });
after(1.2, () => guarded("start", () => {
  scene = app().windowSceneManager().embeddedDisplayWindowScene();
  const size = scene.screen().bounds();
  W = Math.min(size[2], size[3]); H = Math.max(size[2], size[3]);
  target = make(TARGET);
  log("MilkyWay Fix", VERSION, "ready on", device.model, "iOS", device.system, typeof callback === "function" ? "" : "- jinsb is older than 2.4.0");
  every(0.35, () => guarded("look", look));
}));
