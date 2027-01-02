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
// And chat bubbles: when a messenger tells of a new message, its icon floats at the side of the screen, and the message is
// written in the red badge of the icon instead of in a banner of iOS. A tap on the icon shows its latest chats. A tap on one of them opens it as on Android: the icon goes up into the corner of its side, and the chat takes the
// screen below it. Icons that nobody uses go together into one that looks like a folder on the Home Screen; held, it shows them.
//
// How it is built: MilkyWay keeps what it is good at, the app itself. Its window view is laid into a card of the size of the
// screen, which is only ever scaled, as SpringBoard does it with the cards of the app switcher. So nothing of the app is laid
// out again while a window moves, and all motion is left to Core Animation.
//
// GPL-3.0. How a window is given the keyboard and how the keyboard's place is known follow PullOver Pro by c1d3r and Jond_ie
// (https://github.com/Jond-ie/jinsb-repo, GPL-3.0). MilkyWay Reborn itself is part of jinsb by 34306.
const VERSION = "0.11";
const TARGET = "SBFloatingDockController", ACTION = "handlePresentFloatingDockHoverGesture:", NAME = "mwfix.";        // takes our gestures; the object is never set up
const MENU = "com.milkyway.reborn.openwindow";                // MilkyWay's line in the menu of an app icon
const BAR = 40;                                               // MilkyWay's title bar is lower than this
const GONE = "closeButtonAction:";                            // what its red button does: it lets go of the app
const TURNED = "UIDeviceOrientationDidChangeNotification";
const EDGE = 12;                                              // what is ours around a window reaches so far beyond it
const CHIP = 58;                                              // a window that is put away: the icon of its app
const LEAST = 0.4;                                            // the smallest window, as a part of the screen
const KEYBOARD = 0.398;                                       // and the part of the screen an app keeps free for the keyboard
const ROW = 64, FOOT = 48, WIDE = 300;                        // the list beside a bubble: a chat, the line below, all of it
const ONE = [1, 0, 0, 1, 0, 0];
const SMALL = 44;                                             // an icon in the corner, above a chat that is open
const REST = 3000;                                            // so long nobody has used the icons: into the folder
const MINI = 13.4, GAP = 3.3;                                 // an icon in the folder, three in a row as on the Home Screen, and the room between two
const CELL = [86, 92];                                        // and one in the open folder, with its name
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
const talks = new Map();                                      // app -> its latest chats, the newest first, see told()
let pack = null, used = 0;                                    // the folder, see gather(); when the icons were used last
let stage = null;                                             // the chat that is open below its icon: { r, back, order, now, under }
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
const unseen = () => paint([0.5, 0.5, 0.5], 0.02);            // not clear: iOS gives the touches on a clear view to the app below
function catcher(view) {                                      // takes touches and is not seen
  view.setBackgroundColor_(unseen());
  if (has(view.layer(), "setHitTestsAsOpaque:")) view.layer().setHitTestsAsOpaque_(true);
  return view;
}
function surface(r) {
  const view = catcher(box());
  r.tools.addSubview_(view);
  return view;
}
function glass(radius) {                                      // Liquid Glass, or the blur of earlier systems; its ends are round if no radius is given
  const g = cls("UIGlassEffect"), effect = g ? g.call("effectWithStyle:", 0) : cls("UIBlurEffect").call("effectWithStyle:", 8);
  if (g && !radius) effect.setInteractive_(true);
  const view = make("UIVisualEffectView").initWithEffect_(effect), c = cls("UICornerConfiguration");
  if (g && c && has(view, "setCornerConfiguration:")) view.setCornerConfiguration_(radius ? c.call("configurationWithUniformRadius:", cls("UICornerRadius").call("fixedRadius:", radius)) : c.capsuleConfiguration());
  else { view.setClipsToBounds_(true); if (radius) round(view, radius); }
  return view;
}
function label(points, weight, tint, frame, text) {
  const l = make("UILabel").initWithFrame_(frame);
  l.setFont_(cls("UIFont").call("systemFontOfSize:weight:", points, weight));
  l.setTextColor_(tint);
  l.setText_(text || "");
  return l;
}
function picture(name, points, weight, tint, frame) {
  const v = make("UIImageView").initWithImage_(symbol(name, points, weight));
  v.setTintColor_(tint); v.setContentMode_(4); v.setFrame_(frame);
  return v;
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
  lent.add(r.id);
  dressed.add(key(view));
  r.card.insertSubview_atIndex_(view, 0);
  view.setAutoresizingMask_(0);
  view.setFrame_([0, 0, W, H]);
  if (r.cut) view.setCenter_([W / 2, H / 2 - r.cut]);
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
    if (o.away && !o.packed) o.place.bringSubviewToFront_(o.chip);
  });
  if (pack) lift();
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
  if (!r.cut) return;
  r.cut = 0;                                                  // it was a chat on the whole screen before
  [r.view, r.veil].forEach(v => { if (v) v.setCenter_([W / 2, H / 2]); });
  r.card.layer().setBorderWidth_(0.4 / g.s);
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
  if ((!v && !r.talk) || known.get(r.id) !== r) return;
  if (waited < 6 && (!drawn(r) || (r.cold && waited < 0.42))) return void after(0.06, () => guarded("veil", () => unveil(r, waited + 0.06)));
  const wait = deliver(r) ? 0.5 : 0;                          // so that one sees the chat, and not how the app gets there
  if (!v) return;
  r.veil = null;
  fade(0.24, () => v.setAlpha_(0), 0.08 + wait);
  after(0.4 + wait, () => v.removeFromSuperview());
}
function firstPlace(r, there) {                               // there: where MilkyWay shows it already
  const a = area(r), size = SIZES[pref("size")] || SIZES["Vừa"], n = [...known.values()].filter(o => o !== r && !o.away).length;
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
  if (old && onStage(old)) return;
  if (old) return old.away ? comeBack(old, true) : front(old);
  if (!host || host.isHidden() || !id) return;
  refused.delete(id);
  const holder = listed(host.subviews()).find(v => kind(v).startsWith("MWPassthroughView")), r = build(id, holder || host);
  if (!r) return;
  veil(r);
  let rect = null;
  try { rect = iconAt(id); } catch (e) { }
  show(r, firstPlace(r), rect);
  patience(r);
}
const patience = r => { const { born } = r; after(8, () => guarded("menu", () => { if (known.get(r.id) === r && !r.view && born && r.born === born) close(r); })); };       // MilkyWay has given up
function appear(view, seen) {                                 // a new window of MilkyWay; seen: it was there before this script
  const f = view.frame(), parts = inspect(view), place = view.superview();
  let r = parts && known.get(parts.id);
  if (parts && !r && Date.now() < (refused.get(parts.id) || 0)) { refused.delete(parts.id); return view.call(GONE, null); }
  const expected = !!r, again = r && r.view;
  if (parts && !r) r = build(parts.id, place);
  if (!r) { strange.add(key(view)); view.setAlpha_(1); return; }
  fill(r, parts);
  log("MilkyWay Fix: a window for", r.id);
  const mine = r.view, bad = strayed(r);
  if (bad || !drawn(r)) veil(r);
  if (bad) after(0.02, () => guarded("start", () => { if (known.get(r.id) === r && r.view === mine) redo(r); }));
  [0.25, 0.9].forEach(s => after(s, () => guarded("picture", () => { if (known.get(r.id) === r && r.view === mine && (r.veil || r.cold)) freshen(r); })));
  [0.5, 1.5, 3, 6].forEach(s => after(s, () => guarded("start", () => { if (known.get(r.id) === r && r.view === mine && !r.busy && !r.start && !r.hold && strayed(r)) redo(r); })));
  after(1, () => { if (r.view === mine) r.cold = false; });
  if (!bad) unveil(r, 0);
  if (onStage(r)) return;
  if (again || (r.away && !r.born)) return r.away ? comeBack(r, true) : front(r);          // asked for once more, or there was only its bubble
  if (expected) return r.away ? doze(r, 0.1) : undefined;       // it was put away before it had come
  let rect = null;
  if (!seen) try { rect = iconAt(r.id); } catch (e) { }
  show(r, firstPlace(r, seen ? { x: f[0], y: f[1], s: f[2] / W } : null), rect);
}
function chipAt(r, side, y) {                                 // beside no other icon that has been put away
  const a = area(r), taken = [...[...known.values()].filter(o => o.away && !o.packed), pack].filter(o => o && o !== r && o.side === side).map(o => o.chipY);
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
  r.away = true; r.side = side; r.chipY = cy; r.open = false; r.turn++; used = Date.now();
  if (!r.chip) chip(r);
  count(r);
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
  if (keyTop !== null) doze(r, 0.5);                          // put away while typing. Otherwise it goes on as before: it may be playing something
  clearUp();
}
function chip(r) {
  r.chip = make("SBFTouchPassThroughView").initWithFrame_([0, 0, CHIP + 24, CHIP + 24]);
  r.icon = make("UIImageView").initWithImage_(iconOf(r.id));
  r.icon.setFrame_([12, 12, CHIP, CHIP]);
  r.icon.setUserInteractionEnabled_(true);
  const l = r.icon.layer();
  l.setShadowOpacity_(0.3); l.setShadowRadius_(9); l.setShadowOffset_([0, 4]);
  l.setMinificationFilter_("trilinear");                      // it gets very small in the folder
  r.chip.addSubview_(r.icon);
  gesture("UITapGestureRecognizer", "back", r.icon, r);
  gesture("UIPanGestureRecognizer", "carry", r.icon, r);
  gesture("UILongPressGestureRecognizer", "edit", r.icon, r);
  r.badge = glass();                                          // as on the Home Screen while its icons are being moved
  middleOf(r.badge, [0, 0, 26, 26]);
  if (!cls("UIGlassEffect")) round(r.badge, 13);
  r.badge.contentView().addSubview_(picture("xmark", 10, 8, color("labelColor"), [0, 0, 26, 26]));
  r.badge.setAlpha_(0);
  r.badge.setHidden_(true);
  r.chip.addSubview_(r.badge);
  gesture("UITapGestureRecognizer", "drop", r.badge, r);
  r.count = box([0, 0, 22, 22]);                              // how many messages are new, as on the Home Screen
  r.count.setBackgroundColor_(color("systemRedColor"));
  r.count.setUserInteractionEnabled_(false);
  r.count.setAlpha_(0);
  r.count.layer().setCornerRadius_(11);
  r.digits = label(13.5, 0.3, color("whiteColor"), [0, 0, 22, 22]);
  r.digits.setTextAlignment_(1);
  r.count.addSubview_(r.digits);
  r.chip.addSubview_(r.count);
  r.n = 0;
  r.place.addSubview_(r.chip);
}
function count(r) {
  const n = unread(r.id), was = r.n;
  if (!r.chip || n === was) return;
  const inside = r.packed && pack && !pack.open;
  r.n = n;
  if (!n) { hush(r); fade(0.2, () => r.count.setAlpha_(0)); return tally(); }
  const text = n > 99 ? "99+" : String(n), w = 13 + 9 * text.length;
  r.digits.setText_(text);
  middleOf(r.count, [76 - w, 3, w, 22]);                      // (on the right side there is no room for more)
  r.digits.setFrame_([0, 0, w, 22]);
  r.count.setAlpha_(inside ? 0 : 1);
  tally();
  if (inside) { if (n > was && !pack.hold) { pack.view.setTransform_([1.12, 0, 0, 1.12, 0, 0]); spring(0.42, 0.45, () => pack.view.setTransform_(ONE)); } return; }
  if (was && n > was && r.away && !r.hold) { r.icon.setTransform_([1.14, 0, 0, 1.14, 0, 0]); spring(0.42, 0.45, () => r.icon.setTransform_(ONE)); }
}
// The badge grows into the message, white on red, and after a while back into its number. In a view of its own: what reaches
// beyond the icon would get no touches there.
const PEEK = 300;                                             // as wide as it gets
function peek(r, t) {
  if (!r.away || !r.chip || r.busy || r.hold || r.aside || locked || (list && list.r === r) || (r.packed && pack && (pack.open || pack.hold))) return;
  const text = t.name + (pref("words") ? ": " + (t.text || say("Tin nhắn mới", "New message")) : "");
  let n = r.note;
  if (!n) {
    n = r.note = { view: box(peekSeed(r)), label: null, t, turn: 0, mark: null };
    n.view.setBackgroundColor_(color("systemRedColor"));
    n.view.setClipsToBounds_(true);
    round(n.view, 11);
    gesture("UITapGestureRecognizer", "peek", n.view, r);
    if (r.packed) {                                           // out of the folder: whose message it is
      n.mark = make("UIImageView").initWithImage_(iconOf(r.id));
      n.mark.setFrame_([7, 4, 18, 18]); n.mark.setAlpha_(0);
      n.mark.layer().setMinificationFilter_("trilinear");
      n.view.addSubview_(n.mark);
    }
    r.place.addSubview_(n.view);
  }
  r.place.bringSubviewToFront_(n.view);
  const old = n.label, l = n.label = label(14, 0.3, color("whiteColor"), [0, 0, 10, 10], text), turn = ++n.turn;
  n.t = t;
  l.setNumberOfLines_(2);
  const room = n.mark ? 19 : 0, size = l.sizeThatFits_([PEEK - 22 - room, 60]), w = clamp(Math.ceil(size[0]), 12, PEEK - 22 - room) + 22 + room, h = Math.max(Math.ceil(size[1]), 17) + 9;
  l.setFrame_([11 + room, 0, w - 22 - room, h]);
  l.setAlpha_(0);
  n.view.addSubview_(l);
  n.h = h;
  if (old) { fade(0.12, () => old.setAlpha_(0)); after(0.2, () => guarded("badge", () => old.removeFromSuperview())); }
  spring(0.44, 0.78, () => { middleOf(n.view, peekAt(r, w, h)); n.view.layer().setCornerRadius_(Math.min(h / 2, 15)); });
  fade(0.18, () => { l.setAlpha_(1); if (n.mark) { n.mark.setCenter_([16, h / 2]); n.mark.setAlpha_(1); } }, 0.1);
  after(clamp(3.2 + text.length * 0.035, 4, 7), () => guarded("badge", () => { if (r.note === n && n.turn === turn) hush(r); }));
}
const anchor = r => (r.packed && pack ? pack.view : r.chip).center();           // where its icon is, or the folder it is in
function peekSeed(r) {                                        // the badge as it is
  const [x, y] = anchor(r), inside = r.packed && pack, w = inside ? (pack.n ? pack.count.bounds()[2] : 22) : r.n ? r.count.bounds()[2] : 22;
  if (inside) return [x + 35 - w, y - 42, w, 22];
  return stage ? [x + (stage.r.side ? -SMALL / 2 - 22 : SMALL / 2), y - 11, 22, 22] : [x + 35 - w, y - 38, w, 22];
}
function peekAt(r, w, h) {                                    // from the badge away from the side of the screen, and upwards; above a chat: beside the icon
  const [x, y] = anchor(r), seed = peekSeed(r);
  if (stage) return [stage.r.side ? x - SMALL / 2 - 6 - w : x + SMALL / 2 + 6, y - h / 2, w, h];
  return [r.side ? seed[0] + seed[2] - w : seed[0], y - 16 - h, w, h];
}
function hush(r, now) {                                       // now: the icon is on its way already
  const n = r.note;
  if (!n) return;
  r.note = null; used = Date.now();
  owners.delete(key(n.view));
  n.view.setUserInteractionEnabled_(false);
  if (now) { fade(0.12, () => n.view.setAlpha_(0)); return after(0.2, () => guarded("badge", () => n.view.removeFromSuperview())); }
  fade(0.1, () => { n.label.setAlpha_(0); if (n.mark) n.mark.setAlpha_(0); });
  spring(0.36, 0.9, () => { middleOf(n.view, peekSeed(r)); n.view.layer().setCornerRadius_(11); });
  fade(0.12, () => n.view.setAlpha_(0), r.n ? 0.26 : 0.14);
  after(0.45, () => guarded("badge", () => n.view.removeFromSuperview()));
}
function badge(r, shown) {
  hush(r, true);
  const turn = ++r.turn;
  r.edit = shown;
  if (shown) { r.badge.setHidden_(false); r.badge.setTransform_([0.4, 0, 0, 0.4, 0, 0]); tick(1); after(4, () => { if (r.turn === turn && r.away) badge(r, false); }); }
  spring(0.34, 0.7, () => { r.badge.setAlpha_(shown ? 1 : 0); r.badge.setTransform_(shown ? [1, 0, 0, 1, 0, 0] : [0.4, 0, 0, 0.4, 0, 0]); });
  if (!shown) after(0.3, () => guarded("badge", () => { if (r.turn === turn) r.badge.setHidden_(true); }));
}
function comeBack(r, coming) {                                // coming: MilkyWay is already at it
  if (!r.away || r.busy || !wake(r, coming)) return;
  const [x, y] = anchor(r), g = within(r, r.keep || r.g || firstPlace(r));
  if (r.packed) scatter(r);
  r.turn++;
  r.rest[r.way] = g;
  r.chip.setAlpha_(0); r.chip.setHidden_(true); r.badge.setHidden_(true); r.badge.setAlpha_(0);
  rise(r, [x - CHIP / 2, y - CHIP / 2, CHIP, CHIP], g);
}
function wake(r, coming) {                                    // a bubble: now its app gets a window
  fold();
  hush(r, true);
  seen(r.id);
  if (r.view || r.born) return true;
  veil(r);
  r.born = Date.now();
  refused.delete(r.id);
  if (coming) { patience(r); return true; }
  return rouse(r, 0);
}
// iOS ends an app that has been away for long, and its scene is still there: without a process, and nobody draws it any more.
// MilkyWay would take that one, and the window would stay black. So the app is started first, and its window asked for when it runs.
// (Without any scene MilkyWay starts the app itself, and waits.)
const lifeless = id => { const s = sceneOf(id), t = cls("SBKeyboardFocusTarget"); return !!s && has(t, "targetForFBScene:") && !t.call("targetForFBScene:", s); };
function rouse(r, tries) {
  try {
    if (tries >= 30 || !lifeless(r.id)) { summon(r.id); patience(r); return true; }
    if (!tries) { r.cold = true; log("MilkyWay Fix:", r.id, "is not running, it is started first"); app().call("launchApplicationWithIdentifier:suspended:", r.id, true); }
    after(0.2, () => guarded("start", () => { if (known.get(r.id) === r && !r.view && r.born && !r.busy) rouse(r, tries + 1); }));
    return true;
  } catch (e) {
    log("MilkyWay Fix: no window for", r.id, String(e));
    r.talk = null;
    close(r);
    app().call("launchApplicationWithIdentifier:suspended:", r.id, false);
    return false;
  }
}
// If it has happened all the same: the window shows another scene than the one the app has now. Then it is made once more, while
// the picture of the app covers it.
function strayed(r) {
  const its = r.view ? ask(r.view, "scene") : null, now = its ? sceneOf(r.id) : null;
  return !!now && key(now) !== key(its);
}
function redo(r) {
  if ((r.redone = (r.redone || 0) + 1) > 2) return;
  log("MilkyWay Fix:", r.id, "has started anew, its window is made again");
  const v = r.view;
  release(r);
  dressed.delete(key(v));
  Object.assign(r, { view: null, scene: null, born: Date.now(), cold: true });
  veil(r);
  if (r.cut) r.veil.setCenter_([W / 2, H / 2 - r.cut]);
  v.call(GONE, null);
  v.setHidden_(true);
  after(0.15, () => guarded("start", () => { if (known.get(r.id) === r && !r.view && !r.busy) rouse(r, 0); }));
}
function freshen(r) {                                         // as MilkyWay does it when it makes the window: the running app, not its last picture
  const live = "setDisplayMode:animationFactory:completion:", walk = (v, depth) => listed(v.subviews()).forEach(x => {
    if (kind(x).startsWith("SBDeviceApplicationSceneView")) { if (has(x, live)) x.call(live, 4, null, null); ask(x, "_refresh"); } else if (depth < 2) walk(x, depth + 1);
  });
  if (r.main) walk(r.main, 0);
}
function summon(id) {                                         // as if its line had been chosen in the menu of its icon
  const menu = cls("SBHIconViewApplicationShortcutsContextMenuProvider"), item = make("SBSApplicationShortcutItem").init();
  const all = "activateShortcut:withBundleIdentifier:forIconView:", one = "shouldActivateApplicationShortcutItem:atIndex:forIconView:";
  item.setType_(MENU);
  item.setBundleIdentifierToLaunch_(id);
  if (has(menu, all)) return menu.call(all, item, id, null);
  if (!menu || !menu.call("instancesRespondToSelector:", one)) throw new Error("the menu is not known");
  menu.alloc().call(one, item, 0, null);
}
const press = (r, opens) => { if (r.view) letGo(r.view, r.id, opens); else if (r.born) refused.set(r.id, r.born + 7000); };       // MilkyWay looks for an app for 6 seconds: its window may still come
// MilkyWay keeps the app of each of its windows in front, whether one sees the window or not: every second it tells the app so.
// With the cursor in a text field such an app holds on to the keyboard, or takes it again and again, and gets what one types.
// So the window of a chat that is put away is given back. Its icon stays, and with the next tap the window is made again.
const lent = new Set();                                       // the apps MilkyWay has had in a window
let quiet = false, silenced = "", left = "";
function doze(r, wait, tries) {
  const { turn } = r;
  after(wait, () => guarded("sleep", () => {
    if (known.get(r.id) !== r || r.turn !== turn || !r.away || r.busy || r.aside || onStage(r) || !r.view) return;
    if (elsewhere(r.id)) return (tries || 0) < 6 ? doze(r, 0.5, (tries || 0) + 1) : undefined;      // on its way out of the screen
    const v = r.view;
    release(r);
    dressed.delete(key(v));
    Object.assign(r, { view: null, scene: null, born: 0, kept: true });
    letGo(v, r.id);
  }));
}
function letGo(view, id, opens) {                             // opens: it goes to the front now
  lent.add(id);
  if (opens) return view.call(GONE, null);
  quiet = true;
  try { view.call(GONE, null); } finally { quiet = false; }
  view.setHidden_(true);
  [0.12, 0.6, 1.6].forEach(s => after(s, () => guarded("sleep", () => lull(id))));
}
// Closing its window is not enough for MilkyWay: it notes the scene and the app, and forgets only the scene. From then on it
// turns each "to the background" for that app into "to the front". While this script says it, that is not possible.
function lull(id) {
  const r = known.get(id);
  if (!on || (r && (r.view || r.born)) || elsewhere(id)) return false;
  const s = sceneOf(id);
  if (!s || !s.settings().isForeground()) return false;
  const manager = cls("MWBackgrounderManager"), to = s.settings().mutableCopy(), name = kind(to);
  if (manager) try { manager.sharedInstance().call("setForeground:enabled:", id, false); } catch (e) { }
  if (silenced !== name) { silenced = name; hook(name, "setForeground:", (self, orig, value) => quiet && value ? orig(false) : orig()); }
  quiet = true;
  try { to.setForeground_(false); s.call("updateSettings:withTransitionContext:", to, null); } finally { quiet = false; }
  log("MilkyWay Fix:", id, s.settings().isForeground() ? "does not go to the background" : "is in the background");
  return true;
}
// SpringBoard shows it itself, or is about to: as an app, or as a card in the switcher
const elsewhere = id => views("SBDeviceApplicationSceneView").some(v => {
  const w = v.window();
  if (!w || w.isHidden() || (host && key(w) === key(host))) return false;
  const a = ask(v, "application");
  if (!a || String(a.bundleIdentifier()) !== id) return false;
  const f = v.call("convertRect:toView:", v.bounds(), null), most = Math.max(W, H);
  return f[2] > 20 && f[3] > 20 && f[0] < most && f[1] < most && f[0] + f[2] > 0 && f[1] + f[3] > 0;
});
function typing(id) {                                         // the keyboard is up, and this app has asked for it
  const r = known.get(id);
  if (r && r.away && r.view && !r.busy && !r.aside && !onStage(r)) return doze(r, 0.05);
  if (lent.has(id) && !(r && (r.view || r.born))) lull(id);
}
function drop(r) {
  release(r);
  unbin(r);
  if (list && list.r === r) fold();
  if (onStage(r)) clear();
  hush(r, true);
  [r.card, r.shade, r.tools, r.chip].forEach(v => { if (v) v.removeFromSuperview(); });
  owners.forEach((o, k) => { if (o === r) owners.delete(k); });
  if (r.view) dressed.delete(key(r.view));
  if (known.get(r.id) === r) known.delete(r.id);
  if (r.packed) repack();
  if (lead === r) { lead = null; const next = [...known.values()].reverse().find(o => !o.away); if (next) front(next); }
}
function close(r, to) {                                       // to: thrown up with the home bar, { x, y, s }
  if (r.busy) return;
  r.busy = true;
  r.turn++;
  release(r);
  unbin(r);
  if (!r.away && r.before === null) places.set(r.id, within(r, r.start || r.g));
  if (list && list.r === r) fold();
  if (onStage(r)) clear(r);
  hush(r, true);
  fade(0.1, () => { r.tools.setAlpha_(0); r.shade.setAlpha_(0); });
  const k = (r.packed || r.tiny ? MINI / CHIP : 1) / 2;
  if (r.packed) repack();
  if (r.away) { spring(0.3, 0.9, () => { r.chip.setAlpha_(0); r.chip.setTransform_([k, 0, 0, k, 0, 0]); }); }
  else spring(0.36, 1, () => lay(r, to || { x: r.g.x + W * r.g.s * 0.07, y: r.g.y + H * r.g.s * 0.07, s: r.g.s * 0.86 }));
  fade(0.2, () => r.card.setAlpha_(0), to ? 0.06 : 0);
  after(0.3, () => guarded("close", () => { press(r); drop(r); }));
}
const shut = (r, to) => { seen(r.id); close(r, to); };        // by the user: what was new has been seen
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
    press(r, true);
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
  const g = within(r, (r.away && r.keep) || r.g || firstPlace(r));
  r.gap.setConstant_(r.height);
  r.bar.setHidden_(false);
  r.view.layer().setCornerRadius_(5);
  r.view.setFrame_([g.x, g.y, W * g.s, H * g.s + r.height]);
  r.view.setAlpha_(1);
  drop(r);
}

// ---- a chat on the whole screen ----
// The icon goes up into the corner of its side, smaller, and the app takes the screen below it. What an app leaves free for the
// clock and for the home bar is cut off, and while one types also what it leaves free for the keyboard: the real one is there.
// For everything else the window still counts as put away: its icon is what one sees of it.
const onStage = r => !!stage && stage.r === r;
const rowTop = () => Math.max(TOP + 3, 24);
function tall(r) {
  const top = rowTop() + SMALL + 8, bottom = keyTop === null ? H - (LOW ? 22 : 8) : keyTop - 6;
  const cut = TOP > 30 ? TOP - 6 : TOP, h = (keyTop === null ? H - (LOW ? LOW - 8 : 0) : keyTop) - cut, blind = sense === null && heardTop === null, usual = H * (1 - KEYBOARD);
  const s = Math.min((bottom - top) / h, (W - 16) / W, blind ? (usual - top) / (usual - cut) : 1), c = [W / 2, top + h * s / 2];
  r.card.setBounds_([0, 0, W, h]); r.shade.setBounds_([0, 0, W - 2, h - 2]);
  [r.card, r.shade].forEach(v => { v.setCenter_(c); v.setTransform_([s, 0, 0, s, 0, 0]); v.layer().setCornerRadius_(28 / s); });
  r.card.layer().setBorderWidth_(0.4 / s);
  if (r.view) r.view.setCenter_([W / 2, H / 2 - cut]);
  if (r.veil) r.veil.setCenter_([W / 2, h / 2]);
  Object.assign(r, { cut, bent: true });
}
function lineUp() {                                           // the icons beside each other, from the corner inwards; the one whose chat is open is bright
  known.forEach(o => hush(o, true));
  const { r, order } = stage, a = area(r), y = rowTop() + SMALL / 2;
  known.forEach(o => { if (o.away && o.chip && !o.busy && !o.aside && !order.includes(o)) order.push(o); });
  stage.order = order.filter(o => known.get(o.id) === o && o.away && !o.busy);
  const step = Math.min(SMALL + 14, (a.w - 28 - SMALL) / Math.max(1, stage.order.length - 1)), k = SMALL / CHIP;
  stage.order.forEach((o, i) => {
    const x = 14 + SMALL / 2 + i * step;
    o.chip.setCenter_([r.side ? a.w - x : x, y]);
    o.chip.setTransform_([k, 0, 0, k, 0, 0]);
    o.chip.setAlpha_(o === r ? 1 : 0.62);
  });
}
function expand(r) {
  if (!r.away || r.busy || onStage(r) || !wake(r)) return;
  const [x, y] = anchor(r), size = stage ? SMALL : CHIP, before = stage, picture = face(r);
  if (pack) scatter(r, null, true);                           // (they line up)
  if (!before) {
    const a = area(r), back = box([0, 0, a.w, a.h]);
    back.setBackgroundColor_(paint([0, 0, 0], 0.4));
    back.setAlpha_(0);
    for (const type of ["UITapGestureRecognizer", "UIPanGestureRecognizer"]) gesture(type, "calm", back, r);
    r.place.addSubview_(back);
    stage = { r, back, order: [r], now: frontApp(), under: covering().join() };
  } else {                                                    // from one chat to another: the first goes back into its icon
    release(before.r);
    shrink(before.r, before.r.chip.center(), SMALL);
    doze(before.r, 0.22);
    owners.set(key(before.back), r);
    stage.r = r;
  }
  r.turn++; r.big = true;
  r.badge.setHidden_(true); r.badge.setAlpha_(0);
  [r.card, r.shade].forEach(v => v.setHidden_(false));
  r.tools.setHidden_(true);
  [r.card, r.shade, picture].forEach(v => v.layer().removeAllAnimations());
  picture.setAlpha_(1); r.card.setAlpha_(1); r.shade.setAlpha_(0);
  if (!r.fitted) fit(r, SIZES["Vừa"]);
  square(r, [x - size / 2, y - size / 2, size, size]);
  lead = null;
  front(r);
  const fresh = stage;
  attend();
  guarded("keyboard", () => under(LOOK()));
  spring(0.48, 0.86, () => { tall(r); r.shade.setAlpha_(1); lineUp(); });
  fade(0.2, () => picture.setAlpha_(0), 0.06);
  if (!before) fade(0.25, () => fresh.back.setAlpha_(1));
  tick(0);
  if (!usual) guarded("windows", () => { usual = new Set(above().map(called)); });              // what lies over the Home Screen anyway
}
function shrink(r, to, size) {                                // its card, into its icon
  const picture = face(r), turn = ++r.turn;
  fade(0.14, () => picture.setAlpha_(1), 0.05);
  fade(0.14, () => r.shade.setAlpha_(0));
  spring(0.42, 0.88, () => square(r, [to[0] - size / 2, to[1] - size / 2, size, size]));
  after(0.26, () => guarded("put away", () => {
    if (r.turn !== turn || onStage(r)) return;
    fade(0.1, () => r.card.setAlpha_(0));
    after(0.14, () => guarded("put away", () => { if (r.turn === turn && r.away && !onStage(r)) [r.card, r.shade, r.tools].forEach(v => v.setHidden_(true)); }));
  }));
}
function clear(held) {                                        // the icons go back to where they were; held: not this one
  const { back, order } = stage;
  known.forEach(o => hush(o, true));
  stage = null; used = Date.now();
  owners.delete(key(back));
  back.setUserInteractionEnabled_(false);
  fade(0.22, () => back.setAlpha_(0));
  after(0.3, () => guarded("put away", () => back.removeFromSuperview()));
  clearUp();
  spring(0.46, 0.8, () => order.forEach(o => {
    if (known.get(o.id) !== o || !o.away || o.busy) return;
    o.chip.setTransform_(ONE);
    o.chip.setAlpha_(o.aside ? 0 : 1);
    if (o !== held) { const a = area(o); o.chip.setCenter_([o.side ? a.r - CHIP / 2 : a.l + CHIP / 2, o.chipY]); }
  }));
}
function collapse(held) {                                     // held: the icon a finger has taken hold of
  const r = stage.r;
  release(r);
  clear(held);
  shrink(r, r.chip.center(), CHIP);
  doze(r, 0.22);                                              // (by then the picture of its icon covers it)
  const next = [...known.values()].reverse().find(o => !o.away);
  lead = null;
  if (next) front(next);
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
    shut(r, { x: at.x + W * s * 0.2, y: at.y - clamp(-vy * 0.12, 60, 240), s: s * 0.6 });
    r.start = null;
    return;
  }
  r.start = null;
  fade(0.2, () => r.tools.setAlpha_(1));
  glide(r, r.before === null ? within(r, g) : g);
}
function unbin(r) {                                           // the icon went away under the finger
  const b = r.bin;
  r.bin = r.hold = null;
  if (b) b.view.removeFromSuperview();
}
function carried(r, pan, state) {                             // r: a window in its icon, or the folder
  const pile = r === pack, seat = at => pile ? settle(at) : r.chip.setCenter_(at);
  if (!pile && !r.away) return unbin(r);
  if (state === 1) {
    fold();
    if (pile) { shutPack(); known.forEach(o => hush(o, true)); } else { hush(r, true); if (r.badge.alpha() > 0) badge(r, false); }
    r.hold = (pile ? r.view : r.chip).center();
    if (r.packed) scatter(r, r);                              // taken out of the open folder
    if (stage) collapse(r);
    r.bin = null;
    guarded("bin", () => { r.bin = bin(r); });
    pan.call("setTranslation:inView:", [0, 0], r.place);
    spring(0.3, 0.7, () => (pile ? r.view : r.icon).setTransform_([1.08, 0, 0, 1.08, 0, 0]));
  }
  if (!r.hold) return;
  const b = r.bin;
  if (state <= 2) {
    const [dx, dy] = pan.call("translationInView:", r.place), at = [r.hold[0] + dx, r.hold[1] + dy], far = b ? Math.hypot(at[0] - b.at[0], at[1] - b.at[1]) : 999;
    if (b && b.full ? far > 96 : far < 66) {                       // it draws the icon in, and holds it a little
      b.full = !b.full;
      if (b.full) tick(1);
      spring(0.3, 0.72, () => { seat(b.full ? b.at : at); b.view.setTransform_(b.full ? [1.22, 0, 0, 1.22, 0, 0] : ONE); });
    } else if (!b || !b.full) seat(at);
    return;
  }
  r.bin = null;
  if (b) {
    const into = b.full && state === 3;
    spring(0.36, 1, () => b.view.setTransform_(into ? [0.3, 0, 0, 0.3, 0, 0] : [1, 0, 0, 1, 0, 140]));
    fade(0.2, () => b.view.setAlpha_(0), 0.08);
    after(0.4, () => guarded("bin", () => b.view.removeFromSuperview()));
    if (into) { r.hold = null; if (!pile) return shut(r); const all = r.of; scatter(null, null, true); return all.forEach(o => { o.tiny = true; shut(o); }); }
  }
  const [vx, vy] = pan.call("velocityInView:", r.place), [x, y] = (pile ? r.view : r.chip).center(), a = area(r);
  r.hold = null;
  r.side = x + vx * 0.14 > a.w / 2 ? 1 : 0;
  const to = chipAt(r, r.side, y + vy * 0.14), dx = to[0] - x, dy = to[1] - y, way = Math.hypot(dx, dy);
  r.chipY = to[1];
  if (!a.way) spot = { side: r.side, y: to[1] };
  if (pile) r.of.forEach(o => { o.side = r.side; });
  spring(0.44, 0.76, () => { seat(to); (pile ? r.view : r.icon).setTransform_(ONE); }, way > 2 ? clamp((vx * dx + vy * dy) / way / way, 0, 24) : 0);
  after(0.2, () => tick(3));
}
function bin(r) {                                             // where an icon is let go of to close it
  const a = area(r), view = glass(), at = [a.w / 2, a.b - 46];
  middleOf(view, [at[0] - 31, at[1] - 31, 62, 62]);
  if (!cls("UIGlassEffect")) round(view, 31);
  view.contentView().addSubview_(picture("xmark", 20, 6, color("labelColor"), [0, 0, 62, 62]));
  view.setUserInteractionEnabled_(false);
  view.setTransform_([1, 0, 0, 1, 0, 140]);
  r.place.addSubview_(view);
  if (r === pack) lift(); else r.place.bringSubviewToFront_(r.chip);
  spring(0.42, 0.78, () => view.setTransform_(ONE));
  return { view, at, full: false };
}
function tapped(r, tap) {
  if (!r.open) { front(r); spread(r, true); return tick(0); }
  const [x] = tap.call("locationInView:", r.glass), i = clamp(Math.floor((x - 5) / 38), 0, 2);
  const dot = r.dots[i].view;
  dot.setAlpha_(0.55);
  fade(0.25, () => dot.setAlpha_(1));
  if (i === 0) return shut(r);
  if (i === 2) return full(r);
  spread(r, false);
  const a = area(r), side = r.g.x + W * r.g.s / 2 > a.w / 2 ? 1 : 0;
  putAway(r, side, r.g.y + H * r.g.s / 2);
}
function touched(name, g) {
  const r = owners.get(key(g.view())), state = g.call("state");
  if (!r || (r.busy && !r.start)) return;
  used = Date.now();
  if (name === "pile") { if (state === 3 && r === pack) { if (r.open) shutPack(); else unpack(); } return; }
  if (name === "hold") { if (r === pack) reach(r, g, state); return; }
  if (name === "shut") { if (state === 1 || state === 3) shutPack(); return; }
  if (name === "move") return moved(r, g, state);
  if (name === "size") return sized(r, g, state);
  if (name === "home") return homed(r, g, state);
  if (name === "carry") return carried(r, g, state);
  if (name === "edit") { if (state === 1 && r.away) { fold(); badge(r, true); } return; }
  if (name === "calm") { if (stage && (state === 1 || state === 3)) collapse(); return; }
  if (name === "fold") { if (state === 1 || state === 3) fold(); return; }
  if (name === "peek") { if (state === 3 && r.note) { const { t } = r.note; tick(0); if (onStage(r)) { hush(r); r.talk = t; deliver(r); } else choose(r, t); } return; }
  if (name.startsWith("row")) return picked(r, g, state, Number(name.slice(3)));
  if (state !== 3) return;
  if (name === "dots") return tapped(r, g);
  if (name === "full") return full(r);
  if (name === "front") { spread(r, false); return front(r); }
  if (name === "back") return r.badge.alpha() > 0.5 ? badge(r, false) : poked(r);
  if (name === "drop") return shut(r);
}

// ---- chats ----
// What messengers tell is kept here for as long as SpringBoard runs, and nowhere else: the latest chats of each app, and with
// each of them the notification it came with. A bubble is a window that has been put away before it was ever open.
const MESSENGERS = { "zalo": "vn.com.vng.zingalo", "messenger": "com.facebook.Messenger", "tin nhắn": "com.apple.MobileSMS", "messages": "com.apple.MobileSMS", "telegram": "ph.telegra.Telegraph", "whatsapp": "net.whatsapp.WhatsApp",
  "instagram": "com.burbn.instagram", "discord": "com.hammerandchisel.discord", "viber": "com.viber", "line": "jp.naver.line" };
const MIXED = ["com.burbn.instagram"];                        // not all it tells is a message
const TINTS = [[0.35, 0.56, 0.97], [0.95, 0.54, 0.36], [0.3, 0.72, 0.52], [0.62, 0.48, 0.94], [0.93, 0.43, 0.58], [0.24, 0.66, 0.78]];
let spot = { side: 1, y: 0 };                                 // where a bubble was put last
let list = null;                                              // the list that is open: { r, back, plate, page, talks, keys, w, h, front }
const unread = id => (talks.get(id) || []).reduce((n, t) => n + t.fresh, 0);
function seen(id) {
  due.delete(id);
  (talks.get(id) || []).forEach(t => { t.fresh = 0; t.ids.clear(); });
  const r = known.get(id);
  if (r) count(r);
}
function nameOf(id) {                                         // as it is written below its icon
  try { const a = cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(id); return a ? String(a.displayName()).normalize("NFC") : ""; } catch (e) { return ""; }
}
let asList = null, answers = new Map();
function wanted(id) {                                         // is it one of the apps in the settings, by its name or its identifier?
  const text = String(pref("apps") || "").normalize("NFC").toLowerCase();
  if (text !== asList) { asList = text; answers = new Map(); }
  if (!answers.has(id)) { const name = nameOf(id).toLowerCase(), own = id.toLowerCase(); answers.set(id, text.split(/[,;\n]+/).map(t => t.trim()).some(t => t && (t === name || t === own || (MESSENGERS[t] || "").toLowerCase() === own))); }
  return answers.get(id);
}
const words = (obj, sel) => { const v = ask(obj, sel); return v === null ? "" : String(typeof v === "string" ? v : v.string()).normalize("NFC").replace(/\s+/g, " ").trim(); };       // (a text with attributes: its characters)
const soon = () => after(0.05, () => guarded("look", look));
function ours(request, again) {                               // is it one for a bubble? { id, nid, said, chatty }
  if (!on || !pref("bubble")) return null;
  const id = String(request.sectionIdentifier() || "");
  if (!id || !wanted(id)) return null;
  const said = request.content(), nid = String(request.notificationIdentifier());
  if (!said || (again && !(talks.get(id) || []).some(t => t.ids.has(nid)))) return null;
  const chatty = !!(ask(said, "isCommunicationType") || ask(said, "isMessagingType")), when = ask(request, "timestamp"), how = ask(request, "alertOptions");
  if (MIXED.includes(id) && !chatty) return null;
  if (!again && Object.prototype.toString.call(when) === "[object Date]" && Date.now() - when.getTime() > 90000) return null;            // an old one, told again after SpringBoard has started
  if (how && ask(how, "shouldSuppress")) return null;         // a Focus keeps it quiet
  return { id, nid, said, chatty };
}
function heard(request, again) {                              // a notification was posted, or changed (again)
  const one = ours(request, again);
  if (!one) return;
  const { id, nid, said, chatty } = one;
  const title = words(said, "title") || words(said, "header") || nameOf(id), sub = words(said, "subtitle"), text = words(said, "message") || words(said, "attributedMessage");
  const group = chatty && !!sub, name = group ? sub : title, by = group ? title : sub;                // a group: its name stands below that of the sender
  const thread = ask(request, "isUniqueThreadIdentifier") ? "" : String(ask(request, "threadIdentifier") || ""), act = ask(request, "defaultAction");
  told(id, id === MESSENGERS.messages && thread ? thread : name + "\n" + thread, { name, text: by ? by + (text ? ": " + text : "") : text, note: ask(request, "userNotification"), url: act ? ask(act, "launchURL") : null }, nid, again);
}
function told(id, key, what, nid, again) {                    // note: its notification; url: what a tap on it opens, if it says so (as Messages does)
  const all = talks.get(id) || [], t = all.find(x => x.key === key) || { key, fresh: 0, ids: new Set() }, r = known.get(id), had = t.ids.has(nid);
  Object.assign(t, what, { when: again ? t.when || Date.now() : Date.now() });
  talks.set(id, again ? all : [t, ...all.filter(x => x !== t)].slice(0, 40));
  if (!had && !again && !(r && (!r.away || onStage(r)))) { t.ids.add(nid); t.fresh++; }
  news(id);
  if (again || !pref("badge")) return;
  if (r) peek(r, t); else if (!locked) due.set(id, t);                     // (its icon comes in a moment)
}
const due = new Map();                                        // app -> the message that its icon shows as soon as it is there
let broken = false;                                           // no icon could be made here
// iOS is about to show a banner. If the message goes into a badge, iOS only gets to know that it has been shown: that is what
// its sound and its vibration wait for. In Notification Center it is as always.
function instead(banner, request) {
  if (!pref("badge") || broken || locked || !host || host.isHidden()) return false;
  const one = ours(request, false), r = one && known.get(one.id);
  if (!one || (r && (!r.away || r.aside)) || (frontApp() === one.id && covering().includes(one.id))) return false;
  const boss = ask(banner, "delegate"), will = "destination:willPresentNotificationRequest:", loud = will + "suppressAlerts:", did = "destination:didPresentNotificationRequest:", gone = "destination:didDismissNotificationRequest:", next = "_setReadyForNotificationRequests";
  if (has(boss, will)) boss.call(will, banner, request);
  else if (has(boss, loud)) boss.call(loud, banner, request, false);
  else { log("MilkyWay Fix: banners stay: iOS would be silent without them"); broken = true; return false; }
  guarded("banner", () => { if (has(boss, did)) boss.call(did, banner, request); });
  after(5, () => guarded("banner", () => { if (has(boss, gone)) boss.call(gone, banner, request); if (has(banner, next)) banner.call(next); }));          // (not sooner: it ends the sound)
  return true;
}
function withdrawn(request) {                                 // read in the app or on another device, or taken away
  const id = String(request.sectionIdentifier() || ""), nid = String(request.notificationIdentifier());
  if (!talks.has(id)) return;
  talks.get(id).forEach(t => { if (t.ids.delete(nid)) t.fresh = Math.min(t.fresh, t.ids.size); });
  news(id);
}
function news(id) {
  const r = known.get(id);
  if (r) count(r);
  if (list && list.r === r) { if (unread(id)) refill(); else fold(); }
  soon();
}
function bubble(id) {                                         // it comes in from the side
  const holder = listed(host.subviews()).find(v => kind(v).startsWith("MWPassthroughView")), r = build(id, holder || host);
  if (!r) { broken = true; due.delete(id); return seen(id); }
  try {
    const a = area(r);
    [r.card, r.shade, r.tools].forEach(v => v.setHidden_(true));
    Object.assign(r, { away: true, born: 0, way: a.way, side: spot.side });
    chip(r);
    const [x, y] = chipAt(r, r.side, spot.y || a.t + (a.b - a.t) * 0.3);
    r.chipY = y;
    r.chip.setCenter_([x + (r.side ? 90 : -90), y]);
    r.chip.setTransform_([0.6, 0, 0, 0.6, 0, 0]);
    count(r);
    used = Date.now();
    spring(0.5, 0.7, () => { r.chip.setCenter_([x, y]); r.chip.setTransform_(ONE); });
    if (stage) spring(0.46, 0.8, lineUp);
    const t = due.get(id);
    due.delete(id);
    if (t) after(0.42, () => guarded("badge", () => { if (known.get(id) === r && t.fresh && !r.note) peek(r, (talks.get(id) || [t])[0]); }));
    log("MilkyWay Fix: a bubble for", id);
  } catch (e) { broken = true; known.delete(id); seen(id); drop(r); throw e; }               // not tried again until the next message
}
// The app is told what iOS tells it when one taps its notification: so it goes to that chat. It answers when it is through with
// it; there is nothing to do then, but iOS may count on being able to pass that on.
let answered = null;
function deliver(r) {
  const t = r.talk;
  r.talk = null;
  if (!t || !(t.note || t.url)) return false;
  try {
    const s = sceneOf(r.id), open = t.url && cls("UISOpenURLAction"), action = cls("UISNotificationResponseAction") || cls("UINotificationResponseAction");
    if (!resident || !s || !has(s, "sendActions:")) throw new Error(!resident ? "jinsb is older than 2.4.0" : s ? "it cannot be told" : "no scene");
    if (!open && !t.note) throw new Error("iOS does not say how");
    if (!answered) answered = callback(() => { });
    const way = open ? open.alloc().initWithURL_(t.url) : action.alloc().call("initWithResponse:withHandler:", cls("UNNotificationResponse").call("responseWithNotification:actionIdentifier:", t.note, "com.apple.UNNotificationDefaultActionIdentifier"), answered);
    s.sendActions_(cls("NSSet").setWithObject_(way));
    log("MilkyWay Fix:", r.id, "was asked for a chat");
    return true;
  } catch (e) { log("MilkyWay Fix:", r.id, "is open, but not at the chat:", String(e)); return false; }
}
function choose(r, t, small) {                                // t: a chat, or null: the app as it is; small: in the window it was in
  const there = !!r.view;
  r.talk = t;
  if (small || pref("form") === "Cửa sổ" || area(r).way) { if (stage) collapse(); comeBack(r); } else try { expand(r); } catch (e) {        // never leave a dark screen behind: then a window
    log("MilkyWay Fix: not on the whole screen:", String(e));
    if (stage) { stage.back.removeFromSuperview(); owners.delete(key(stage.back)); stage = null; }
    known.forEach(o => { if (o.away && o.chip) guarded("icons", () => { const a = area(o); o.chip.setTransform_(ONE); o.chip.setAlpha_(1); o.chip.setCenter_([o.side ? a.r - CHIP / 2 : a.l + CHIP / 2, o.chipY]); }); });
    comeBack(r);
  }
  if (there) after(0.25, () => guarded("chat", () => deliver(r)));
}
// ---- the folder ----
// What nobody has used for three seconds goes together into one icon, as a folder on the Home Screen: glass, and on it the icons,
// small. They are the same views as before, only smaller, and take no touches there. Held, or tapped, the folder opens beside
// itself. From there the finger that holds it goes on to an app and lets go, or another tap chooses one. Then each icon is at a
// place of its own again, the chosen one where the folder was, with its chats beside it; and after three seconds without use …
const calm = () => !stage && !list && !locked && !(pack && (pack.open || pack.hold)) && [...known.values()].every(r => !r.away || !(r.hold || r.note || r.edit || r.busy));
const idle = r => r.away && !!r.chip && !r.busy && !r.aside;
function gather() {
  const all = [...known.values()].filter(idle), fresh = all.filter(r => !r.packed);
  if (all.length < 2 || !fresh.length) return;
  const first = !pack;
  if (first) {
    const one = all[0], p = { of: [], place: one.place, side: spot.y ? spot.side : one.side, chipY: 0, way: area(one).way, n: 0, open: null, hold: null, bin: null }, a = area(p);
    p.chipY = clamp(spot.y || one.chipY, a.t + CHIP / 2, a.b - CHIP / 2 - 20);
    p.view = make("SBFTouchPassThroughView").initWithFrame_([0, 0, CHIP + 24, CHIP + 24]);
    p.tile = catcher(box([12, 12, CHIP, CHIP]));
    round(p.tile, 15);
    p.glass = glass(15);
    p.glass.setFrame_([0, 0, CHIP, CHIP]);
    p.glass.setUserInteractionEnabled_(false);
    p.cross = picture("xmark", 17, 6, color("secondaryLabelColor"), [0, 0, CHIP, CHIP]);
    p.cross.setAlpha_(0);
    p.glass.contentView().addSubview_(p.cross);
    p.tile.addSubview_(p.glass);
    p.view.addSubview_(p.tile);
    gesture("UITapGestureRecognizer", "pile", p.tile, p);
    gesture("UIPanGestureRecognizer", "carry", p.tile, p);
    gesture("UILongPressGestureRecognizer", "hold", p.tile, p).setMinimumPressDuration_(0.28);
    p.tile.setIsAccessibilityElement_(true);
    p.tile.setAccessibilityLabel_(say("Bong bóng chat", "Chat bubbles"));
    p.count = box([0, 0, 22, 22]);
    p.count.setBackgroundColor_(color("systemRedColor"));
    p.count.setUserInteractionEnabled_(false);
    p.count.setAlpha_(0);
    p.count.layer().setCornerRadius_(11);
    p.digits = label(13.5, 0.3, color("whiteColor"), [0, 0, 22, 22]);
    p.digits.setTextAlignment_(1);
    p.count.addSubview_(p.digits);
    [p.view, p.count].forEach(v => p.place.addSubview_(v));
    const at = [p.side ? a.r - CHIP / 2 : a.l + CHIP / 2, p.chipY];
    p.view.setCenter_(at); p.count.setCenter_([at[0] + 24, at[1] - 31]);
    p.view.setTransform_([0.6, 0, 0, 0.6, 0, 0]); p.view.setAlpha_(0);
    pack = p;
  }
  fresh.forEach(r => { r.packed = true; r.side = pack.side; r.chip.setUserInteractionEnabled_(false); });
  pack.of = all;
  lift();
  tally();
  fade(0.2, () => pack.view.setAlpha_(1));
  spring(0.5, 0.84, () => { arrange(); pack.view.setTransform_(ONE); });
  if (first) log("MilkyWay Fix: a folder for", all.length, "bubbles");
}
function lift() {                                             // one above the other, as they belong
  const p = pack, o = p.open;
  [...(o ? [o.back, o.plate] : []), p.view, ...p.of.map(r => r.chip), p.count].forEach(v => p.place.bringSubviewToFront_(v));
}
function settle(at) {                                         // the closed folder, with all that is in it
  const p = pack, k = MINI / CHIP;
  p.view.setCenter_(at);
  p.count.setCenter_([at[0] + 35 - p.count.bounds()[2] / 2, at[1] - 31]);                  // (higher than on an icon: it would hide the third one in the folder)
  p.of.forEach((r, i) => {
    const n = Math.min(i, 8);
    r.chip.setCenter_([at[0] + (n % 3 - 1) * (MINI + GAP), at[1] + (Math.floor(n / 3) - 1) * (MINI + GAP)]);
    r.chip.setTransform_([k, 0, 0, k, 0, 0]);
    r.chip.setAlpha_(i > 8 ? 0 : 1);
  });
}
function grid(p) {                                            // the open folder: beside itself, its first row as high as it is
  const a = area(p), n = p.of.length, cols = n === 4 ? 2 : Math.min(n, 3), rows = Math.ceil(n / cols), w = cols * CELL[0] + 14, h = rows * CELL[1] + 14;
  const x = p.side ? a.r - CHIP - 10 - w : a.l + CHIP + 10, y = clamp(p.chipY - CHIP / 2 - 14, a.t, a.b - h);
  return { x, y, w, h, cells: p.of.map((r, i) => [x + 7 + CELL[0] * (i % cols + 0.5), y + 14 + CHIP / 2 + CELL[1] * Math.floor(i / cols)]) };
}
function arrange() {
  const p = pack, o = p.open, a = area(p);
  p.cross.setAlpha_(o ? 1 : 0);
  p.count.setAlpha_(p.n && !o ? 1 : 0);
  p.of.forEach(r => { r.count.setAlpha_(o && r.n ? 1 : 0); r.icon.layer().setShadowOpacity_(o ? 0.14 : 0); });
  if (!o) return settle(p.hold ? p.view.center() : [p.side ? a.r - CHIP / 2 : a.l + CHIP / 2, p.chipY]);
  const g = o.grid = grid(p);
  p.view.setCenter_([p.side ? a.r - CHIP / 2 : a.l + CHIP / 2, p.chipY]);
  o.plate.setBounds_([0, 0, g.w, g.h]);
  o.plate.setCenter_([g.x + g.w / 2, g.y + g.h / 2]);
  o.plate.setTransform_(ONE);
  p.of.forEach((r, i) => {
    r.chip.setCenter_(g.cells[i]); r.chip.setTransform_(ONE); r.chip.setAlpha_(1);
    o.names.get(r).setCenter_([g.cells[i][0] - g.x, g.cells[i][1] - g.y + CHIP / 2 + 13]);
  });
}
function tally() {                                            // all that is new in it
  const p = pack;
  if (!p) return;
  const n = p.of.reduce((sum, r) => sum + (r.n || 0), 0);
  if (n && n !== p.n) {
    const text = n > 99 ? "99+" : String(n), w = 13 + 9 * text.length, [x, y] = p.view.center();
    p.digits.setText_(text);
    p.digits.setFrame_([0, 0, w, 22]);
    middleOf(p.count, [x + 35 - w, y - 42, w, 22]);
  }
  p.n = n;
  fade(0.2, () => p.count.setAlpha_(n && !p.open ? 1 : 0));
}
function unpack() {                                           // open it
  const p = pack;
  if (!p || p.open || p.hold || locked) return;
  fold();
  known.forEach(r => hush(r, true));
  const a = area(p), o = { back: catcher(box([0, 0, a.w, a.h])), plate: glass(30), names: new Map(), front: frontApp(), over: null, grid: null }, effect = o.plate.effect();
  try {
    for (const type of ["UITapGestureRecognizer", "UIPanGestureRecognizer"]) gesture(type, "shut", o.back, p);
    p.of.forEach(r => {
      const l = label(12.5, 0, color("labelColor"), [0, 0, CELL[0] - 6, 17], nameOf(r.id));
      l.setTextAlignment_(1); l.setAlpha_(0);
      o.plate.contentView().addSubview_(l);
      o.names.set(r, l);
      r.chip.setUserInteractionEnabled_(true);
    });
    const g = grid(p);
    o.plate.setBounds_([0, 0, g.w, g.h]);
    o.plate.setCenter_(p.view.center());
    o.plate.setTransform_([0.18, 0, 0, 0.18, 0, 0]);
    o.plate.setEffect_(null);
    [o.back, o.plate].forEach(v => p.place.addSubview_(v));
    p.open = o;
    lift();
    spring(0.42, 0.8, () => { arrange(); o.plate.setEffect_(effect); });
    fade(0.18, () => o.names.forEach(l => l.setAlpha_(1)), 0.1);
  } catch (e) {                                               // never leave behind what takes all touches
    [o.back, o.plate].forEach(v => v.removeFromSuperview());
    owners.delete(key(o.back));
    p.open = null;
    log("MilkyWay Fix: the folder stays closed:", String(e));
    return scatter();
  }
  tick(1);
}
function plateAway(p) {                                       // what its opening has laid over the screen
  const o = p.open;
  if (!o) return;
  p.open = null;
  owners.delete(key(o.back));
  o.back.removeFromSuperview();
  o.plate.setUserInteractionEnabled_(false);
  if (o.over) { const { icon } = o.over; spring(0.3, 0.8, () => icon.setTransform_(ONE)); }
  fade(0.1, () => o.names.forEach(l => l.setAlpha_(0)));
  spring(0.32, 1, () => { o.plate.setCenter_(p.view.center()); o.plate.setTransform_([0.18, 0, 0, 0.18, 0, 0]); o.plate.setEffect_(null); });
  after(0.28, () => guarded("folder", () => o.plate.removeFromSuperview()));
}
function shutPack() {                                         // all back into it
  const p = pack;
  if (!p || !p.open) return;
  used = Date.now();
  plateAway(p);
  p.of.forEach(r => { r.chip.setUserInteractionEnabled_(false); if (r.edit) badge(r, false); });
  spring(0.4, 0.88, arrange);
}
function reach(p, g, state) {                                 // the finger that holds it
  const [x, y] = g.call("locationInView:", p.place);
  if (state === 1) { p.from = [x, y]; return unpack(); }
  const o = p.open;
  if (!o) return;
  if (p.from && Math.hypot(x - p.from[0], y - p.from[1]) > 14) p.from = null;                  // (it only shook)
  const { grid: f } = o, near = !p.from && x > f.x - 12 && x < f.x + f.w + 6 && y > f.y - 14 && y < f.y + f.h + 14, far = i => Math.hypot(f.cells[i][0] - x, f.cells[i][1] + 8 - y);
  const i = near ? p.of.reduce((best, r, n) => far(n) < far(best) ? n : best, 0) : -1, r = i < 0 || far(i) > 60 ? null : p.of[i], was = o.over;
  if (r !== was && state <= 2) {
    o.over = r;
    if (r) tick(0);
    spring(0.28, 0.7, () => { if (was) was.icon.setTransform_(ONE); if (r) r.icon.setTransform_([1.18, 0, 0, 1.18, 0, 0]); });
  }
  if (state === 3 && r) take(r);
}
function take(r) {                                            // an app was chosen in it
  const all = talks.get(r.id) || [], how = pref("tap");
  scatter(r);
  if (!all.length || how === "Mở ứng dụng") return choose(r, null, !unread(r.id) && !r.big);
  if (how === "Mở đoạn mới nhất") return choose(r, all[0]);
  unfold(r);
}
function scatter(first, held, still) {                        // no folder any more: each icon at a place of its own, first where it was; held: a finger has that one; still: others place them
  const p = pack;
  if (!p) return;
  const all = p.of.filter(r => r.packed && r.chip).sort((a, b) => (b === first) - (a === first));
  used = Date.now();
  unbin(p);
  plateAway(p);
  pack = null;
  owners.forEach((o, k) => { if (o === p) owners.delete(k); });
  p.tile.setUserInteractionEnabled_(false);
  all.forEach(r => { r.side = p.side; r.chipY = chipAt(r, p.side, p.chipY)[1]; r.packed = false; r.chip.setUserInteractionEnabled_(!r.aside); hush(r, true); });
  const a = area(p), x = p.side ? a.r - CHIP / 2 : a.l + CHIP / 2;
  spring(0.46, 0.8, () => all.forEach(r => {
    r.count.setAlpha_(r.n ? 1 : 0);
    r.icon.layer().setShadowOpacity_(0.3);
    if (still || r.busy) return;
    if (r !== held) r.chip.setCenter_([x, r.chipY]);
    r.chip.setTransform_(ONE);
    r.chip.setAlpha_(r.aside ? 0 : 1);
  }));
  fade(0.16, () => { p.view.setAlpha_(0); p.count.setAlpha_(0); });
  after(0.3, () => guarded("folder", () => [p.view, p.count].forEach(v => v.removeFromSuperview())));
}
function repack() {                                           // one of them has gone, or its app is open below
  const p = pack;
  if (!p) return;
  p.of = p.of.filter(r => {
    if (r.packed && known.get(r.id) === r && idle(r)) return true;
    r.packed = false; r.lost = true;
    const l = p.open && p.open.names.get(r);
    if (l) l.setAlpha_(0);
    return false;
  });
  if (p.of.length < 2) return scatter();
  tally();
  spring(0.42, 0.86, arrange);
}
function tear() {                                             // at once: the window it lies in goes, or the tweak is switched off
  const p = pack;
  if (!p) return;
  pack = null;
  [p.view, p.count, ...(p.open ? [p.open.back, p.open.plate] : []), ...(p.bin ? [p.bin.view] : [])].forEach(v => v.removeFromSuperview());
  p.of.forEach(r => { r.packed = false; });
}

function poked(r) {                                           // the icon at the side was tapped
  if (r.packed) return take(r);
  if (list && list.r === r) return fold();
  const all = talks.get(r.id) || [], how = pref("tap");
  if (stage) return onStage(r) ? collapse() : choose(r, unread(r.id) ? all[0] : null);
  if (!unread(r.id)) return choose(r, null, !r.big);
  if (how === "Mở ứng dụng") return choose(r, null);
  if (how === "Mở đoạn mới nhất") return choose(r, all[0]);
  unfold(r);
}

// ---- the list beside a bubble ----
const initials = name => { const sign = /[\p{L}\p{N}]/u, parts = name.split(" ").map(w => Array.from(w).find(c => sign.test(c))).filter(c => c); return (parts.length > 1 ? parts[0] + parts[parts.length - 1] : parts[0] || Array.from(name)[0] || "?").toUpperCase(); };
function ago(when) {
  const m = Math.max(0, Math.floor((Date.now() - when) / 60000));
  return m < 1 ? say("vừa xong", "now") : m < 60 ? m + say(" phút", "m") : m < 1440 ? Math.floor(m / 60) + say(" giờ", "h") : Math.floor(m / 1440) + say(" ngày", "d");
}
function line(l, view, i, frame, title) {                     // takes a touch as the lines of a menu do
  const v = catcher(box(frame));
  round(v, 23);
  v.setIsAccessibilityElement_(true);
  v.setAccessibilityLabel_(title);
  gesture("UILongPressGestureRecognizer", "row" + i, v, l.r).setMinimumPressDuration_(0);
  l.keys.push(key(v));
  view.addSubview_(v);
  return v;
}
function rule(view, x, y, w) {
  const v = box([x, y, w, 1 / device.scale]);
  v.setBackgroundColor_(color("separatorColor"));
  view.addSubview_(v);
}
function write(l) {                                           // its page: up to three chats, and a line for the app itself
  const shown = (talks.get(l.r.id) || []).slice(0, 3), w = l.w - 10, h = 10 + shown.length * ROW + FOOT, page = box([0, 0, l.w, h]), soft = color("secondaryLabelColor"), dark = color("labelColor");
  shown.forEach((t, i) => {
    const v = line(l, page, i, [5, 5 + i * ROW, w, ROW], t.name), face = box([20, (ROW - 42) / 2, 42, 42]), letters = label(16, 0.3, color("whiteColor"), [0, 0, 42, 42], initials(t.name));
    face.setBackgroundColor_(paint(TINTS[Array.from(t.name).reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7) % TINTS.length]));
    face.layer().setCornerRadius_(21);
    letters.setTextAlignment_(1);
    face.addSubview_(letters);
    v.addSubview_(face);
    if (t.fresh) { const dot = box([7, ROW / 2 - 4, 8, 8]); dot.setBackgroundColor_(color("systemBlueColor")); dot.layer().setCornerRadius_(4); v.addSubview_(dot); }
    const time = label(13, 0, soft, [w - 74, 13, 60, 18], ago(t.when));
    time.setTextAlignment_(2);
    v.addSubview_(time);
    v.addSubview_(label(16, 0.3, dark, [73, 11, w - 73 - 76, 21], t.name));
    const some = t.fresh > 1 ? t.fresh + say(" tin nhắn mới", " new messages") : t.fresh ? say("Tin nhắn mới", "New message") : say("Đã xem", "Seen");
    v.addSubview_(label(14.5, 0, soft, [73, 33, w - 73 - 14, 19], (pref("words") && t.text) || some));
    if (i) rule(page, 78, 5 + i * ROW, w - 78 - 9);
  });
  const y = 5 + shown.length * ROW, v = line(l, page, 9, [5, y + 1, w, FOOT], say("Mở ứng dụng", "Open app"));
  rule(page, 25, y, w - 34);
  v.addSubview_(picture("macwindow", 17, 5, dark, [20, 0, 42, FOOT]));
  v.addSubview_(label(16, 0.23, dark, [73, 0, w - 73 - 14, FOOT], say("Mở ", "Open ") + (nameOf(l.r.id) || say("ứng dụng", "app"))));
  Object.assign(l, { page, h, talks: shown });
  l.plate.contentView().addSubview_(page);
}
function besideOf(l) {                                        // its first chat as high as the bubble, all of it on the screen
  const a = area(l.r), [x, y] = l.r.chip.center(), way = l.r.side ? -1 : 1;
  return [x + way * (CHIP / 2 + 10 + l.w / 2), clamp(y - 5 - ROW / 2, a.t, a.b - l.h) + l.h / 2];
}
function unfold(r) {
  fold();
  hush(r, true);
  const a = area(r), l = { r, back: catcher(box([0, 0, a.w, a.h])), plate: glass(28), w: Math.min(WIDE, a.r - a.l - CHIP - 10), keys: [], front: frontApp() }, effect = l.plate.effect();
  l.keys.push(key(l.back));
  try {
    for (const type of ["UITapGestureRecognizer", "UIPanGestureRecognizer"]) gesture(type, "fold", l.back, r);
    write(l);
    const from = r.chip.center(), to = besideOf(l);
    l.plate.setBounds_([0, 0, l.w, l.h]);
    l.plate.setCenter_(from);
    l.plate.setTransform_([0.16, 0, 0, 0.16, 0, 0]);
    l.plate.setEffect_(null);
    l.page.setAlpha_(0);
    [l.back, l.plate].forEach(v => r.place.addSubview_(v));
    r.place.bringSubviewToFront_(r.chip);
    spring(0.42, 0.8, () => { l.plate.setCenter_(to); l.plate.setTransform_(ONE); l.plate.setEffect_(effect); });
    fade(0.18, () => l.page.setAlpha_(1), 0.09);
  } catch (e) {                                               // never leave behind what takes all touches: then the app alone
    [l.back, l.plate].forEach(v => v.removeFromSuperview());
    l.keys.forEach(k => owners.delete(k));
    log("MilkyWay Fix: no list:", String(e));
    return choose(r, null);
  }
  list = l;
  tick(0);
}
function refill() {                                           // something new while it is open
  const l = list, old = l.page, gone = l.keys.splice(1);
  gone.forEach(k => owners.delete(k));
  write(l);
  l.page.setAlpha_(0);
  fade(0.16, () => { old.setAlpha_(0); l.page.setAlpha_(1); });
  spring(0.36, 0.9, () => { l.plate.setBounds_([0, 0, l.w, l.h]); l.plate.setCenter_(besideOf(l)); });
  after(0.2, () => guarded("list", () => old.removeFromSuperview()));
}
function fold() {
  const l = list;
  if (!l) return;
  list = null; used = Date.now();
  l.keys.forEach(k => owners.delete(k));
  l.back.removeFromSuperview();
  fade(0.1, () => l.page.setAlpha_(0));
  spring(0.3, 1, () => { l.plate.setCenter_(l.r.chip.center()); l.plate.setTransform_([0.16, 0, 0, 0.16, 0, 0]); l.plate.setEffect_(null); });
  after(0.26, () => guarded("list", () => l.plate.removeFromSuperview()));
}
function picked(r, g, state, i) {
  if (!list || list.r !== r) return;
  const v = g.view(), [x, y] = g.call("locationInView:", v), [, , w, h] = v.bounds(), inside = x > -10 && y > -10 && x < w + 10 && y < h + 10;
  if (state <= 2) return v.setBackgroundColor_(inside ? color("tertiarySystemFillColor") : unseen());
  fade(0.2, () => v.setBackgroundColor_(unseen()));
  if (state !== 3 || !inside) return;
  tick(0);
  choose(r, list.talks[i] || null);
}

// ---- a message to try it with ----
const TRIAL = [["Mẹ", "Về ăn cơm nha con"], ["Nhóm lớp", "Hùng: Mai nhớ mang sách nhé"], ["Minh Anh", "Tối nay đi cà phê không?"]];
let tried = null, tries = 0;
function trial() {
  const wants = !!pref("trial"), first = tried === null;
  if (wants === tried) return;
  tried = wants;
  const turn = ++tries;
  if (first) return;                                          // it was left on
  if (!wants) return void talks.forEach((all, id) => { all.forEach(t => { if (t.key.startsWith("trial")) t.fresh = 0; }); talks.set(id, all.filter(t => !t.key.startsWith("trial"))); news(id); });
  if (!host || host.isHidden()) log("MilkyWay Fix: MilkyWay is off, so there is no place for a bubble");
  const id = Object.values(MESSENGERS).find(i => wanted(i) && nameOf(i));
  if (!id) return log("MilkyWay Fix: none of the apps in the settings is installed");
  TRIAL.forEach(([name, text], i) => after(1.5 + 1.1 * i, () => guarded("trial", () => { if (tries === turn && on) told(id, "trial" + i, { name, text, note: null, url: null }, "trial" + turn + i, false); })));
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
    spring(0.25, 1, () => put(r, { x: r.g.x, y, s: r.g.s }));
  } else if (r.before !== null) {
    const g = r.before;
    r.before = null;
    spring(0.32, 1, () => put(r, within(r, { x: r.g.x, y: g.y, s: r.g.s })));
  }
}
function keyboardAt(up, frame) {                              // what iOS tells
  const [, , w, h] = frame || [0, 0, 0, 0], top = up && w >= W - 1 && h > 100 && h < H - 100 ? H - h : null;
  if (top !== null) { heardTop = top; heardAt = Date.now(); }
  else if (keyTop !== null && watching() && under(LOOK())) return;           // it is that of another app that has gone
  keysAt(top);
}
// But iOS does not tell it of every app in a window. So while one could type in one, SpringBoard is asked whether there is a
// keyboard at a point of the screen, as jinsb's ClipLog does it, and where it begins.
const INSIDE = "pointInScreenFixedCoordinateSpace:isInsideKeyboardContentOnDisplay:", LOOK = () => H - 150;
let heardTop = null, heardAt = 0, felt = null, missed = 0, noted = "", sense, display = null;            // sense: who answers; null: nobody
// A keyboard comes up in a quarter of a second, and it nearly always ends where the last one did. So as soon as there is one, the
// window goes to that place with it, and does not wait until the keyboard stands still; and then it is measured.
const PULSE = 0.07;
let pulse = false, settled = 0, guessed = 0, felt0 = null, checked = 0;                 // settled: where the last one began; guessed: since when it is only a guess
function attend() {                                           // while one could type in a window
  if (pulse || !watching()) return;
  pulse = true;
  let n = 0;
  const stop = every(PULSE, () => {
    if (n++ % 5 || watching()) { if (on && !(lead && lead.start)) guarded("keyboard", () => feel(true)); return; }            // (not while a window is being moved)
    pulse = false;
    stop();
  });
}
const vanished = () => { const now = Date.now(); if (!missed) missed = now; return now - missed >= 120; };                // not at the first look without it
const watching = () => on && !locked && !!host && (stage ? !area(stage.r).way : [...known.values()].some(r => !r.away && !r.busy && r.view && !area(r).way));
function under(y) {
  if (sense === undefined) {
    const all = ask(app(), "systemUIScenesCoordinator"), one = all ? ask(all, "inputUISceneController") : null;
    if (all && !one) return false;                            // there has been no keyboard yet
    display = ask(scene.screen(), "displayIdentity");
    sense = one && display && has(one, INSIDE) ? one : null;
    if (!sense) log("MilkyWay Fix: iOS cannot be asked where the keyboard is");
  }
  return !!sense && !!sense.call(INSIDE, [W / 2, y], display);
}
function feel(sure) {
  if (!sure && !watching()) return;
  const y = LOOK();
  if (!under(y)) {
    felt = null;
    felt0 = null;
    if (sense && keyTop !== null && vanished()) keysAt(null);
    return;
  }
  missed = 0;
  if (!guessed && felt !== null && keyTop !== null && Date.now() - checked < 300) return;
  checked = Date.now();
  if (!guessed && felt !== null && keyTop !== null && keyTop <= felt && felt - keyTop < 70 && under(felt + 5) && !under(felt - 5)) return;       // as before
  let low = y, high = H * 0.3;
  if (under(high)) return;                                    // no keyboard is that large
  while (low - high > 1) { const m = (low + high) / 2; if (under(m)) low = m; else high = m; }
  felt = Math.floor(low);
  const still = felt0 !== null && Math.abs(felt - felt0) < 1.5, before = settled || Math.round(H * (1 - KEYBOARD));
  felt0 = felt;
  if ((keyTop === null || guessed) && felt > before + 2 && !still && Date.now() - (guessed || Date.now()) < 500) {          // it is on its way up
    if (!guessed) guessed = Date.now();
    return keysAt(before, true);
  }
  checked = still ? Date.now() : 0;
  if (!still && heardTop !== null && Date.now() - heardAt < 500 && felt > heardTop) return;                 // iOS has told where it goes
  const lately = heardTop !== null && Date.now() - heardAt < 4000, top = lately && heardTop < felt && felt - heardTop < 70 ? heardTop : felt;      // the row of suggestions may not count as keyboard here
  const note = top + " (asked " + felt + ", told " + (lately ? heardTop : "nothing") + ")";
  if (noted !== note) { noted = note; log("MilkyWay Fix: the keyboard begins at", note); }
  keysAt(top);
}
function keysAt(top, guess) {
  missed = 0;
  if (!guess) { guessed = 0; if (top !== null) settled = top; }
  if (top === keyTop) return;
  keyTop = top;
  if (on && stage) guarded("keyboard", () => spring(0.24, 1, () => tall(stage.r)));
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
  if (stage) guarded("window", () => stage.back.removeFromSuperview());
  guarded("window", tear);
  pack = null;
  known.clear(); dressed.clear(); owners.clear(); strange.clear();
  list = stage = null;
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
  if (!stage) guarded("keyboard", () => { if (watching()) { attend(); if (!pulse) feel(); } else if (sense && keyTop !== null && !locked && !under(LOOK()) && vanished()) { felt = null; keysAt(null); } });
  const walk = (place, depth) => listed(place.subviews()).forEach(view => {
    const name = kind(view);
    if (name.startsWith("MWWindowView")) { if (!dressed.has(key(view)) && !strange.has(key(view)) && view.alpha() > 0) appear(view, true); }
    else if (name.startsWith("MWPassthroughView") && depth < 3) walk(view, depth + 1);          // with a second display its windows lie in one more view
  });
  walk(host, 0);
  const waiting = pref("bubble") && !locked ? [...talks.keys()].filter(id => !known.has(id) && unread(id)) : [];
  const now = known.size || waiting.length || lent.size ? frontApp() : "", gone = left, sure = Date.now() - asked > 900;
  let whole = null;
  waiting.forEach(id => guarded("bubble", () => { if (now === id && (whole = whole || covering()).includes(id)) seen(id); else bubble(id); }));
  if (list && (locked || list.front !== now)) fold();
  if (pack && pack.open && (locked || pack.open.front !== now)) guarded("folder", shutPack);
  if (known.size > 1 && pref("pack") && Date.now() - used >= REST && calm()) guarded("folder", gather);
  left = now;
  if (unsure && !now && (gone || Date.now() - looked > 6000) && alone()) clearUp();              // the chat was left over an app, and now that one is left, too; or the list was open then
  if (gone !== now && lent.has(gone)) [0.8, 2.5].forEach(s => after(s, () => guarded("sleep", () => { if (left !== gone) lull(gone); })));
  if (stage && (sure || stage.now !== now)) {                 // what lies below it has changed: one has gone somewhere else
    asked = Date.now(); stage.now = now; whole = whole || covering();
    if (whole.join() !== stage.under) guarded("chat", () => collapse());
  }
  if (pref("lock") && !locked && !holder && lead && !((lead.away && !onStage(lead)) || lead.aside || lead.busy) && Date.now() - gave > 3000) { gave = Date.now(); guarded("keyboard", () => give(lead)); }
  known.forEach(r => guarded("look", () => {
    if (r.busy || (!r.view && r.born)) return;
    if (r.view && !r.view.superview()) return drop(r);        // MilkyWay has closed it
    if (r.scene && !r.scene.isValid()) return close(r);       // its app has ended
    if (!r.view && !r.kept && !unread(r.id)) return close(r);  // a bubble with nothing to tell
    if (now !== r.id) r.clear = true;                         // (a window can be made out of the very app that is being left)
    if (sure && (r.aside || now === r.id)) { asked = Date.now(); whole = whole || covering(); if (!whole.includes(r.id)) r.clear = true; }
    if (whole && r.clear && whole.includes(r.id) !== r.aside) {          // its app is open on the whole screen: the window steps aside until it is left
      if (!r.aside) seen(r.id);
      if (onStage(r)) collapse();
      hush(r, true);
      if (!r.view && !r.kept) return close(r);
      r.aside = !r.aside;
      used = Date.now();
      if (r.packed) repack();
      if (!r.aside && r.lost) { const to = chipAt(r, r.side, r.chipY); r.chipY = to[1]; r.chip.setCenter_(to); r.chip.setTransform_(ONE); r.count.setAlpha_(r.n ? 1 : 0); r.icon.layer().setShadowOpacity_(0.3); }          // it was in the folder
      r.lost = false;
      if (r.aside) release(r); else if (r.away) doze(r, 0.6);
      [r.card, r.shade, r.tools, r.chip].forEach(v => { if (v) v.setUserInteractionEnabled_(!r.aside); });
      fade(0.2, () => { const a = r.aside ? 0 : 1; if (r.away) r.chip.setAlpha_(a); else { r.card.setAlpha_(a); r.shade.setAlpha_(a); r.tools.setAlpha_(a); } });
    }
    if (r.start || r.hold) return;
    const a = area(r);
    if (r.way !== a.way) {                                    // the phone was turned: each way up has its own places
      r.way = a.way;
      if (list && list.r === r) fold();
      hush(r, true);
      if (stage) collapse();
      if (r.packed) { if (pack.way !== a.way) { shutPack(); pack.way = a.way; pack.chipY = chipAt(pack, pack.side, pack.chipY)[1]; spring(0.4, 0.9, arrange); } }
      else if (r.away) { const to = chipAt(r, r.side, r.chipY); r.chipY = to[1]; spring(0.4, 0.9, () => r.chip.setCenter_(to)); } else { r.before = null; glide(r, within(r, r.rest[a.way] || r.g)); }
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
  guarded("sleep", () => {
    if (!on || !info || !host || !lent.size) return;
    asker = info.keyboardOnScreen() ? String(ask(info, "sourceBundleIdentifier") || "?") : "";
    if (asker) typing(asker);
  });
  return handled;
});
// The app switcher is told of some that the arbiter does not tell (as PullOver Pro found out).
hook("SBFluidSwitcherViewController", "_handleKeyboardFrameWillChange:", (self, orig, note) => {
  orig();
  guarded("keyboard", () => {
    if (!on || !host || !note) return;
    const value = note.call("valueForKeyPath:", "userInfo.UIKeyboardFrameEndUserInfoKey"), f = !value || Array.isArray(value) ? value : value.CGRectValue();
    if (f) keyboardAt(f[1] < H - 100 && f[1] + f[3] >= H - 1, f);
  });
});
// Swiped up from the home bar while a chat is open: the chat goes, and the app below stays. The gesture belongs to SpringBoard
// and asks there whether it may begin. It is told no, once; the next swipe leaves the app as always.
const BOTTOM = 4;                                             // UIRectEdgeBottom
function kept(edge, recognizer) {                             // true: this swipe was for the chat
  if (!on || !stage || locked || !recognizer) return false;
  const pull = edge ? ask(edge, "edgePullGestureRecognizer") || ask(edge, "screenEdgePanGestureRecognizer") : null;
  if (pull ? key(pull) !== key(recognizer) : !/Pan/.test(kind(recognizer))) return false;             // (a tap on that edge is asked about, too)
  let side = BOTTOM;
  if (edge && has(edge, "edgePullGestureRecognizer")) try { side = Number(edge.call("valueForKey:", "_screenEdge")) || BOTTOM; } catch (e) { }
  if (side !== BOTTOM) return false;                          // Notification Center, Control Center
  after(0.02, () => guarded("home", () => { if (stage) collapse(); }));
  return true;
}
// ---- after a chat ----
// Once a chat has gone the Home Screen has to get every touch again, the swipe from page to page as well. iOS draws the keyboard
// in a window of its own over the whole screen, and that one stays when the app it belongs to goes to sleep while it is being
// typed into. MilkyWay has a second window for a keyboard, too, and forgets it when a window is closed. So a little later this
// looks at what would take a finger on the Home Screen, clears it away, and writes down what it was.
let doubt = 0, looked = 0, unsure = false, said = "", asker = "", usual = null;              // asker: whose keyboard is on the screen, as iOS has told
const alone = () => on && !!host && !locked && !stage && !list && !(pack && (pack.open || pack.hold)) && [...known.values()].every(r => r.away && !r.busy && !r.hold);
function clearUp() {
  const mine = ++doubt;
  unsure = true; looked = Date.now();
  [0.6, 1.7, 4].forEach((s, step) => after(s, () => guarded("free", () => { if (mine === doubt && alone()) freeUp(step); })));
}
function freeUp(step) {
  const found = [], home = !frontApp(), safe = (what, fn) => { try { fn(); } catch (e) { found.push("(" + what + ": " + e + ")"); } };
  safe("window", () => known.forEach(r => {                   // a chat that is in its icon again
    const over = [r.card, r.shade, r.tools].filter(v => !v.isHidden());
    if (!over.length) return;
    r.turn++;
    over.forEach(v => v.setHidden_(true));
    r.chip.setHidden_(false);
    if (!r.aside) r.chip.setAlpha_(1);
    found.push("the window of " + r.id);
  }));
  safe("touches", () => { for (const at of spots()) for (let n = 0; n < 4; n++) {               // anything else in MilkyWay's window
    const v = finger(host, at), u = v && layerOf(v);
    if (!u || strange.has(key(u)) || [...[...known.values()].flatMap(r => [r.chip, r.note && r.note.view]), pack && pack.view].some(x => x && key(x) === key(u))) break;
    u.setUserInteractionEnabled_(false);
    u.setHidden_(true);
    found.push(kind(v) + " in " + kind(u));
  } });
  safe("keyboard", () => {
    const there = [LOOK(), H * 0.68].some(under), its = lent.has(asker) && frontApp() !== asker;
    if (!its && !(home && there && !asker)) return;
    found.push("the keyboard" + (asker ? " of " + asker : "") + (there ? "" : ", not seen"));
    if (asker) lull(asker);
    const way = [["UIKeyboardArbiterManager", "sharedArbiterManager"], ["_UIRemoteKeyboards", "sharedRemoteKeyboards"]].map(([c, one]) => ask(cls(c), one)).find(k => has(k, "forceKeyboardAway"));
    if (way) { way.forceKeyboardAway(); asker = ""; } else found.push("(it cannot be sent away)");
  });
  if (home) safe("handles", () => {                           // an app that SpringBoard still counts among those on the screen
    const m = app().sceneManager(), set = ask(m, "externalForegroundApplicationSceneHandles");
    listed(set && ask(set, "allObjects")).forEach(h => {
      const a = ask(h, "application"), id = a ? String(a.bundleIdentifier()) : "", r = known.get(id);
      if (!lent.has(id) || (r && (r.view || r.born))) return;
      for (const name of ["_externalApplicationSceneHandles", "_externalForegroundApplicationSceneHandles"]) { const its = m.call("valueForKey:", name); if (its) its.removeObject_(h); }
      if (has(m, "_removeReportedForegroundExternalApplicationSceneHandle:")) m.call("_removeReportedForegroundExternalApplicationSceneHandle:", h);
      found.push("the place of " + id + " among the apps in front");
    });
  });
  if (step) safe("windows", () => above().forEach(w => { if (kind(w).startsWith("MWPassthrough")) { w.setHidden_(true); found.push("MilkyWay's window for a keyboard"); } }));          // (it shows it again when it needs it)
  if (home && step) safe("pages", () => pages(step === 2).forEach(x => found.push(x)));
  if (found.length || (home && step === 2)) {
    let text = found.length ? "was in the way after a chat: " + found.join("; ") : "nothing is in the way after a chat";
    if (home && step === 2) safe("list", () => { const more = above().map(called).filter(n => usual && !usual.has(n)); if (more.length) text += "; windows that came with it: " + more.join(", "); });
    if (said !== text) { said = text; log("MilkyWay Fix:", text); }
  }
  if (home && step === 2) unsure = false;
}
const spots = () => [[W * 0.5, H * 0.3], [W * 0.3, H * 0.5], [W * 0.66, H * 0.7]];
const finger = (w, at) => w.isHidden() || !(w.alpha() > 0.01) ? null : w.call("hitTest:withEvent:", at, null);
function layerOf(view) {                                      // what lies directly in MilkyWay's window, and holds that view
  let u = view, up = u.superview();
  while (up && key(up) !== key(host) && !kind(up).startsWith("MWPassthroughView")) { u = up; up = u.superview(); }
  return up ? u : null;
}
const called = w => kind(w) + " " + Math.round(Number(w.windowLevel()));
function above() {                                            // the windows over the Home Screen
  const all = listed(cls("UIWindow").call("allWindowsIncludingInternalWindows:onlyVisibleWindows:", true, true)).filter(w => { const s = ask(w, "windowScene"); return key(w) !== key(host) && (!s || key(s) === key(scene)); });
  const home = all.find(w => kind(w).startsWith("SBHomeScreenWindow")), level = home ? Number(home.windowLevel()) : 0;
  return all.filter(w => Number(w.windowLevel()) > level);
}
function pages(act) {                                         // may they be swiped at all?
  const out = [], seen = v => !!v.window() && !v.isHidden(), all = views("SBFolderView").filter(seen), root = all.filter(v => kind(v).startsWith("SBRootFolderView"));
  if (all.length > root.length || root.some(v => ask(v, "isEditing"))) return out;              // a folder is open, or the icons are being moved
  root.forEach(v => {
    const scroll = ask(v, "scrollView"), pan = scroll && ask(scroll, "panGestureRecognizer");
    if (ask(v, "isScrollingDisabled")) {
      const set = v.call("valueForKey:", "_scrollingDisabledReasons"), why = listed(set && ask(set, "allObjects")).map(String);
      out.push("the pages were held" + (why.length ? " for " + why.join(", ") : ""));
      if (act && has(v, "_setScrollingDisabled:forReason:")) why.forEach(x => v.call("_setScrollingDisabled:forReason:", false, x));
    }
    if (scroll && !scroll.isScrollEnabled()) { out.push("the pages could not scroll"); if (act) scroll.setScrollEnabled_(true); }
    if (pan && !pan.isEnabled()) { out.push("the swipe was off"); if (act) pan.setEnabled_(true); }
    for (let u = scroll || v; u; u = u.superview()) if (!u.isUserInteractionEnabled()) { out.push(kind(u) + " took no touches"); if (act) u.setUserInteractionEnabled_(true); }
  });
  return out;
}
const may = (c, sel, asEdge) => hook(c, sel, (self, orig, recognizer) => { let mine = false; guarded("home", () => { mine = kept(asEdge ? self : null, recognizer); }); return mine ? false : orig(); });
may("SBGrabberTongue", "gestureRecognizerShouldBegin:", true) || may("SBFluidSwitcherGestureManager", "_shouldBeginBottomEdgePanGesture:", false);
may("SBHomeGestureInteraction", "gestureRecognizerShouldBegin:", true);
// Nobody keeps the keyboard on the Lock Screen: a passcode may need it.
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => { orig(); guarded("lock", () => { locked = self.lockState() !== 0; if (locked) { release(); fold(); shutPack(); if (stage) collapse(); known.forEach(r => hush(r, true)); } }); });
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
// What apps tell: all of it goes through here. (If that is no longer so: what is shown as a banner.)
const BANNERS = "SBNotificationBannerDestination", SOURCES = [["NCNotificationDispatcher", "NotificationWithRequest:"], [BANNERS, "NotificationRequest:"]];
const replaced = (self, request) => { let done = false; guarded("banner", () => { done = !!request && instead(self, request); }); return done; };
const listen = (c, sel, fn) => hook(c, sel, (self, orig, request) => { const done = c === BANNERS && sel.startsWith("post") && replaced(self, request) ? undefined : orig(); guarded("chat", () => { if (request) fn(request); }); return done; });
const source = SOURCES.find(([c, sel]) => listen(c, "post" + sel, request => heard(request, false)));
if (source) { listen(source[0], "withdraw" + source[1], withdrawn); listen(source[0], "modify" + source[1], request => heard(request, true)); }
if (source && source[0] !== BANNERS) hook(BANNERS, "postNotificationRequest:", (self, orig, request) => { if (!replaced(self, request)) orig(); });
if (!source) log("MilkyWay Fix: no bubbles: this iOS tells of its notifications in another way");

onPrefs(() => guarded("settings", () => {
  if (!pref("lock")) release();
  if (!pref("pack")) guarded("folder", () => scatter());
  gave = 0;
  talks.forEach((all, id) => { if (!pref("bubble") || !wanted(id)) { seen(id); talks.delete(id); soon(); } });
  trial();
}));
onSwitch(value => { on = !!value; guarded("turning", () => steer(on)); if (!on) { guarded("switch", fold); guarded("switch", tear); guarded("switch", () => { if (stage) { stage.back.removeFromSuperview(); stage = null; } }); talks.clear(); known.forEach(r => guarded("switch", () => restore(r))); known.clear(); dressed.clear(); owners.clear(); lead = null; } });
after(1.2, () => guarded("start", () => {
  scene = app().windowSceneManager().embeddedDisplayWindowScene();
  const size = scene.screen().bounds(), tongue = listed(cls("NSLocale").preferredLanguages())[0];
  W = Math.min(size[2], size[3]); H = Math.max(size[2], size[3]);
  vietnamese = !tongue || String(tongue).startsWith("vi");
  target = make(TARGET);
  trial();
  log("MilkyWay Fix", VERSION, "ready on", device.model, "iOS", device.system, resident ? "" : "- jinsb is older than 2.4.0");
  const soon = "noteInterfaceOrientationChanged:duration:updateMirroredDisplays:force:logMessage:";
  if (has(app(), soon)) hook("SpringBoard", soon, (self, orig) => { orig(); after(0.02, () => guarded("look", look)); });              // (without it: a little later)
  every(0.35, () => guarded("look", look));
}));
