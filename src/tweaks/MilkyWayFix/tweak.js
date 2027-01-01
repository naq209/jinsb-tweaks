// MilkyWay Fix for jinsb, iOS 27: the app windows of jinsb's MilkyWay, with the look and the feel of iPadOS windows.
//
// MilkyWay shows an app in a window under a grey bar with three buttons. Its green button makes the window as large as the
// screen, and then the buttons lie under the clock, where nothing can be tapped any more. Here the app fills its window up to
// the round corners, and the strip every app leaves free for the clock takes three dots on glass, which grow into buttons.
//   the strip above    moves the window; tapped twice it opens the app on the whole screen
//   the red button     closes, the yellow one puts the window away into the icon of its app, the green one opens the app for real
//   the home bar       swiped up, the window goes
//   the lower corner   makes it larger or smaller
//
// How it is built: MilkyWay keeps what it is good at, the app itself. Its window view is laid into a card of the size of the
// screen, which is only ever scaled, as SpringBoard does it with the cards of the app switcher. So nothing of the app is laid
// out again while a window moves, and all motion is left to Core Animation.
//
// GPL-3.0. How a window is given the keyboard and how the keyboard's place is known follow PullOver Pro by c1d3r and Jond_ie
// (https://github.com/Jond-ie/jinsb-repo, GPL-3.0). MilkyWay Reborn itself is part of jinsb by 34306.
const VERSION = "0.2";
const TARGET = "SBFloatingDockController", ACTION = "handlePresentFloatingDockHoverGesture:", NAME = "mwfix.";        // takes our gestures; the object is never set up
const MENU = "com.milkyway.reborn.openwindow";                // MilkyWay's line in the menu of an app icon
const BAR = 40;                                               // MilkyWay's title bar is lower than this
const GONE = "closeButtonAction:";                            // what its red button does: it lets go of the app
const TURNED = "UIDeviceOrientationDidChangeNotification";
const EDGE = 12;                                              // what is ours around a window reaches so far beyond it
const CHIP = 58;                                              // a window that is put away: the icon of its app
const LEAST = 0.4;                                            // the smallest window, as a part of the screen
const KEYBOARD = 0.398;                                       // and the part of the screen an app keeps free for the keyboard
const SIZES = { "Nhỏ": 0.46, "Vừa": 0.58, "Lớn": 0.74 };
const LIGHTS = [[1, 0.373, 0.341], [0.996, 0.737, 0.18], [0.157, 0.784, 0.251]], SIGNS = ["xmark", "minus", "arrow.up.left.and.arrow.down.right"];

const make = name => cls(name).alloc();
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const ask = (obj, sel) => has(obj, sel) ? obj.call(sel) : null;
const color = name => cls("UIColor").call(name);
const paint = (rgb, a) => cls("UIColor").call("colorWithRed:green:blue:alpha:", ...rgb, a === undefined ? 1 : a);
const app = () => cls("UIApplication").sharedApplication();
const clamp = (v, low, high) => Math.min(Math.max(v, low), Math.max(low, high));
const soft = (v, low, high) => { const over = v < low ? v - low : v > high ? v - high : 0; return clamp(v, low, high) + Math.sign(over) * (1 - 1 / (Math.abs(over) * 0.55 / 60 + 1)) * 60; };      // as a scroll view gives way at its end
const near = (a, b) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.s - b.s) < 0.002;
const kind = obj => String(obj.call("class"));
const key = obj => String(obj.hash());
const listed = value => Array.isArray(value) ? value : [];
const resident = typeof callback === "function";              // jinsb 2.4.0 and later: the script lives in SpringBoard

let on = true, target = null, scene = null, W = 390, H = 844, TOP = 47, LOW = 34, ROUND = 47;
let host = null, searched = 0, asked = 0, watched = false, turned = null;               // MilkyWay's own window, in which its app windows lie; which way it is turned, null: left to MilkyWay
const known = new Map();                                      // app -> all that belongs to its window, see build()
const dressed = new Set();                                    // addresses of MilkyWay's views that lie in a window of ours
const owners = new Map();                                     // address of a view of ours that takes touches -> its window
const refused = new Map();                                    // app -> its window was closed before MilkyWay had made it: until when that one is not wanted
const places = new Map();                                     // app -> where its window was last
const strange = new Set();                                    // windows that are not as they are known, left as they are
let lead = null, holder = null, gave = 0, locked = false, keyTop = null, failed = "", vietnamese = true;

// ---- motion ----
let job = null, ran = false, block = null;
const jobs = change => { job = change; ran = false; if (!block) block = callback(() => { ran = true; if (job) job(); }); return block; };
const plainly = (seconds, delay, change) => {                 // without a block, for an older jinsb
  const view = cls("UIView");
  view.call("beginAnimations:context:", null, null);
  try {
    view.call("setAnimationDuration:", seconds);
    view.call("setAnimationDelay:", delay);
    view.call("setAnimationCurve:", 2);
    view.call("setAnimationBeginsFromCurrentState:", true);
    change();
  } finally { view.call("commitAnimations"); }
};
function animate(sel, seconds, delay, args, change) {
  if (resident && has(cls("UIView"), sel)) {
    try { cls("UIView").call(sel, ...args(jobs(change))); } catch (e) { log("MilkyWay Fix: no animation:", String(e)); }
    job = null;
    if (ran) return;
  }
  plainly(seconds, delay, change);
}
// response and damping as Apple's designers give them; speed: how fast it goes towards its end already, in ways per second. 6: touches are
// allowed, and it goes on from where it is
const spring = (response, damping, change, speed) => animate("animateWithSpringDuration:bounce:initialSpringVelocity:delay:options:animations:completion:",
  response * 0.8, 0, b => [response, 1 - damping, speed || 0, 0, 6, b, null], change);
const fade = (seconds, change, delay) => animate("animateWithDuration:delay:options:animations:completion:", seconds, delay || 0, b => [seconds, delay || 0, 6, b, null], change);
const buzzers = new Map();
function tick(style) {                                        // 0 light, 1 medium, 3 soft
  if (!pref("haptic")) return;
  if (!buzzers.has(style)) buzzers.set(style, make("UIImpactFeedbackGenerator").call("initWithStyle:", style));
  buzzers.get(style).impactOccurred();
}

// ---- where a window may be ----
// A place is { x, y, s }: the upper left corner on the screen, and the size as a part of the screen.
function area(r) {                                            // MilkyWay turns the view around its windows with the phone, so this is as the eye sees it
  const [, , w, h] = r.place.bounds();
  return w > h ? { l: TOP, t: 8, r: w - TOP, b: h - 24, w, h, way: 1 } : { l: 8, t: TOP + 5, r: w - 8, b: h - Math.max(LOW - 8, 8), w, h, way: 0 };
}
function most(a) {                                            // upright, the largest window still has its text field above the keyboard
  const s = Math.min((a.r - a.l) / W, (a.b - a.t) / H), line = H * (1 - KEYBOARD);
  return a.way ? s : Math.min(s, (line - a.t) / line);
}
function within(r, g) {
  const a = area(r), s = clamp(g.s, Math.min(LEAST, most(a)), most(a));
  return { x: clamp(g.x, a.l, a.r - W * s), y: clamp(g.y, a.t, a.b - H * s), s };
}
const middle = g => [g.x + W * g.s / 2, g.y + H * g.s / 2];
function lay(r, g) {                                          // the card alone
  const c = middle(g), t = [g.s, 0, 0, g.s, 0, 0];
  [r.card, r.shade].forEach(v => { v.setCenter_(c); if (!r.g || r.g.s !== g.s || r.bent) v.setTransform_(t); });
  r.tools.setCenter_(c);
  r.g = g;
}
function put(r, g) {
  lay(r, g);
  if (r.fitted !== g.s) fit(r, g.s);
}
function glide(r, g, vx, vy) {
  const dx = g.x - r.g.x, dy = g.y - r.g.y, way = Math.hypot(dx, dy);
  const speed = way > 2 ? clamp(((vx || 0) * dx + (vy || 0) * dy) / way / way, 0, 24) : 0;
  spring(0.46, 0.84, () => put(r, g), speed);
  if (r.before === null) { r.rest[area(r).way] = g; if (!area(r).way) places.set(r.id, g); }
}
// A finger can take hold of a window that is still on its way: from there on it is where the eye sees it.
function grab(r) {
  try {
    const seen = r.card.layer().presentationLayer();
    if (!seen) return;
    const [cx, cy] = seen.position(), s = Number(seen.call("valueForKeyPath:", "transform.scale.x"));
    if (!(s > 0.05 && s < 2)) return;
    [r.card, r.shade, r.tools].forEach(v => v.layer().removeAllAnimations());
    put(r, { x: cx - W * s / 2, y: cy - H * s / 2, s });
  } catch (e) { }
}

// ---- what a window is made of ----
function gesture(type, name, view, r) {
  const g = make(type).call("initWithTarget:action:", target, ACTION);
  g.setName_(NAME + name);
  view.addGestureRecognizer_(g);
  owners.set(key(view), r);
  return g;
}
const box = frame => make("UIView").initWithFrame_(frame || [0, 0, 10, 10]);
const middleOf = (view, frame) => { view.setBounds_([0, 0, frame[2], frame[3]]); view.setCenter_([frame[0] + frame[2] / 2, frame[1] + frame[3] / 2]); };
function round(view, radius) { view.layer().setCornerRadius_(radius); view.layer().setCornerCurve_("continuous"); }
function surface(r) {                                         // takes touches and is not seen. Not clear: iOS gives the touches on a clear view to the app below
  const view = box();
  view.setBackgroundColor_(paint([0.5, 0.5, 0.5], 0.02));
  if (has(view.layer(), "setHitTestsAsOpaque:")) view.layer().setHitTestsAsOpaque_(true);
  r.tools.addSubview_(view);
  return view;
}
function glass() {                                            // Liquid Glass, or the blur of earlier systems
  const g = cls("UIGlassEffect"), effect = g ? g.call("effectWithStyle:", 0) : cls("UIBlurEffect").call("effectWithStyle:", 8);
  if (g) effect.setInteractive_(true);
  const view = make("UIVisualEffectView").initWithEffect_(effect), c = cls("UICornerConfiguration");
  if (g && c && has(view, "setCornerConfiguration:")) view.setCornerConfiguration_(c.capsuleConfiguration());
  else view.setClipsToBounds_(true);
  return view;
}
// Dark on light and light on dark, whatever lies below: what is behind it without its colours, turned round and with more contrast.
function ink(view) {
  try {
    const filter = (type, name, v) => { const f = cls("CAFilter").filterWithType_(type); if (!f) throw new Error(type); if (name) f.setValue_forKey_(v, name); return f; };
    const layer = cls("CABackdropLayer").layer();
    layer.setFilters_([filter("gaussianBlur", "inputRadius", 6), filter("colorSaturate", "inputAmount", 0), filter("colorInvert"), filter("colorBrightness", "inputAmount", 0.12), filter("colorContrast", "inputAmount", 5)]);
    view.layer().addSublayer_(layer);
    return layer;
  } catch (e) {
    view.setBackgroundColor_(color("systemGrayColor"));
    return null;
  }
}
const iconOf = id => cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", id, 2, device.scale);
const symbol = (name, size, weight) => cls("UIImage").call("systemImageNamed:withConfiguration:", name, cls("UIImageSymbolConfiguration").call("configurationWithPointSize:weight:", size, weight));
const say = (vi, en) => vietnamese ? vi : en;

function inspect(view) {                                      // the parts of a window of MilkyWay, or null if it is not as it is known
  const id = String(ask(view, "bundleIdentifier") || "");
  const parts = listed(view.subviews()), at = parts.findIndex(p => { const q = p.frame(); return q[1] === 0 && q[3] > 0 && q[3] <= BAR; });
  const bar = parts[at], main = parts.find((p, i) => i !== at);
  const gap = main ? listed(view.constraints()).find(c => c.firstAttribute() === 3 && c.constant() > 0 && key(c.firstItem()) === key(main)) : null;        // 3: NSLayoutAttributeTop
  if (id && view.superview() && bar && gap && has(view, GONE)) return { id, view, bar, main, gap, height: gap.constant() };
  log("MilkyWay Fix: not the window that is known:", id || "no app", parts.length, "parts,", bar ? "a bar," : "no bar,", gap ? "a gap" : "no gap");
  return null;
}
function build(id, place) {                                   // a window without its app
  const r = { id, place, view: null, born: Date.now(), g: null, fitted: 0, dots: [], open: false, turn: 0,
    rest: [null, null], way: 0, before: null,                 // where it lay, upright and on its side; and before the keyboard came
    away: false, aside: false, clear: false, busy: false, start: null, bent: false };
  try { dress(r); known.set(id, r); return r; } catch (e) {
    log("MilkyWay Fix: windows stay as they are:", String(e));
    [r.shade, r.card, r.tools].forEach(v => { if (v) v.removeFromSuperview(); });
    owners.forEach((o, k) => { if (o === r) owners.delete(k); });
    return null;
  }
}
function fill(r, parts) {                                     // MilkyWay's view: the whole card, and nothing of its own bar
  const { view, gap, bar, main } = parts;
  if (r.view) { dressed.delete(key(r.view)); r.view.removeFromSuperview(); }           // the same app once more: MilkyWay has one process to look after for both
  Object.assign(r, parts);
  dressed.add(key(view));
  r.card.insertSubview_atIndex_(view, 0);
  view.setAutoresizingMask_(0);
  view.setFrame_([0, 0, W, H]);
  view.layer().setCornerRadius_(0);
  gap.setConstant_(0);
  bar.setHidden_(true);
  main.setBackgroundColor_(color("systemBackgroundColor"));   // as an app looks that has just been opened, not grey
  view.layoutIfNeeded();
  view.setAlpha_(1);
  r.scene = null;
  try { r.scene = sceneOf(r.id); } catch (e) { }
}
function dress(r) {
  r.shade = box([0, 0, W - 2, H - 2]);                        // a body of its own, because the card cuts off what reaches beyond it
  r.shade.setBackgroundColor_(color("blackColor"));
  r.shade.setUserInteractionEnabled_(false);
  round(r.shade, ROUND);
  const s = r.shade.layer();
  s.setShadowOpacity_(0.34); s.setShadowRadius_(34); s.setShadowOffset_([0, 20]);
  r.card = box([0, 0, W, H]);
  r.card.setClipsToBounds_(true);
  r.card.setBackgroundColor_(color("systemBackgroundColor"));
  round(r.card, ROUND);
  r.tools = make("SBFTouchPassThroughView").initWithFrame_([0, 0, 10, 10]);
  // the home bar lies on the app and is scaled with it
  const wide = Math.round(W * 0.357);
  r.home = box([(W - wide) / 2, H - 13, wide, 5]);
  r.home.setUserInteractionEnabled_(false);
  const line = ink(r.home);
  if (line) { line.setFrame_([0, 0, wide, 5]); line.setCornerRadius_(2.5); line.setMasksToBounds_(true); line.setOpacity_(0.9); } else round(r.home, 2.5);
  r.card.addSubview_(r.home);
  r.edge = paint([0.5, 0.5, 0.5], 0.4);
  try { r.card.layer().setBorderColor_(r.edge.CGColor()); } catch (e) { }

  // what takes touches
  r.strip = surface(r);
  gesture("UIPanGestureRecognizer", "move", r.strip, r);
  gesture("UITapGestureRecognizer", "full", r.strip, r).setNumberOfTapsRequired_(2);
  gesture("UITapGestureRecognizer", "front", r.strip, r);
  r.sill = surface(r);
  gesture("UIPanGestureRecognizer", "home", r.sill, r);
  r.grip = surface(r);
  gesture("UIPanGestureRecognizer", "size", r.grip, r);
  corner(r);
  r.pad = surface(r);
  gesture("UITapGestureRecognizer", "dots", r.pad, r);
  gesture("UIPanGestureRecognizer", "move", r.pad, r);
  r.glass = glass();
  r.pad.addSubview_(r.glass);
  r.dots = LIGHTS.map((rgb, i) => {
    const dot = box(), sign = make("UIImageView").initWithImage_(symbol(SIGNS[i], 11, 8));
    dot.setUserInteractionEnabled_(false);
    dot.setIsAccessibilityElement_(true);
    dot.setAccessibilityLabel_([say("Đóng", "Close"), say("Thu nhỏ", "Minimize"), say("Toàn màn hình", "Full Screen")][i]);
    sign.setTintColor_(paint([0, 0, 0], 0.62));
    sign.setContentMode_(4);
    sign.setAlpha_(0);
    dot.addSubview_(sign);
    r.glass.contentView().addSubview_(dot);
    return { view: dot, sign, rgb };
  });

  [r.shade, r.card, r.tools].forEach(v => r.place.addSubview_(v));
}
function corner(r) {                                          // the short arc at the lower right, as in iPadOS
  try {
    r.arc = { view: box([0, 0, 46, 46]), shape: cls("CAShapeLayer").layer() };
    r.arc.view.setUserInteractionEnabled_(false);
    r.arc.layer = ink(r.arc.view);
    if (!r.arc.layer) throw new Error("no ink");
    r.arc.layer.setFrame_([0, 0, 46, 46]);
    r.arc.shape.setFrame_([0, 0, 46, 46]);
    r.arc.shape.setFillColor_(null);
    r.arc.ink = color("blackColor");
    r.arc.shape.setStrokeColor_(r.arc.ink.CGColor());
    r.arc.shape.setLineWidth_(3.5);
    r.arc.shape.setLineCap_("round");
    r.arc.layer.setMask_(r.arc.shape);
    r.grip.addSubview_(r.arc.view);
  } catch (e) { if (r.arc) r.arc.view.removeFromSuperview(); r.arc = null; }
}
function fit(r, s) {                                          // all around a window that does not grow with it
  const w = W * s, h = H * s, strip = TOP * s, radius = ROUND * s, home = Math.max(LOW, 22) * s;
  r.fitted = s;
  r.tools.setBounds_([0, 0, w + 2 * EDGE, h + 2 * EDGE]);
  r.strip.setFrame_([EDGE, 0, w, EDGE + strip]);
  r.sill.setFrame_([EDGE, EDGE + h - home - 3, w - 34, home + 3 + EDGE]);
  r.grip.setFrame_([EDGE + w - 34, EDGE + h - 34, 46, 46]);
  r.card.layer().setBorderWidth_(0.4 / s);
  if (r.arc) {
    const inner = Math.max(radius - 5.5, 6), at = 34 - radius;
    r.arc.path = cls("UIBezierPath").call("bezierPathWithArcCenter:radius:startAngle:endAngle:clockwise:", [at, at], inner, 0.26, Math.PI / 2 - 0.26, true);        // (kept: what CGPath returns lives no longer than this)
    r.arc.shape.setPath_(r.arc.path.CGPath());
  }
  dots(r);
}
function dots(r) {
  const s = r.fitted, strip = TOP * s, h = clamp(strip * 0.8, 17, 24), left = Math.max(9, ROUND * s * 0.42);
  const g = r.open ? [6, 6, 124, 44] : [left, strip / 2 + 1 - h / 2, h * 1.95, h], d = r.open ? 28 : h * 0.31, step = r.open ? 38 : h * 0.5;
  r.pad.setFrame_(r.open ? [EDGE - 4, EDGE - 4, 144, 64] : [0, 0, EDGE + left + h * 1.95 + 12, EDGE + Math.max(strip, 26) + 2]);
  const o = r.open ? EDGE - 4 : 0;
  middleOf(r.glass, [EDGE - o + g[0], EDGE - o + g[1], g[2], g[3]]);
  if (!cls("UIGlassEffect")) round(r.glass, g[3] / 2);
  r.dots.forEach((dot, i) => {
    middleOf(dot.view, [g[2] / 2 + (i - 1) * step - d / 2, g[3] / 2 - d / 2, d, d]);
    dot.view.layer().setCornerRadius_(d / 2);
    middleOf(dot.sign, [d / 2 - 14, d / 2 - 14, 28, 28]);
    dot.sign.setAlpha_(r.open ? 1 : 0);
    dot.sign.setTransform_(r.open ? [1, 0, 0, 1, 0, 0] : [0.25, 0, 0, 0.25, 0, 0]);
  });
}
function spread(r, open) {                                    // the dots grow into buttons, and go back by themselves
  const turn = ++r.turn;
  if (r.open !== open) { r.open = open; spring(0.36, open ? 0.74 : 0.9, () => dots(r)); }
  if (open) after(3, () => { if (r.turn === turn && known.get(r.id) === r) spread(r, false); });
}
function front(r) {                                           // as in iPadOS only the window in front has its dots in colour
  if (lead !== r) [r.shade, r.card, r.tools].forEach(v => r.place.bringSubviewToFront_(v));
  lead = r;
  if (holder && holder.r !== r) release();
  known.forEach(o => {
    o.dots.forEach(dot => dot.view.setBackgroundColor_(o === r ? paint(dot.rgb) : color("systemGray2Color")));
    if (o.away) o.place.bringSubviewToFront_(o.chip);
  });
}

// ---- opening, putting away, closing ----
// The way iOS opens an app: the icon grows into it. square: the card as the icon, its picture over the app.
function square(r, rect) {
  const s = rect[2] / W, c = [rect[0] + rect[2] / 2, rect[1] + rect[3] / 2], k = s / r.fitted;
  r.card.setBounds_([0, 0, W, W]); r.shade.setBounds_([0, 0, W - 2, W - 2]);
  [r.card, r.shade].forEach(v => { v.setCenter_(c); v.setTransform_([s, 0, 0, s, 0, 0]); v.layer().setCornerRadius_(W * 0.235); });
  r.tools.setCenter_(c); r.tools.setTransform_([k, 0, 0, k, 0, 0]);
  r.bent = true;
}
function whole(r, g) {
  r.card.setBounds_([0, 0, W, H]); r.shade.setBounds_([0, 0, W - 2, H - 2]);
  [r.card, r.shade].forEach(v => v.layer().setCornerRadius_(ROUND));
  r.tools.setTransform_([1, 0, 0, 1, 0, 0]);
  put(r, g);
  r.bent = false;
}
function face(r) {                                            // the picture of the icon over the app
  if (r.face) return r.face;
  r.face = make("UIImageView").initWithImage_(iconOf(r.id));
  const b = r.card.bounds();
  r.face.setFrame_([0, 0, b[2], b[3]]);
  r.face.setAutoresizingMask_(18);                            // as large as the card on every step between the two
  r.face.setContentMode_(2);
  r.face.setClipsToBounds_(true);
  r.face.setUserInteractionEnabled_(false);
  r.face.setAlpha_(0);
  r.card.addSubview_(r.face);
  return r.face;
}
function rise(r, rect, g) {                                   // out of an icon
  const picture = face(r);
  r.away = false;
  [r.card, r.shade, r.tools].forEach(v => v.setHidden_(false));
  [r.card, r.shade, r.tools, picture].forEach(v => v.layer().removeAllAnimations());
  picture.setAlpha_(1); r.card.setAlpha_(1); r.shade.setAlpha_(0); r.tools.setAlpha_(0);
  if (r.fitted !== g.s) fit(r, g.s);
  square(r, rect);
  spring(0.5, 0.86, () => { whole(r, g); r.shade.setAlpha_(1); });
  fade(0.2, () => picture.setAlpha_(0), 0.05);
  fade(0.22, () => r.tools.setAlpha_(1), 0.24);
  front(r);
}
function iconAt(id) {                                         // where its icon is on the Home Screen, if that is what one sees
  if (covering().length) return null;
  const [, , w, h] = host.bounds();
  for (const v of views("SBIconView")) {
    if (String(ask(v, "applicationBundleIdentifierForShortcuts") || ask(v, "applicationBundleIdentifier") || "") !== id || !v.window()) continue;
    const q = has(v, "iconImageFrame") ? v.iconImageFrame() : v.bounds(), f = v.call("convertRect:toView:", q, null);
    if (f[2] > 20 && f[0] >= 0 && f[1] >= 0 && f[0] + f[2] <= w && f[1] + f[3] <= h) return f;
  }
  return null;
}
// What one sees until the app has drawn its first picture, as with every app that is opened: its icon on an empty screen.
function veil(r) {
  if (r.veil) return;
  r.veil = box([0, 0, W, H]);
  r.veil.setBackgroundColor_(color("systemBackgroundColor"));
  r.veil.setUserInteractionEnabled_(false);
  const icon = make("UIImageView").initWithImage_(iconOf(r.id));
  icon.setFrame_([W / 2 - 42, H / 2 - 42, 84, 84]);
  icon.setAlpha_(0);
  r.veil.addSubview_(icon);
  r.card.insertSubview_belowSubview_(r.veil, r.home);
  fade(0.3, () => icon.setAlpha_(1), 0.3);                    // only if it takes a while
}
const drawn = r => { const state = r.scene ? ask(r.scene, "contentState") : null; return state === null || state === 2; };     // 2: ready (as PullOver Pro asks it)
function unveil(r, waited) {
  const v = r.veil;
  if (!v || known.get(r.id) !== r) return;
  if (waited < 6 && !drawn(r)) return void after(0.06, () => guarded("veil", () => unveil(r, waited + 0.06)));
  r.veil = null;
  fade(0.24, () => v.setAlpha_(0), 0.08);
  after(0.4, () => v.removeFromSuperview());
}
function firstPlace(r, there) {                               // there: where MilkyWay shows it already
  const a = area(r), size = SIZES[pref("size")] || SIZES["Vừa"], n = known.size - 1;
  r.way = a.way;
  return within(r, there || places.get(r.id) || { x: a.r - W * size - 4 - 16 * (n % 3), y: a.t + 44 + 30 * (n % 4), s: size });
}
function show(r, g, rect) {
  r.rest[r.way] = g;
  if (rect) return rise(r, rect, g);
  put(r, { x: g.x + W * g.s * 0.06, y: g.y + H * g.s * 0.06, s: g.s * 0.88 });
  [r.card, r.shade, r.tools].forEach(v => v.setAlpha_(0));
  spring(0.42, 0.8, () => { put(r, g); r.card.setAlpha_(1); r.tools.setAlpha_(1); });
  fade(0.3, () => r.shade.setAlpha_(1), 0.12);
  front(r);
}
// Asked for in the menu of an icon. MilkyWay starts the app first and can need a second or more for it: the window opens at once.
function expect(id) {
  const old = known.get(id);
  if (old) return old.away ? comeBack(old) : front(old);
  if (!host || host.isHidden() || !id) return;
  refused.delete(id);
  const holder = listed(host.subviews()).find(v => kind(v).startsWith("MWPassthroughView")), r = build(id, holder || host);
  if (!r) return;
  veil(r);
  let rect = null;
  try { rect = iconAt(id); } catch (e) { }
  show(r, firstPlace(r), rect);
  after(8, () => guarded("menu", () => { if (known.get(id) === r && !r.view) close(r); }));       // it has given up
}
function appear(view, seen) {                                 // a new window of MilkyWay; seen: it was there before this script
  const f = view.frame(), parts = inspect(view), place = view.superview();
  let r = parts && known.get(parts.id);
  if (parts && !r && Date.now() < (refused.get(parts.id) || 0)) { refused.delete(parts.id); return view.call(GONE, null); }
  const expected = !!r, again = r && r.view;
  if (parts && !r) r = build(parts.id, place);
  if (!r) { strange.add(key(view)); view.setAlpha_(1); return; }
  fill(r, parts);
  log("MilkyWay Fix: a window for", r.id);
  if (!drawn(r)) veil(r);
  unveil(r, 0);
  if (again) return r.away ? comeBack(r) : front(r);          // asked for once more
  if (expected) return;
  let rect = null;
  if (!seen) try { rect = iconAt(r.id); } catch (e) { }
  show(r, firstPlace(r, seen ? { x: f[0], y: f[1], s: f[2] / W } : null), rect);
}
function chipAt(r, side, y) {                                 // beside no other icon that has been put away
  const a = area(r), taken = [...known.values()].filter(o => o !== r && o.away && o.side === side).map(o => o.chipY);
  let to = clamp(y, a.t + CHIP / 2, a.b - CHIP / 2 - 20);
  for (let i = 0; i < 12 && taken.some(t => Math.abs(t - to) < CHIP + 8); i++) { to += CHIP + 10; if (to > a.b - CHIP / 2) to = a.t + CHIP / 2; }
  return [side ? a.r - CHIP / 2 : a.l + CHIP / 2, to];
}
function putAway(r, side, y, speed) {
  if (r.away || r.busy) return;
  release(r);
  r.before = null;
  r.keep = within(r, r.start || r.g);
  const [x, cy] = chipAt(r, side, y), picture = face(r), rect = [x - CHIP / 2, cy - CHIP / 2, CHIP, CHIP];
  r.away = true; r.side = side; r.chipY = cy; r.open = false; r.turn++;
  if (!r.chip) chip(r);
  r.chip.setCenter_([x, cy]);
  r.chip.setAlpha_(0);
  r.chip.setHidden_(false);
  r.place.bringSubviewToFront_(r.chip);
  fade(0.1, () => r.tools.setAlpha_(0));
  fade(0.16, () => picture.setAlpha_(1), 0.06);
  fade(0.14, () => r.shade.setAlpha_(0), 0.1);
  spring(0.44, 0.86, () => square(r, rect), speed);
  const turn = r.turn;
  after(0.34, () => guarded("put away", () => {
    if (!r.away || r.turn !== turn) return;
    fade(0.1, () => r.chip.setAlpha_(1));
    tick(3);
    after(0.14, () => guarded("put away", () => { if (r.away && r.turn === turn) [r.card, r.shade, r.tools].forEach(v => v.setHidden_(true)); }));
  }));
  const next = [...known.values()].reverse().find(o => o !== r && !o.away);
  if (next) front(next); else lead = null;
}
function chip(r) {
  r.chip = make("SBFTouchPassThroughView").initWithFrame_([0, 0, CHIP + 24, CHIP + 24]);
  r.icon = make("UIImageView").initWithImage_(iconOf(r.id));
  r.icon.setFrame_([12, 12, CHIP, CHIP]);
  r.icon.setUserInteractionEnabled_(true);
  const l = r.icon.layer();
  l.setShadowOpacity_(0.3); l.setShadowRadius_(9); l.setShadowOffset_([0, 4]);
  r.chip.addSubview_(r.icon);
  gesture("UITapGestureRecognizer", "back", r.icon, r);
  gesture("UIPanGestureRecognizer", "carry", r.icon, r);
  gesture("UILongPressGestureRecognizer", "edit", r.icon, r);
  r.badge = glass();                                          // as on the Home Screen while its icons are being moved
  middleOf(r.badge, [0, 0, 26, 26]);
  if (!cls("UIGlassEffect")) round(r.badge, 13);
  const sign = make("UIImageView").initWithImage_(symbol("xmark", 10, 8));
  sign.setTintColor_(color("labelColor")); sign.setContentMode_(4); sign.setFrame_([0, 0, 26, 26]);
  r.badge.contentView().addSubview_(sign);
  r.badge.setAlpha_(0);
  r.badge.setHidden_(true);
  r.chip.addSubview_(r.badge);
  gesture("UITapGestureRecognizer", "drop", r.badge, r);
  r.place.addSubview_(r.chip);
}
function badge(r, shown) {
  const turn = ++r.turn;
  if (shown) { r.badge.setHidden_(false); r.badge.setTransform_([0.4, 0, 0, 0.4, 0, 0]); tick(1); after(4, () => { if (r.turn === turn && r.away) badge(r, false); }); }
  spring(0.34, 0.7, () => { r.badge.setAlpha_(shown ? 1 : 0); r.badge.setTransform_(shown ? [1, 0, 0, 1, 0, 0] : [0.4, 0, 0, 0.4, 0, 0]); });
  if (!shown) after(0.3, () => guarded("badge", () => { if (r.turn === turn) r.badge.setHidden_(true); }));
}
function comeBack(r) {
  if (!r.away || r.busy) return;
  const [x, y] = r.chip.center();
  r.turn++;
  r.chip.setAlpha_(0); r.chip.setHidden_(true); r.badge.setHidden_(true); r.badge.setAlpha_(0);
  rise(r, [x - CHIP / 2, y - CHIP / 2, CHIP, CHIP], within(r, r.keep || r.g));
}
const press = r => { if (r.view) r.view.call(GONE, null); else refused.set(r.id, r.born + 7000); };       // MilkyWay looks for an app for 6 seconds: its window may still come
function drop(r) {
  release(r);
  [r.card, r.shade, r.tools, r.chip].forEach(v => { if (v) v.removeFromSuperview(); });
  owners.forEach((o, k) => { if (o === r) owners.delete(k); });
  if (r.view) dressed.delete(key(r.view));
  if (known.get(r.id) === r) known.delete(r.id);
  if (lead === r) { lead = null; const next = [...known.values()].reverse().find(o => !o.away); if (next) front(next); }
}
function close(r, to) {                                       // to: thrown up with the home bar, { x, y, s }
  if (r.busy) return;
  r.busy = true;
  r.turn++;
  release(r);
  if (!r.away && r.before === null) places.set(r.id, within(r, r.start || r.g));
  const g = to || { x: r.g.x + W * r.g.s * 0.07, y: r.g.y + H * r.g.s * 0.07, s: r.g.s * 0.86 };
  fade(0.1, () => { r.tools.setAlpha_(0); r.shade.setAlpha_(0); });
  if (r.away) spring(0.3, 0.9, () => { r.chip.setAlpha_(0); r.chip.setTransform_([0.5, 0, 0, 0.5, 0, 0]); });
  else spring(0.36, 1, () => lay(r, g));
  fade(0.2, () => r.card.setAlpha_(0), to ? 0.06 : 0);
  after(0.3, () => guarded("close", () => { press(r); drop(r); }));
}
// The app itself, on the whole screen: with its clock, its home bar and all. The window grows to the size of the screen, its
// content goes behind the icon as in iPadOS while a window changes, and below that the app is opened the usual way.
// MilkyWay lets go of the app first: it would send an app to the background that is in front by then.
function full(r) {
  if (r.busy || r.away || !r.view) return;
  r.busy = true;
  r.turn++;
  release(r);
  const id = r.id, a = area(r), veil = make("UIVisualEffectView").initWithEffect_(null), plain = box([0, 0, W, H]), icon = make("UIImageView").initWithImage_(iconOf(id));
  veil.setFrame_([0, 0, W, H]);
  plain.setBackgroundColor_(color("systemBackgroundColor")); plain.setAlpha_(0);
  icon.setFrame_([W / 2 - 42, H / 2 - 42, 84, 84]); icon.setAlpha_(0); icon.setTransform_([0.8, 0, 0, 0.8, 0, 0]);
  veil.contentView().addSubview_(plain); veil.contentView().addSubview_(icon);
  r.card.addSubview_(veil);
  front(r);
  fade(0.12, () => r.tools.setAlpha_(0));
  const s = a.way ? Math.min(a.w / W, a.h / H) : 1;
  spring(0.48, 0.92, () => { lay(r, { x: (a.w - W * s) / 2, y: (a.h - H * s) / 2, s }); veil.setEffect_(cls("UIBlurEffect").call("effectWithStyle:", 8)); icon.setAlpha_(1); icon.setTransform_([1, 0, 0, 1, 0, 0]); });
  fade(0.2, () => plain.setAlpha_(1), 0.24);
  after(0.46, () => guarded("full screen", () => {
    r.shade.setHidden_(true);                                 // it would shine through the card that fades
    press(r);
    app().call("launchApplicationWithIdentifier:suspended:", id, false);
    let tries = 0;
    const wait = () => guarded("full screen", () => {
      if (frontApp() !== id && !covering().includes(id) && ++tries < 20) return after(0.1, wait);
      after(0.4, () => guarded("full screen", () => { fade(0.26, () => { r.card.setAlpha_(0); r.shade.setAlpha_(0); }); after(0.3, () => guarded("full screen", () => drop(r))); }));
    });
    after(0.15, wait);
  }));
}
function restore(r) {                                         // MilkyWay's window as MilkyWay made it
  release(r);
  if (!r.view) return drop(r);
  r.place.addSubview_(r.view);
  const g = within(r, (r.away && r.keep) || r.g);
  r.gap.setConstant_(r.height);
  r.bar.setHidden_(false);
  r.view.layer().setCornerRadius_(5);
  r.view.setFrame_([g.x, g.y, W * g.s, H * g.s + r.height]);
  r.view.setAlpha_(1);
  drop(r);
}

// ---- touches ----
function moved(r, pan, state) {
  if (state === 1) {
    spread(r, false); front(r); grab(r);
    r.before = null;
    r.start = r.g;
    pan.call("setTranslation:inView:", [0, 0], r.place);
  }
  if (!r.start) return;
  const a = area(r), { s } = r.start;
  if (state <= 2) {
    const [dx, dy] = pan.call("translationInView:", r.place);
    return put(r, { x: r.start.x + dx, y: soft(r.start.y + dy, a.t, a.b - H * s), s });
  }
  const [vx, vy] = pan.call("velocityInView:", r.place), w = W * s, x = r.g.x + vx * 0.16, y = r.g.y + vy * 0.16;
  // Away to the side: pushed out by a third of its width, or flicked while it lies there. A flick from the middle only brings it there.
  const out = Math.max(-r.g.x, r.g.x + w - a.w) / w, side = r.g.x + w / 2 > a.w / 2 ? 1 : 0, outward = side ? vx : -vx;
  if (pref("throw") && ((out > 0.33 && outward > -200) || (outward > 900 && outward > 2 * Math.abs(vy) && (side ? r.start.x + w > a.w - 50 : r.start.x < 50)))) { putAway(r, side, r.g.y + H * s / 2 + vy * 0.1, clamp(Math.abs(vx) / 260, 0, 12)); r.start = null; return; }
  const g = within(r, { x, y, s }), right = a.r - w;
  if (g.x - a.l < 26) g.x = a.l; else if (right - g.x < 26) g.x = right;               // it likes the sides
  r.start = null;
  glide(r, g, vx, vy);
}
function sized(r, pan, state) {
  if (state === 1) { spread(r, false); front(r); grab(r); r.before = null; r.start = r.g; r.limit = false; pan.call("setTranslation:inView:", [0, 0], r.place); }
  if (!r.start) return;
  const a = area(r), low = Math.min(LEAST, most(a)), high = most(a);
  if (state <= 2) {
    const [dx, dy] = pan.call("translationInView:", r.place), want = ((W * r.start.s + dx) * W + (H * r.start.s + dy) * H) / (W * W + H * H);         // the corner stays as close to the finger as its shape allows
    const s = soft(want * W, low * W, high * W) / W, limit = want < low || want > high;
    if (limit && !r.limit) tick(0);
    r.limit = limit;
    return put(r, { x: Math.min(r.start.x, a.r - W * s), y: Math.max(a.t, Math.min(r.start.y, a.b - H * s)), s });          // at an edge of the screen it grows the other way
  }
  r.start = null;
  glide(r, within(r, r.g));
}
function homed(r, pan, state) {                               // as one leaves an app: the window hangs on the finger by its lower edge
  if (state === 1) { spread(r, false); front(r); grab(r); r.start = r.g; pan.call("setTranslation:inView:", [0, 0], r.place); }
  if (!r.start) return;
  const g = r.start, [dx, dy] = pan.call("translationInView:", r.place), up = Math.max(-dy, 0), s = g.s * (1 - 0.5 * (1 - 1 / (1 + up / 260)));
  const at = { x: g.x + W * g.s / 2 + dx * 0.9 - W * s / 2, y: g.y + H * g.s + (dy < 0 ? dy * 0.92 : soft(dy, 0, 0)) - H * s, s };
  if (state <= 2) { r.tools.setAlpha_(clamp(1 - up / 50, 0, 1)); return lay(r, at); }
  const [, vy] = pan.call("velocityInView:", r.place);
  if (state === 3 && dy < -24 && (vy < -260 || (dy < -110 && vy < 120))) {
    if (pref("swipe") === "Thu nhỏ") { const a = area(r), side = at.x + W * s / 2 > a.w / 2 ? 1 : 0; putAway(r, side, at.y + H * s / 2); r.start = null; return; }
    close(r, { x: at.x + W * s * 0.2, y: at.y - clamp(-vy * 0.12, 60, 240), s: s * 0.6 });
    r.start = null;
    return;
  }
  r.start = null;
  fade(0.2, () => r.tools.setAlpha_(1));
  glide(r, r.before === null ? within(r, g) : g);
}
function carried(r, pan, state) {
  if (!r.away) return;
  if (state === 1) { if (r.badge.alpha() > 0) badge(r, false); r.hold = r.chip.center(); pan.call("setTranslation:inView:", [0, 0], r.place); spring(0.3, 0.7, () => r.icon.setTransform_([1.08, 0, 0, 1.08, 0, 0])); }
  if (!r.hold) return;
  if (state <= 2) { const [dx, dy] = pan.call("translationInView:", r.place); return r.chip.setCenter_([r.hold[0] + dx, r.hold[1] + dy]); }
  const [vx, vy] = pan.call("velocityInView:", r.place), [x, y] = r.chip.center(), a = area(r);
  r.hold = null;
  r.side = x + vx * 0.14 > a.w / 2 ? 1 : 0;
  const to = chipAt(r, r.side, y + vy * 0.14), dx = to[0] - x, dy = to[1] - y, way = Math.hypot(dx, dy);
  r.chipY = to[1];
  spring(0.44, 0.76, () => { r.chip.setCenter_(to); r.icon.setTransform_([1, 0, 0, 1, 0, 0]); }, way > 2 ? clamp((vx * dx + vy * dy) / way / way, 0, 24) : 0);
  after(0.2, () => tick(3));
}
function tapped(r, tap) {
  if (!r.open) { front(r); spread(r, true); return tick(0); }
  const [x] = tap.call("locationInView:", r.glass), i = clamp(Math.floor((x - 5) / 38), 0, 2);
  const dot = r.dots[i].view;
  dot.setAlpha_(0.55);
  fade(0.25, () => dot.setAlpha_(1));
  if (i === 0) return close(r);
  if (i === 2) return full(r);
  spread(r, false);
  const a = area(r), side = r.g.x + W * r.g.s / 2 > a.w / 2 ? 1 : 0;
  putAway(r, side, r.g.y + H * r.g.s / 2);
}
function touched(name, g) {
  const r = owners.get(key(g.view())), state = g.call("state");
  if (!r || (r.busy && !r.start)) return;
  if (name === "move") return moved(r, g, state);
  if (name === "size") return sized(r, g, state);
  if (name === "home") return homed(r, g, state);
  if (name === "carry") return carried(r, g, state);
  if (name === "edit") { if (state === 1 && r.away) badge(r, true); return; }
  if (state !== 3) return;
  if (name === "dots") return tapped(r, g);
  if (name === "full") return full(r);
  if (name === "front") { spread(r, false); return front(r); }
  if (name === "back") return r.badge.alpha() > 0.5 ? badge(r, false) : comeBack(r);
  if (name === "drop") return close(r);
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
// for as long as they are open, and so does this if it is asked to. SpringBoard ends if it is asked to lock it to nothing.
function give(r) {
  release();
  const s = sceneOf(r.id), focus = app().keyboardFocusController(), to = s && cls("SBKeyboardFocusTarget").call("targetForFBScene:", s);
  if (!to || !has(focus, "deferFromSBWindowScene:toTarget:lockReason:")) return log("MilkyWay Fix: no keyboard for", r.id, !s ? "no scene" : !to ? "no process" : "no method");
  const lock = focus.call("deferFromSBWindowScene:toTarget:lockReason:", scene, to, cls("SBKeyboardFocusLockReason").transientOverlayOwningKeyboard());
  if (!lock) return log("MilkyWay Fix: the keyboard was refused");
  whenGone(lock, "invalidate", 0);
  holder = { r, lock };
}
function release(r) {                                         // r: only if it is this window's
  if (!holder || (r && holder.r !== r)) return;
  const h = holder;
  holder = null;
  h.lock.invalidate();
}
// The app in a window leaves room for the keyboard as if it had the whole screen. So the window goes up until that room lies
// behind the real keyboard, and comes back after.
function dodge(r) {
  if (r.away || r.busy || r.start || area(r).way) return;
  if (keyTop !== null) {
    const y = Math.max(area(r).t, keyTop * (1 - r.g.s));
    if (r.g.y <= y + 1) return;
    if (r.before === null) r.before = r.g;
    spring(0.4, 0.95, () => put(r, { x: r.g.x, y, s: r.g.s }));
  } else if (r.before !== null) {
    const g = r.before;
    r.before = null;
    spring(0.42, 0.95, () => put(r, within(r, { x: r.g.x, y: g.y, s: r.g.s })));
  }
}
function keyboardAt(up, frame) {
  const [, , w, h] = frame || [0, 0, 0, 0], top = up && w >= W - 1 && h > 100 && h < H - 100 ? H - h : null;
  if (top === keyTop) return;
  keyTop = top;
  if (on && pref("avoid")) known.forEach(r => guarded("keyboard", () => dodge(r)));
}

// ---- the way up ----
// MilkyWay turns its windows as the phone is turned: even on the Home Screen, which stays as it is, and with the rotation locked.
// A window belongs to what is on the screen, so here it turns when that does.
function steer(ours) {
  if (!host || host.rootViewController() || !has(app(), "activeInterfaceOrientation")) return;            // (with a second display MilkyWay already does it that way)
  const center = cls("NSNotificationCenter").defaultCenter();
  center.call("removeObserver:name:object:", host, TURNED, null);
  if (!ours) center.call("addObserver:selector:name:object:", host, "deviceOrientationDidChange:", TURNED, null);
  turned = ours ? 9 : null;
}
function turn() {
  if (turned === null) return;
  const o = Number(app().activeInterfaceOrientation()), to = o === 3 ? 1 : o === 4 ? -1 : 0, first = turned === 9;       // 3, 4: landscape, the home bar at the right, at the left
  if (to === turned) return;
  turned = to;
  const change = () => { host.setTransform_(to ? [0, to, -to, 0, 0, 0] : [1, 0, 0, 1, 0, 0]); host.setFrame_([0, 0, W, H]); };
  if (first) change(); else spring(0.5, 0.95, change);
}

// ---- looking ----
const frontApp = () => { const a = ask(app(), "_accessibilityFrontMostApplication"); return a ? String(a.bundleIdentifier()) : ""; };
// The answer above costs little, but may name an app that MilkyWay has made known as one in front. This one is sure: the apps
// SpringBoard shows over the whole screen in a view of its own.
const covering = () => views("SBDeviceApplicationSceneView").filter(v => {
  const w = v.window();
  if (!w || w.isHidden() || (host && key(w) === key(host))) return false;
  const f = v.call("convertRect:toView:", v.bounds(), null);
  return Math.min(f[2], f[3]) >= W - 1 && Math.max(f[2], f[3]) >= H - 1;
}).map(v => { const a = ask(v, "application"); return a ? String(a.bundleIdentifier()) : ""; });
function fresh(view) {                                        // MilkyWay has laid a new window into its own: not seen until it is dressed
  view.setAlpha_(0);
  after(0.02, () => { if (!dressed.has(key(view))) { try { if (on) appear(view); else view.setAlpha_(1); } catch (e) { view.setAlpha_(1); guarded("window", () => { throw e; }); } } });
}
function search() {
  if (Date.now() - searched < 3000) return false;
  searched = Date.now();
  const c = cls("MWPassthroughWindow"), w = has(c, "sharedInstance") ? c.sharedInstance() : null;
  if (!w || w.isHidden()) return false;                       // MilkyWay is off, or jinsb has ended and its window went with it
  if (host && key(host) === key(w)) { host = w; return true; }
  release();
  known.clear(); dressed.clear(); owners.clear(); strange.clear();
  host = w;
  const inset = listed(w.safeAreaInsets());
  TOP = Math.max(20, ...inset); LOW = TOP > 30 ? 34 : 0;
  ROUND = Number(ask(scene.screen(), "_displayCornerRadius")) || (LOW ? 47 : 12);
  if (!watched) {
    watched = true;
    for (const name of ["MWPassthroughWindow", "MWPassthroughView"]) if (cls(name)) hook(name, "didAddSubview:", (self, orig, view) => { orig(); guarded("new window", () => { if (on && view && kind(view).startsWith("MWWindowView") && !dressed.has(key(view))) fresh(view); }); });
  }
  turned = null;
  guarded("turning", () => steer(true));
  log("MilkyWay Fix: MilkyWay found; top", TOP, "round", ROUND);
  return true;
}
function look() {
  if (!on) return;
  if (!host || host.isHidden()) { release(); if (!search()) return; }
  guarded("turning", turn);
  const walk = (place, depth) => listed(place.subviews()).forEach(view => {
    const name = kind(view);
    if (name.startsWith("MWWindowView")) { if (!dressed.has(key(view)) && !strange.has(key(view)) && view.alpha() > 0) appear(view, true); }
    else if (name.startsWith("MWPassthroughView") && depth < 3) walk(view, depth + 1);          // with a second display its windows lie in one more view
  });
  walk(host, 0);
  const now = known.size ? frontApp() : "", sure = Date.now() - asked > 900;
  let whole = null;
  if (pref("lock") && !locked && !holder && lead && !(lead.away || lead.aside || lead.busy) && Date.now() - gave > 3000) { gave = Date.now(); guarded("keyboard", () => give(lead)); }
  known.forEach(r => guarded("look", () => {
    if (r.busy || !r.view) return;
    if (!r.view.superview()) return drop(r);                  // MilkyWay has closed it
    if (r.scene && !r.scene.isValid()) return close(r);       // its app has ended
    if (now !== r.id) r.clear = true;                         // (a window can be made out of the very app that is being left)
    if (sure && (r.aside || now === r.id)) { asked = Date.now(); whole = whole || covering(); if (!whole.includes(r.id)) r.clear = true; }
    if (whole && r.clear && whole.includes(r.id) !== r.aside) {          // its app is open on the whole screen: the window steps aside until it is left
      r.aside = !r.aside;
      if (r.aside) release(r);
      [r.card, r.shade, r.tools, r.chip].forEach(v => { if (v) v.setUserInteractionEnabled_(!r.aside); });
      fade(0.2, () => { const a = r.aside ? 0 : 1; if (r.away) r.chip.setAlpha_(a); else { r.card.setAlpha_(a); r.shade.setAlpha_(a); r.tools.setAlpha_(a); } });
    }
    if (r.start || r.hold) return;
    const a = area(r);
    if (r.way !== a.way) {                                    // the phone was turned: each way up has its own places
      r.way = a.way;
      if (r.away) { const to = chipAt(r, r.side, r.chipY); r.chipY = to[1]; spring(0.4, 0.9, () => r.chip.setCenter_(to)); } else { r.before = null; glide(r, within(r, r.rest[a.way] || r.g)); }
    } else if (!r.away && r.before === null && !near(r.g, within(r, r.g))) glide(r, within(r, r.g));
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
  guarded("touch", () => { if (on) touched(name.slice(NAME.length), recognizer); });
});
// The keyboard arbiter runs in SpringBoard and is told about the keyboard of every app.
hook("_UIKeyboardArbiterClientInputDestination", "_didHandleKeyboardClientChange:shouldConsiderSnapshottingKeyboard:isLocalEvent:", (self, orig, info) => {
  const handled = orig();
  guarded("keyboard", () => { if (info && host) keyboardAt(!!info.keyboardOnScreen() && !info.isFloating(), info.keyboardPosition()); });
  return handled;
});
// Nobody keeps the keyboard on the Lock Screen: a passcode may need it.
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => { orig(); guarded("lock", () => { locked = self.lockState() !== 0; if (locked) release(); }); });
// MilkyWay's line in the menu of an app icon: in the language of the phone, and with a sign like the others.
let sign = null;
hook("SBSApplicationShortcutItem", "localizedTitle", (self, orig) => { const title = orig(); return on && title === "Open in Window" ? say("Mở trong cửa sổ", "Open in Window") : title; });
hook("SBSApplicationShortcutItem", "icon", (self, orig) => {
  const icon = orig();
  if (icon || !on) return icon;
  try {
    if (String(self.type()) !== MENU) return icon;
    if (!sign) sign = make("SBSApplicationShortcutSystemIcon").initWithSystemImageName_("macwindow");
    return sign;
  } catch (e) { return icon; }
});
// Chosen there: MilkyWay reads from its line which app is meant, then has iOS start that app unseen. Both together say that a
// window is on its way. (A hook on the menu itself would not do: when jinsb injects again, MilkyWay's lies over it and asks nobody.)
let wish = "", wished = 0;
hook("SBSApplicationShortcutItem", "bundleIdentifierToLaunch", (self, orig) => {
  const id = orig();
  guarded("menu", () => { if (on && id && String(self.type()) === MENU) { wish = String(id); wished = Date.now(); } });
  return id;
});
hook("SpringBoard", "launchApplicationWithIdentifier:suspended:", (self, orig, id, unseen) => {
  const done = orig();
  guarded("menu", () => {
    if (!on || !unseen || !wish || String(id) !== wish || Date.now() - wished > 1000) return;
    const app = wish;
    wish = "";
    after(0.1, () => guarded("menu", () => expect(app)));
  });
  return done;
});
onPrefs(() => guarded("settings", () => { if (!pref("lock")) release(); gave = 0; }));
onSwitch(value => { on = !!value; guarded("turning", () => steer(on)); if (!on) { known.forEach(r => guarded("switch", () => restore(r))); known.clear(); dressed.clear(); owners.clear(); lead = null; } });
after(1.2, () => guarded("start", () => {
  scene = app().windowSceneManager().embeddedDisplayWindowScene();
  const size = scene.screen().bounds(), tongue = listed(cls("NSLocale").preferredLanguages())[0];
  W = Math.min(size[2], size[3]); H = Math.max(size[2], size[3]);
  vietnamese = !tongue || String(tongue).startsWith("vi");
  target = make(TARGET);
  log("MilkyWay Fix", VERSION, "ready on", device.model, "iOS", device.system, resident ? "" : "- jinsb is older than 2.4.0");
  const soon = "noteInterfaceOrientationChanged:duration:updateMirroredDisplays:force:logMessage:";
  if (has(app(), soon)) hook("SpringBoard", soon, (self, orig) => { orig(); after(0.02, () => guarded("look", look)); });              // (without it: a little later)
  every(0.35, () => guarded("look", look));
}));
