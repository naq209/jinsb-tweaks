// NotchCall for jinsb, iOS 27: the notch grows when somebody calls, and has the buttons to answer and to decline. It also
// tells what the phone is doing, in the line of the status bar: charging, silent or not, and how loud it is.
//
// iOS's own call banner is left alone. The grown notch lies over it, so if anything here fails, or the notch is swiped up,
// the banner is still there and the call can be answered as always. While the phone is locked, lies on its side, or is in
// another call, iOS shows what it always shows. The small panels of iOS for the volume and for silent mode are left out while
// the notch shows the same, and only then.
//
// GPL-3.0. How the window is made and how touches reach a script follow Edge Launcher by Jond_ie
// (https://github.com/Jond-ie/jinsb-repo, GPL-3.0). The springs are those of the Dynamic Island when it opens to a card and
// folds away, as agent-island measured them in the iPhone 17 simulator, iOS 27 (https://github.com/vihAan02/agent-island, MIT).
const VERSION = "0.3";
const TARGET = "SBFloatingDockController", ACTION = "handlePresentFloatingDockHoverGesture:", NAME = "notchcall.";   // takes our gestures; the object is never set up
const SPRING = "animateWithSpringDuration:bounce:initialSpringVelocity:delay:options:animations:completion:";        // iOS 17 and later
const SPRING_OLD = "animateWithDuration:delay:usingSpringWithDamping:initialSpringVelocity:options:animations:completion:";
const OPENS = 0.485, CLOSES = 0.45, CLOSES_DAMPING = 0.93;     // seconds for about one swing; 1 = no bounce
const EAR_L = "iVBORw0KGgoAAAANSUhEUgAAAEgAAABICAQAAAD/5HvMAAACq0lEQVR42s2ZS2sTURiGn3NJhbTaUKpI8VKkKogoUhCpLlRahYKIgmvBH9C9K3+AP0OwoAtduBA3RRSki4qCF1TwglZQ3BRKhWRmjos5jWmapLnNnO8NgTAE8vC+7/m+SaIA0Iyi2UmJPYxzgIPsY4xtrCtCoVHkoGYfMsgYRzjOJMcY99cSEjQ6HyBV83QkNe8Y4DBnuMAUuwCIIUu3VNPr6cMR+ysjTHGJi+z3IWbuVXNkjcVUo7zKPVZwOGJiXN8fHYCZKtZebvLOQ0WhgOqxBrjGswyc6jJG61/N8ASHI+obVA/dMv5IzPICh6MSFiiV8WftBl98fIGBUigFlLhNhKNCEhoI8J06yWLPPvVxXlmgwC3KPfWpr0oHwine9hBd3+e6BYa5gyPpKroMlPo0R4zrYo5ntP8MMM2vLtqUmQrAId7gKMsASkfBKAsdupSpDFDkQUdIGStdLPMdIJE9kvZIZRlA6T0nPGzTpVyk0RR52hYSeSHBCO/bGJW5yQAT/N5yoeQoC5wjIWq5dnNVAZjbokk5ywJ3WyLl/rXTMMSHFneVucsAk1SaNcnkDuSwLKM5Txzq14FGsVleNplJQWSAE0SNYjNBgByWn+zgNImc2DRD/Ggwt4PJANcb9CioR4qlTUiE9Whm04gkNNJCnUfBgc7WeRRYGlgkqfEosCxwZUNoweeRosCn/7EZwnsUMci0nFWrgd2s4vxeEyAD3K/eRQqQRXG5WmwRixaKLKehSSiSw7LGo5p/ngS0SDHrjz5SQhvmD45Extl3GFZ4DsRChhEKxWMESQNHSTb82xu8RQW+yjj26y2q8BopC817tCQJyAGvpNV6gjKiIivyWVJkir9806JCc3yUBARIiizVd4OkWjtK0oC2G2GRGWkdcsJ4kGaQQP0DyG52og6Dt3wAAAAASUVORK5CYII=";
const EAR_R = "iVBORw0KGgoAAAANSUhEUgAAAEgAAABICAQAAAD/5HvMAAACyUlEQVR42u2aT2sTQRjGf7ubeIiFinjw4q148iKCeFSwl15EwbPgB+jdUz+AfgVPgoIeFPSgvRSxVHqIWNFKLcRUa8FaioWqmJ2d10Mmf5qmJruZ3RnBGXJYsoRfnud535nNJEAoYggaodS+/s0Gn1ilRp11vvMNzRYagtyBNJqQ0FzVeUOVJZbZ4Ee/2/MEEjQQAbDJArPMs0Kj646QAJCuV25AGm0MWuMZj1lg27wTESBmHvA9bM+EBEHY4T5XONwGKRlFBgprcyoDs8wNTrRRomFA7AO1lHnBVQ5lQbEJlKAQhFkmzeeW0qPYA4oRhJdMmcqNssLYAGra9JHrppCj0btF9qmJERQ3OWKUsdK+RtNmkbMmM9b6afbcNJihPEqAbQE1rXrHOVPcllec9FZphDuM29YmG5BCSJjOQ5ssQDHCVy6aRRLXQA2Et5wEynnu5dKoM8cxmyU+ClCM8JBKXslJCxQj3DOLA+6BGgYnzB+HIdV51N4BOweKEZ5TKUadwUAK4T1Hi8jOMEAJmk0m8q+s4YA0Cs2FvPvO8EAxwnS+XTkNUIxwt2h1DgZKEFYYy28JTQekUcScKTbMfwOKEWZc2NUfSCG8ouTCrn5AGoXitBu7+gEphFuu7NoPlKBZZ6yohXQwkEK45s6uXiCFUCVwqQ/72uGkW33o0WfONQ49+pz3B0ihWSxyIzYYSLjssv/sBUoQVikTuKyv7qcsDdwmJiro7GOAQhphl+M+JIj2duOB+/rqACmESwTuA905yfpCBVwHuhXqBOEJPym5D3RToQRhytavzFg42RK2GPfDMAhJgHl2fOhAncb41H2H3nsYecqPltgKdZ2yLwlq6rLkxxrWAar6o08T6HXrzNyP0WDCp0hDzZdVrGXZGr8K+AdICqAPiE+GhdTwaoR89hFIfALa9kuhiIhdvywT8C1F/8c/Nf4AvwqrJ1RC3H4AAAAASUVORK5CYII=";
const LEVEL = 2500, LONGEST = 90;                             // window level; seconds
const SIDE = 16;                                              // from the end of the notch to what is written beside it
const make = name => cls(name).alloc();
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const ask = (obj, sel) => has(obj, sel) ? obj.call(sel) : null;
const color = name => cls("UIColor").call(name);
const rgb = (r, g, b) => cls("UIColor").call("colorWithRed:green:blue:alpha:", r / 255, g / 255, b / 255, 1);
const num = (key, other) => { const v = Number(pref(key)); return pref(key) !== null && Number.isFinite(v) ? v : other; };
const clamp = (v, low, high) => Math.min(Math.max(v, low), high);

let on = true, ui = null, W = 0;
let showing = null;                                           // { call, preview, since }
let test = null;                                              // the pretended call, from the switch to its end: { rings }
let state = null;                                             // { what, id }: what the phone is doing, shown for a moment
let ignored = false;                                          // swiped away or answered: not again for this call
let turn = 0, failed = "", job = null, ran = false, block = null, looked = false;

// ---- animation ----
// A script can make a block only where it lives in SpringBoard. Elsewhere the notch grows without the bounce.
function byBlock(change, send) {                              // UIView runs the block before it returns
  if (typeof callback !== "function") return false;
  job = change; ran = false;
  try {
    if (!block) block = callback(() => { ran = true; if (job) job(); });
    send(block);
  } catch (e) { log("NotchCall: no animation block:", String(e)); }
  job = null;
  return ran;
}
function plainly(seconds, delay, change) {
  const view = cls("UIView");
  view.call("beginAnimations:context:", null, null);
  try {
    view.call("setAnimationDuration:", seconds);
    if (delay && has(view, "setAnimationDelay:")) view.call("setAnimationDelay:", delay);
    view.call("setAnimationCurve:", 2);
    view.call("setAnimationBeginsFromCurrentState:", true);
    change();
  } finally { view.call("commitAnimations"); }
}
// How long such a spring takes to come to rest: the older method wants to know that instead.
function rest(response, damping) {
  const z = clamp(damping, 0.05, 0.995);
  return Math.log(1000 * z / Math.sqrt(1 - z * z)) * response / (2 * Math.PI * z);
}
function spring(response, damping, change) {                  // 6: touches are allowed, and it goes on from where it is
  const view = cls("UIView");
  const done = byBlock(change, b => has(view, SPRING) ? view.call(SPRING, response, 1 - damping, 0, 0, 6, b, null)
    : view.call(SPRING_OLD, rest(response, damping), 0, damping, 0, 6, b, null));
  if (!done) plainly(response * 0.85, 0, change);
}
function fade(view, to, seconds, delay) {
  const change = () => view.setAlpha_(to);
  if (!byBlock(change, b => cls("UIView").call("animateWithDuration:delay:options:animations:completion:", seconds, delay, 6, b, null))) plainly(seconds, delay, change);
}

// ---- the shape: a black view with round corners below, and two small pictures for the inward curves beside it ----
const opened = () => { const m = clamp(num("margin", 8), 0, 40); return { w: W - 2 * m, h: num("height", 148), r: 42, ear: Math.min(m, 22) }; };
const closed = () => ({ w: num("notchWidth", 162), h: num("notchHeight", 33), r: 20, ear: 6 });
const beside = () => { const m = clamp((W - num("notchWidth", 162)) / 2 - 90, 8, 40); return { w: W - 2 * m, h: num("notchHeight", 33) + 7, r: 20, ear: 6 }; };       // as long as the status bar, up to the round corners of the screen
function shape(s) {
  const x = (W - s.w) / 2, k = s.w / ui.size[0];
  ui.panel.setFrame_([x, 0, s.w, s.h]);
  ui.panel.layer().setCornerRadius_(Math.min(s.r, s.h / 2));
  ui.left.setFrame_([x - s.ear, 0, s.ear, s.ear]);
  ui.right.setFrame_([x + s.w, 0, s.ear, s.ear]);
  ui.content.call("setCenter:", [s.w / 2, s.h / 2]);          // what is in it comes out of the notch and grows with it
  ui.content.setTransform_([k, 0, 0, k, 0, 0]);
  ui.near.setCenter_([SIDE + ui.room / 2, 21]);               // these two go outwards with the ends of the notch, as if they came from behind it
  ui.far.setCenter_([s.w - SIDE - ui.room / 2, 21]);
}
function picture(base64) {
  const data = make("NSData").call("initWithBase64EncodedString:options:", base64, 0);
  return cls("UIImage").call("imageWithData:scale:", data, 3);
}
function symbol(name, points) {
  const how = cls("UIImageSymbolConfiguration").call("configurationWithPointSize:weight:scale:", points, 6, 2);      // semibold
  const view = make("UIImageView").initWithImage_(cls("UIImage").call("systemImageNamed:withConfiguration:", name, how));
  view.setTintColor_(color("whiteColor"));
  view.setContentMode_(4);                                    // center
  return view;
}
function label(points, weight, tint) {
  const l = make("UILabel").initWithFrame_([0, 0, 10, 10]);
  l.setFont_(cls("UIFont").call("systemFontOfSize:weight:", points, weight));
  l.setTextColor_(tint);
  l.setAdjustsFontSizeToFitWidth_(true);
  l.setMinimumScaleFactor_(0.7);
  return l;
}
function gesture(kind, name, view) {
  const g = make(kind).call("initWithTarget:action:", ui.target, ACTION);
  g.setName_(NAME + name);
  view.addGestureRecognizer_(g);
  return g;
}
const BUTTON = 48, FACE = 46, EDGE = 18, GAP = 10;
function button(name, back, icon, title) {
  const b = make("UIView").initWithFrame_([0, 0, BUTTON, BUTTON]);
  b.setBackgroundColor_(back);
  b.layer().setCornerRadius_(BUTTON / 2);
  const i = symbol(icon, 22);
  i.setFrame_([0, 0, BUTTON, BUTTON]);
  b.addSubview_(i);
  b.setIsAccessibilityElement_(true);
  b.setAccessibilityLabel_(title);
  b.setAccessibilityTraits_(1);                               // button
  ui.content.addSubview_(b);
  gesture("UITapGestureRecognizer", name, b);
  return b;
}
function build() {
  const scene = cls("UIApplication").sharedApplication().windowSceneManager().embeddedDisplayWindowScene();
  if (!scene) throw new Error("no window scene");
  const size = scene.screen().bounds(), H = Math.max(size[2], size[3]);
  W = Math.min(size[2], size[3]);
  const window = make("SBFTouchPassThroughWindow").call("initWithWindowScene:role:debugName:", scene, null, "NotchCall");
  window.setHidden_(true);
  window.setFrame_([0, 0, W, H]);
  window.setWindowLevel_(LEVEL);
  window.setBackgroundColor_(color("clearColor"));
  whenGone(window, "setHidden:", 1);
  ui = { window, target: make(TARGET), size: [W, 100] };
  try {
    ui.panel = make("UIView").initWithFrame_([0, 0, 10, 10]);
    ui.panel.setBackgroundColor_(color("blackColor"));
    ui.panel.setClipsToBounds_(true);
    const layer = ui.panel.layer();
    layer.setMaskedCorners_(12);                              // the two below
    layer.setCornerCurve_("continuous");
    ui.left = make("UIImageView").initWithImage_(picture(EAR_L));
    ui.right = make("UIImageView").initWithImage_(picture(EAR_R));
    [ui.left, ui.right, ui.panel].forEach(v => window.addSubview_(v));

    ui.content = make("UIView").initWithFrame_([0, 0, 10, 10]);
    ui.panel.addSubview_(ui.content);
    ui.face = make("UIView").initWithFrame_([0, 0, FACE, FACE]);
    ui.face.setBackgroundColor_(rgb(99, 99, 102));
    ui.face.layer().setCornerRadius_(FACE / 2);
    ui.letters = label(18, 0.3, color("whiteColor"));
    ui.letters.setFrame_([0, 0, FACE, FACE]);
    ui.letters.setTextAlignment_(1);
    ui.person = symbol("person.fill", 22);
    ui.person.setFrame_([0, 0, FACE, FACE]);
    ui.face.addSubview_(ui.letters);
    ui.face.addSubview_(ui.person);
    ui.kind = label(14, 0, rgb(174, 174, 178));
    ui.name = label(20, 0.3, color("whiteColor"));
    [ui.face, ui.kind, ui.name].forEach(v => ui.content.addSubview_(v));
    ui.decline = button("decline", rgb(255, 69, 58), "phone.down.fill", "Từ chối");
    ui.answer = button("answer", rgb(48, 209, 88), "phone.fill", "Trả lời");
    sides();
    gesture("UISwipeGestureRecognizer", "up", ui.panel).setDirection_(4);
    ui.haptic = make("UIImpactFeedbackGenerator").initWithStyle_(2);                  // heavy; only the pretended call uses it
  } catch (e) { ui = null; throw e; }
  const how = typeof callback !== "function" ? "no bounce" : has(cls("UIView"), SPRING) ? "spring" : "older spring";
  log("NotchCall", VERSION, "ready on", device.model, "iOS", device.system, "screen", W, "x", H, "-", how);
}
function sides() {                                            // what is written beside the notch
  ui.room = (beside().w - num("notchWidth", 162)) / 2 - SIDE - 4;
  [ui.near, ui.far] = [0, 1].map(() => { const v = make("UIView").initWithFrame_([0, 0, ui.room, 24]); v.setAlpha_(0); v.setUserInteractionEnabled_(false); ui.panel.addSubview_(v); return v; });
  ui.word = label(15, 0.3, color("whiteColor"));
  ui.sign = make("UIImageView").initWithFrame_([0, 0, 24, 24]);
  ui.sign.setContentMode_(4);
  ui.value = label(15, 0.3, color("whiteColor"));
  ui.value.setTextAlignment_(2);
  const bar = (w, h, back) => { const v = make("UIView").initWithFrame_([0, 0, w, h]); v.setBackgroundColor_(back); v.layer().setCornerRadius_(h / 2); v.setClipsToBounds_(true); return v; };
  ui.track = bar(Math.min(ui.room, 68), 6, cls("UIColor").call("colorWithWhite:alpha:", 1, 0.26));
  ui.level = bar(68, 6, color("whiteColor"));
  ui.track.addSubview_(ui.level);
  ui.cell = bar(25, 12.5, cls("UIColor").call("colorWithWhite:alpha:", 1, 0.34));      // a battery, as in the status bar of iOS
  ui.cell.layer().setCornerRadius_(4);
  ui.charge = bar(25, 12.5, color("whiteColor"));
  ui.charge.layer().setCornerRadius_(0);
  ui.cell.addSubview_(ui.charge);
  ui.pole = bar(1.6, 4.5, cls("UIColor").call("colorWithWhite:alpha:", 1, 0.5));
  [ui.word, ui.sign].forEach(v => ui.near.addSubview_(v));
  [ui.value, ui.track, ui.cell, ui.pole].forEach(v => ui.far.addSubview_(v));
  ui.track.setCenter_([ui.room - ui.track.bounds()[2] / 2, 12]);
  ui.cell.setCenter_([ui.room - 15, 12]);
  ui.pole.setCenter_([ui.room - 0.8, 12]);
}
function arrange() {                                          // what is in the grown notch; everything lies below the real one
  const o = opened(), top = num("notchHeight", 33), middle = top + (o.h - top) / 2 - 2;
  const right = o.w - EDGE - BUTTON, left = right - 12 - BUTTON, text = EDGE + FACE + GAP;
  ui.size = [o.w, o.h];
  ui.content.call("setBounds:", [0, 0, o.w, o.h]);
  ui.face.setFrame_([EDGE, middle - FACE / 2, FACE, FACE]);
  ui.kind.setFrame_([text, middle - 24, left - GAP - text, 18]);
  ui.name.setFrame_([text, middle - 5, left - GAP - text, 27]);
  ui.decline.setFrame_([left, middle - BUTTON / 2, BUTTON, BUTTON]);
  ui.answer.setFrame_([right, middle - BUTTON / 2, BUTTON, BUTTON]);
}

// ---- who calls ----
function initials(name) {
  const words = name.normalize("NFC").trim().split(/\s+/).filter(w => /^\p{L}/u.test(w));
  if (!words.length) return "";
  const first = words[0].charAt(0), last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return (first + last).toUpperCase();
}
function caller(call) {
  const name = ask(call, "displayName"), provider = ask(call, "provider"), from = ask(provider, "localizedName"), phone = ask(provider, "isTelephonyProvider");
  const video = !!ask(call, "isVideo");
  let kind = video ? "Gọi video" : "Cuộc gọi đến";
  if (phone !== null && !phone && typeof from === "string" && from) kind += " · " + from;
  return { name: typeof name === "string" && name.trim() ? name.trim() : "Không rõ số", kind };
}
function pretended() {                                        // the same, from the settings
  const name = String(pref("fakeName") || "").trim() || "Nguyễn Văn A", from = pref("fakeKind");
  return { name, kind: from === "FaceTime" ? "Gọi video · FaceTime" : from === "Zalo" || from === "Messenger" ? "Cuộc gọi đến · " + from : "Cuộc gọi đến" };
}
function write(who) {
  const key = who.name + "\n" + who.kind;
  if (ui.written === key) return;
  ui.written = key;
  const short = initials(who.name);
  ui.name.setText_(who.name);
  ui.kind.setText_(who.kind);
  ui.letters.setText_(short);
  ui.person.setHidden_(!!short);
}

// ---- grow and shrink ----
const opensDamping = () => 1 - 0.55 * clamp(num("bounce", 25), 0, 100) / 100;
function grow(next, who) {
  if (!ui) build();
  showing = next;
  const id = ++turn, wide = !!state;
  if (wide) { state = null; [ui.near, ui.far].forEach(v => fade(v, 0, 0.1, 0)); }               // a call comes before everything else
  arrange();
  write(who);
  [ui.decline, ui.answer].forEach(b => b.setAlpha_(1));
  if (!wide) shape(closed());
  ui.content.setAlpha_(0);
  ui.window.setHidden_(false);
  // One turn of the run loop later: first the small shape has to be there.
  after(0.03, () => guarded("grow", () => {
    if (id !== turn) return;
    spring(OPENS, opensDamping(), () => shape(opened()));
    fade(ui.content, 1, 0.2, 0.1);
  }));
}
function shrink() {
  if (!showing) return;
  showing = null;
  const id = ++turn;
  fade(ui.content, 0, 0.15, 0);
  spring(CLOSES, CLOSES_DAMPING, () => shape(closed()));
  after(0.65, () => { if (id === turn) ui.window.setHidden_(true); });
}
function gone() { showing = null; state = null; turn++; if (ui) { ui.window.setHidden_(true); [ui.near, ui.far].forEach(v => v.setAlpha_(0)); } }

// ---- what the phone is doing ----
// For a moment the notch is as long as the status bar. True if it shows it; otherwise iOS does, as always.
function tell(what, seconds, fill) {
  if (!on || showing || (test && test.rings) || covered()) return false;
  if (!ui) build();
  const fresh = !state, id = ++turn, other = !fresh && state.what !== what;
  state = { what, id };
  if (fresh) {
    shape(closed());
    [ui.near, ui.far].forEach(v => v.setAlpha_(0));
    ui.content.setAlpha_(0);
    ui.window.setHidden_(false);
  }
  fill(fresh || other);
  const mine = () => state && state.what === what;
  if (fresh) after(0.03, () => guarded("state", () => {
    if (!mine()) return;
    spring(0.42, 0.8, () => shape(beside()));
    [ui.near, ui.far].forEach(v => fade(v, 1, 0.18, 0.08));
  }));
  after(seconds, () => guarded("state", () => { if (state && state.id === id) fold(); }));
  return true;
}
function fold() {
  state = null;
  const id = ++turn;
  [ui.near, ui.far].forEach(v => fade(v, 0, 0.14, 0));
  spring(CLOSES, CLOSES_DAMPING, () => shape(closed()));
  after(0.65, () => { if (id === turn && !showing && !state) ui.window.setHidden_(true); });
}
const glyphs = new Map();
function glyph(name) {
  if (!glyphs.has(name)) glyphs.set(name, cls("UIImage").call("systemImageNamed:withConfiguration:", name, cls("UIImageSymbolConfiguration").call("configurationWithPointSize:weight:scale:", 16, 6, 2)));
  return glyphs.get(name);
}
function fillIn(o) {                                          // { word | sign, tint, value, level, charge }
  ui.word.setText_(o.word || "");
  ui.word.setFrame_([0, 2, ui.room, 20]);
  ui.sign.setHidden_(!o.sign);
  if (o.sign) { ui.sign.setImage_(glyph(o.sign)); ui.sign.setTintColor_(o.tint || color("whiteColor")); }
  ui.value.setText_(o.value || "");
  ui.value.setTextColor_(o.tint || color("whiteColor"));
  const cell = o.charge !== undefined;
  ui.value.setFrame_([0, 2, ui.room - (cell ? 33 : 0), 20]);
  ui.track.setHidden_(o.level === undefined);
  [ui.cell, ui.pole].forEach(v => v.setHidden_(!cell));
  if (cell) { ui.charge.setBackgroundColor_(o.tint); ui.charge.setFrame_([0, 0, 25 * clamp(o.charge, 4, 100) / 100, 12.5]); }
}
const GREEN = () => rgb(48, 209, 88), RED = () => rgb(255, 69, 58);
function charging(percent, full) {
  return tell("power", 2.8, () => fillIn({ word: full ? "Đã đầy pin" : "Đang sạc", tint: GREEN(), value: percent + "%", charge: percent }));
}
function ringer(silent) {
  return tell("ringer", 2, () => {
    fillIn({ sign: silent ? "bell.slash.fill" : "bell.fill", tint: silent ? RED() : null, value: silent ? "Im lặng" : "Chuông" });
    const a = silent ? -0.32 : 0.32;                          // the bell swings once
    ui.sign.setTransform_([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]);
    after(0.14, () => guarded("state", () => spring(0.4, 0.3, () => ui.sign.setTransform_([1, 0, 0, 1, 0, 0]))));
  });
}
function loud(what, volume) {
  const v = clamp(Number(volume) || 0, 0, 1), long = ui ? ui.track.bounds()[2] : 68;
  const sign = what === "bell" ? "bell.fill" : v === 0 ? "speaker.slash.fill" : v < 0.34 ? "speaker.wave.1.fill" : v < 0.67 ? "speaker.wave.2.fill" : "speaker.wave.3.fill";
  return tell(what, 1.7, fresh => {
    fillIn({ sign, level: v });
    const w = long * v, set = () => { ui.level.call("setBounds:", [0, 0, w, 6]); ui.level.setCenter_([w / 2, 3]); };      // by its bounds, so that it grows from the left
    if (fresh) set(); else spring(0.25, 1, set);
  });
}
let plugged = null;                                           // null: not asked yet
function battery() {
  const d = cls("UIDevice").currentDevice();
  if (plugged === null) d.setBatteryMonitoringEnabled_(true);
  const how = Number(d.batteryState()), now = how === 2 || how === 3;                   // 1 on battery, 2 charging, 3 full
  if (!how) return;
  if (plugged === false && now && pref("power")) charging(clamp(Math.round(Number(d.batteryLevel()) * 100), 0, 100), how === 3);
  plugged = now;
}

// ---- the phone ----
let calls = null, ways = [];                                  // what is asked twice a second is looked up once
function center() {
  if (!calls) {
    const c = cls("TUCallCenter");
    calls = has(c, "sharedInstance") ? c.sharedInstance() : null;
    ways = ["incomingCall", "incomingVideoCall"].filter(sel => has(calls, sel));
  }
  return calls;
}
function ringing() {
  const c = center();
  for (const sel of ways) { const call = c.call(sel); if (call) return call; }
  return null;
}
function covered() {                                          // locked, or on its side: iOS shows a call on the whole screen
  const lock = cls("SBLockScreenManager").sharedInstance();
  if (ask(lock, "isUILocked")) return true;
  const cover = cls("SBCoverSheetPresentationManager");
  if (has(cover, "sharedInstance") && ask(cover.sharedInstance(), "isVisible")) return true;
  return cls("UIApplication").sharedApplication().activeInterfaceOrientation() !== 1;
}
function look() {
  if (!on) return;
  battery();
  const call = ringing();
  if (test || (showing && showing.preview)) {                 // a real call comes before the pretended one
    if (!call) return;
    test = null;
    gone();
  }
  if (!call) { ignored = false; if (showing) shrink(); return; }
  if (ignored) return;
  // With two calls iOS asks what to do with the other one.
  if (covered() || Number(ask(center(), "currentCallCount") || 0) > 1) { if (showing) gone(); return; }
  if (!showing) { grow({ call, preview: false, since: Date.now() }, caller(call)); if (!looked) { looked = true; after(1, report); } return; }
  if (Date.now() - showing.since > LONGEST * 1000) { ignored = true; return shrink(); }
  showing.call = call;
  write(caller(call));                                        // the name can come later than the call
}
// For the log: which windows lie at the top during a call. Nothing about who calls.
function report() {
  if (!showing || showing.preview) return;
  const list = views("UIWindow").filter(w => !w.isHidden()).map(w => String(w.call("class")) + " " + w.windowLevel());
  log("NotchCall: windows during a call:", list.join(" | "));
}
function press(name) {
  const now = showing;
  if (!now) { if (state && name === "up") fold(); return; }
  if (now.preview) return pretend(now, name);
  ignored = true;
  shrink();                                                   // whatever comes now, iOS's banner is free again
  if (name === "up") return;
  const call = ringing(), c = center(), sel = name === "answer" ? "answerCall:" : "disconnectCall:";
  if (!call) return;
  if (!has(c, sel)) { log("NotchCall: no", sel); return; }
  c.call(sel, call);
  log("NotchCall:", name);
}

// ---- the pretended call: nobody is called and nothing is answered, it only looks and feels like one ----
function startTest() {
  const t = test = { rings: false }, wait = clamp(num("fakeDelay", 3), 0, 15);
  log("NotchCall: pretended call in", wait, "s");
  after(wait, () => guarded("pretended call", () => ringTest(t, 0)));
}
function ringTest(t, tries) {
  if (test !== t || !on) return;
  if (covered()) {                                            // as with a real call: not now. It waits up to 15 seconds more
    if (tries < 30) return after(0.5, () => guarded("pretended call", () => ringTest(t, tries + 1)));
    test = null;
    return log("NotchCall: pretended call given up, the phone is locked or on its side");
  }
  t.rings = true;
  grow({ call: null, preview: true, since: Date.now() }, pretended());
  buzz(t);
  after(clamp(num("fakeTime", 15), 5, 40), () => guarded("pretended call", () => { if (test === t) endTest(); }));
}
function buzz(t) {                                            // two short rolls, a pause, and again
  if (test !== t || !pref("fakeBuzz")) return;
  const knock = () => { if (test === t && ui) ui.haptic.impactOccurred(); };
  [0.05, 0.13, 0.21, 0.29, 0.6, 0.68, 0.76, 0.84].forEach(s => after(s, knock));
  after(2.2, () => buzz(t));
}
function endTest() {
  test = null;
  if (showing && showing.preview) shrink();
}
function pretend(now, name) {                                 // a button of the pretended call: it says so and folds away
  if (now.pressed) return;
  now.pressed = true;
  test = null;
  log("NotchCall: pretended call:", name);
  if (name === "up") return shrink();
  ui.written = "";
  ui.kind.setText_(name === "answer" ? "Đã bấm nghe" : "Đã bấm từ chối");
  (name === "answer" ? ui.decline : ui.answer).setAlpha_(0.25);
  after(0.9, () => { if (showing === now) shrink(); });
}

// ---- what iOS and jinsb tell ----
function guarded(what, fn) {                                  // an error is written down once, and nothing of ours stays on the screen
  try { fn(); } catch (e) {
    const text = what + ": " + e;
    if (failed !== text) { failed = text; log("NotchCall:", text); }
    test = null;
    try { gone(); } catch (e2) { }
  }
}
hook(TARGET, ACTION, (self, orig, recognizer) => {
  let name = "";
  try { name = recognizer ? String(recognizer.name()) : ""; } catch (e) { }
  if (!name.startsWith(NAME)) return orig();
  guarded("touch", () => { if (recognizer.call("state") === 3) press(name.slice(NAME.length)); });
});
// The panels of iOS for the same: only where the notch does not show it.
const WHY = "_isHUDDisplayableWithReason:";
hook("SBVolumeControl", "_presentVolumeHUDWithVolume:", (self, orig, volume) => {
  let ours = false;
  guarded("volume", () => { ours = !!pref("volume") && (!has(self, WHY) || !!self.call(WHY, null)) && loud("speaker", volume); });
  if (!ours) orig();
});
hook("SBRingerControl", "ringerHUDViewControllerWantsToBePresented:", (self, orig, hud) => {
  let ours = false;
  guarded("ringer", () => {
    if (ask(hud, "lastEventIsAVolumeChange")) ours = !!pref("volume") && loud("bell", ask(hud, "volume"));
    else { const silent = ask(hud, "isRingerSilent"); ours = !!pref("silent") && ringer(silent === null ? !!Number(self.call("valueForKey:", "_ringerMuted")) : !!silent); }
  });
  if (!ours) orig();
});
let wanted = pref("preview");
onPrefs(() => guarded("settings", () => {
  const now = pref("preview"), flipped = now !== wanted;
  wanted = now;
  if (flipped && on) return test ? endTest() : startTest();   // each flip of the switch, whichever way: it starts, or it stops
  if (ui && state) return fold();
  if (!showing || !ui) return;                                // what is moved while the notch is open shows at once
  arrange();
  if (showing.preview && !showing.pressed) write(pretended());
  spring(0.3, 1, () => shape(opened()));
}));
onSwitch(value => { on = !!value; if (!on) { test = null; guarded("switch", gone); } });
after(1.5, () => guarded("start", () => {
  build();
  if (!has(center(), "incomingCall")) log("NotchCall: this iOS has no incomingCall, calls are not seen");
  every(0.5, () => guarded("look", look));
}));
