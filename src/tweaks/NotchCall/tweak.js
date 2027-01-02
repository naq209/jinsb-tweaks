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
const VERSION = "0.6";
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

let on = true, ui = null, W = 0, H = 844;
let showing = null;                                           // { call, preview, since }
let test = null;                                              // the pretended call, from the switch to its end: { rings }
let state = null;                                             // { what, id }: what the phone is doing, shown for a moment
let shelf = null;                                             // the picture that is kept: { image, seen, ratio, open, start }
let video = null;                                             // the floating video of iOS, see mind(): { vc, win, docked, open, w, ratio, … }
let drag = null;                                              // a picture is being dragged: { id, since, up, over, loading }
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
// With a picture the notch is a little wider, for what one taps on either side. Opened, it hangs down with the picture in it.
const EAR = 36, FOOT = 30;
const top = () => num("notchHeight", 33);
const kept = () => ({ w: num("notchWidth", 162) + 2 * EAR, h: top() + 3, r: 18, ear: 6 });
const zone = () => ({ w: beside().w, h: top() + 96, r: 34, ear: 12 });
const it = () => video && video.docked ? video : shelf;
function limits() {                                           // how wide the picture can be
  const { ratio } = it(), most = Math.min(W - 36, H * 0.6 * ratio);
  return [Math.min(most, Math.max(96, 84 * ratio)), most];
}
function hung() {
  const { w, ratio } = it(), h = w / ratio;
  return { w: Math.max(kept().w, w + 20), h: top() + 7 + h + FOOT, r: 30, ear: 12 };
}
const zoning = () => !!(drag && drag.up) || !!(video && video.near);
const resting = () => zoning() ? zone() : it() ? it().open ? hung() : kept() : closed();
function layShelf(s) {                                        // in the panel as it is now
  const y = kept().h / 2 - 1, out = kept().w / 2 - EAR / 2 - 3;    // always at the same place: what opens it also folds it
  ui.copy.setCenter_([s.w / 2 - out, y]);
  ui.hang.setCenter_([s.w / 2 + out, y]);
  ui.reachL.setCenter_([(W - kept().w) / 2 + EAR / 2 - 8, 25]);
  ui.reachR.setCenter_([(W + kept().w) / 2 - EAR / 2 + 8, 25]);
  ui.zone.setFrame_([10, top() + 5, Math.max(20, s.w - 20), Math.max(10, s.h - top() - 15)]);
  const o = it();
  if (!o) return;
  const h = o.w / o.ratio;
  for (const v of [ui.photo, ui.film]) {
    v.call("setBounds:", [0, 0, o.w, h]);
    v.setCenter_([s.w / 2, top() + 7 + h / 2]);
  }
  if (o === video) layVideo();
  ui.whole.setCenter_([s.w - 24, 17]);
  ui.foot.setFrame_([0, s.h - FOOT - 4, s.w, FOOT + 4]);
  ui.grip.setCenter_([s.w / 2, 20]);
  ui.bin.setCenter_([24, 17]);
}
function shape(s) {
  layShelf(s);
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
  const size = scene.screen().bounds();
  H = Math.max(size[2], size[3]);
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
    ui.content.setAlpha_(0);
    furnish();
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
  ui.mini = framed([ui.room - 28, -2, 28, 28], 6);              // a small picture
  ui.mini.setHidden_(true);
  ui.far.addSubview_(ui.mini);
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
  if (!wide && ui.window.isHidden()) shape(closed());
  dress();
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
  ++turn;
  fade(ui.content, 0, 0.15, 0);
  settle();
}
function settle(response, damping) {                          // back to what rests there, if anything does
  const id = turn;
  dress();
  spring(response || CLOSES, damping || CLOSES_DAMPING, () => shape(resting()));
  if (!it() && !zoning()) after(0.65, () => guarded("rest", () => { if (id === turn && !showing && !state && !it() && !zoning()) ui.window.setHidden_(true); }));
}
function gone() { showing = null; state = null; turn++; if (drag) drag.up = false; if (video) loosen(); if (ui) { ui.window.setHidden_(true); [ui.near, ui.far].forEach(v => v.setAlpha_(0)); } }

// ---- what the phone is doing ----
// For a moment the notch is as long as the status bar. True if it shows it; otherwise iOS does, as always.
function tell(what, seconds, fill, tapped) {                  // tapped: what a tap on it does
  if (!on || showing || (test && test.rings) || zoning() || (it() && it().open) || covered()) return false;
  if (!ui) build();
  const fresh = !state, id = ++turn, other = !fresh && state.what !== what;
  state = { what, id, tapped: tapped || null };
  ui.cover.setHidden_(!tapped);
  if (fresh) {
    if (ui.window.isHidden()) shape(closed());
    dress();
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
  ++turn;
  ui.cover.setHidden_(true);
  [ui.near, ui.far].forEach(v => fade(v, 0, 0.14, 0));
  settle();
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
  ui.mini.setHidden_(!o.picture);
  if (o.picture) ui.mini.setImage_(o.picture);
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
  const percent = clamp(Math.round(Number(d.batteryLevel()) * 100), 0, 100);
  if (plugged === false && now && pref("power")) charging(percent, how === 3);
  enough(now, percent);
  plugged = now;
}
// The iPhone 13 has no limit of its own for charging: once it has reached the one that is set here, the notch says so. One that
// was above it already when it was plugged in is left in peace.
let level = null, late = 0;                                   // as it was when it was last looked at; locked: to be said after
function enough(now, percent) {
  const limit = clamp(num("limit", 80), 50, 100), before = level;
  level = now ? percent : null;
  if (!now) { late = 0; return; }
  if (!pref("full")) return;
  if (before !== null && before < limit && percent >= limit) {
    log("NotchCall: charged to", percent + "%");
    late = limit;
    if (pref("fullSound")) guarded("sound", alarm);
  }
  if (late && tell("full", 9, () => fillIn({ word: "Rút sạc", tint: GREEN(), value: percent + "%", charge: percent }), () => fold())) { late = 0; [0.1, 0.3, 0.5].forEach(t => after(t, () => guarded("sound", () => ui.haptic.impactOccurred()))); }
}
function alarm() {                                            // a sound of iOS, and the vibration by itself for a silent phone
  const play = id => {
    try { if (cls("SBUISound")) return void cls("SBSoundController").sharedInstance().call("playSoundWithDefaultEnvironment:", make("SBUISound").call("initWithSystemSoundID:behavior:vibrationPattern:", id, 0, null)); } catch (e) { log("NotchCall: sound:", String(e)); }
    const d = cls("UIDevice").currentDevice();
    if (has(d, "_playSystemSound:")) d.call("_playSystemSound:", id);
  };
  play(1007);
  [0.05, 0.9].forEach(t => after(t, () => guarded("sound", () => play(4095))));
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
  guarded("shelf", tend);
  guarded("video", mind);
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
  if (!now) {
    if (name === "tap") { if (state && state.tapped) state.tapped(); return; }
    if (state) { if (name === "up") fold(); return; }
    return reach(name);
  }
  if (!["up", "answer", "decline"].includes(name)) return;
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

// ---- a picture that is kept in the notch ----
// Dragged up to it, or taken with a tap just after a screenshot or after one has copied a picture. A tap on the left copies it, a
// tap on the right lets the notch hang down with the picture in it, and its lower edge, or two fingers, make that larger or smaller.
function framed(frame, radius) {
  const v = make("UIImageView").initWithFrame_(frame);
  v.setContentMode_(2);                                       // fills its frame
  v.setClipsToBounds_(true);
  v.layer().setCornerRadius_(radius);
  return v;
}
function touchable(v) {                                       // reacts to touches where nothing is drawn, too
  v.setUserInteractionEnabled_(true);
  if (has(v.layer(), "setHitTestsAsOpaque:")) v.layer().setHitTestsAsOpaque_(true);
  return v;
}
function furnish() {
  const plain = (x, y, w, h) => make("UIView").initWithFrame_([x, y, w, h]);
  const side = (name, title) => { const v = touchable(plain(0, 0, EAR + 10, 44)); v.setAlpha_(0); v.setIsAccessibilityElement_(true); v.setAccessibilityLabel_(title); v.setAccessibilityTraits_(1); ui.panel.addSubview_(v); gesture("UITapGestureRecognizer", name, v); return v; };
  ui.photo = framed([0, 0, 100, 100], 14);
  ui.photo.setAlpha_(0);
  ui.panel.addSubview_(ui.photo);
  const wider = name => { const v = touchable(plain(0, 0, EAR + 24, 50)); v.setHidden_(true); ui.window.insertSubview_atIndex_(v, 0); gesture("UITapGestureRecognizer", name, v); return v; };
  ui.reachL = wider("copy");                                  // larger places for a finger: the notch cuts off what lies outside of it
  ui.reachR = wider("hang");
  ui.copy = side("copy", "Sao chép ảnh");
  ui.hang = side("hang", "Mở hoặc thu ảnh");
  ui.copySign = make("UIImageView").initWithFrame_([0, 0, EAR + 10, 44]);
  ui.copySign.setContentMode_(4);
  ui.copySign.setTintColor_(color("whiteColor"));
  ui.copySign.setImage_(glyph("doc.on.doc"));
  ui.copy.addSubview_(ui.copySign);
  ui.small = framed([(EAR + 10 - 26) / 2, 9, 26, 26], 7);
  ui.hang.addSubview_(ui.small);
  ui.less = make("UIImageView").initWithFrame_([0, 0, EAR + 10, 44]);
  ui.less.setContentMode_(4);
  ui.less.setTintColor_(color("whiteColor"));
  ui.less.setImage_(glyph("chevron.up"));
  ui.less.setAlpha_(0);
  ui.hang.addSubview_(ui.less);
  ui.film = touchable(plain(0, 0, 100, 100));                 // where the video lies: its window is above this one, but takes no touches there
  ui.film.setHidden_(true);
  ui.panel.addSubview_(ui.film);
  gesture("UITapGestureRecognizer", "film", ui.film);
  gesture("UILongPressGestureRecognizer", "lift", ui.film).setMinimumPressDuration_(0.28);
  ui.play = make("UIImageView").initWithFrame_([0, 0, EAR + 10, 44]);
  ui.play.setContentMode_(4);
  ui.play.setTintColor_(color("whiteColor"));
  ui.play.setImage_(glyph("play.fill"));
  ui.play.setAlpha_(0);
  ui.hang.addSubview_(ui.play);
  // below the picture: what it is pulled by, and the bin
  ui.foot = touchable(plain(0, 0, 100, FOOT + 4));
  ui.foot.setAlpha_(0);
  ui.panel.addSubview_(ui.foot);
  ui.grip = plain(0, 0, 44, 5);
  ui.grip.setBackgroundColor_(cls("UIColor").call("colorWithWhite:alpha:", 1, 0.45));
  ui.grip.layer().setCornerRadius_(2.5);
  ui.grip.setUserInteractionEnabled_(false);
  ui.foot.addSubview_(ui.grip);
  gesture("UIPanGestureRecognizer", "pull", ui.foot);
  ui.bin = touchable(make("UIImageView").initWithFrame_([0, 0, 44, FOOT + 4]));
  ui.bin.setContentMode_(4);
  ui.bin.setTintColor_(rgb(174, 174, 178));
  ui.bin.setImage_(glyph("trash"));
  ui.bin.setIsAccessibilityElement_(true);
  ui.bin.setAccessibilityLabel_("Bỏ ảnh");
  ui.foot.addSubview_(ui.bin);
  ui.whole = touchable(make("UIImageView").initWithFrame_([0, 0, 44, FOOT + 4]));
  ui.whole.setContentMode_(4);
  ui.whole.setTintColor_(rgb(174, 174, 178));
  ui.whole.setImage_(glyph("arrow.up.left.and.arrow.down.right"));
  ui.whole.setIsAccessibilityElement_(true);
  ui.whole.setAccessibilityLabel_("Về ứng dụng");
  ui.whole.setHidden_(true);
  ui.foot.addSubview_(ui.whole);
  gesture("UITapGestureRecognizer", "whole", ui.whole);
  gesture("UITapGestureRecognizer", "bin", ui.bin);
  gesture("UIPinchGestureRecognizer", "pinch", ui.panel);
  // where a picture is dropped
  ui.zone = plain(0, 0, 100, 60);
  ui.zone.setBackgroundColor_(cls("UIColor").call("colorWithWhite:alpha:", 1, 0.1));
  ui.zone.layer().setCornerRadius_(24);
  ui.zone.layer().setCornerCurve_("continuous");
  ui.zone.layer().setBorderWidth_(1.5);
  ui.zone.layer().setBorderColor_(cls("UIColor").call("colorWithWhite:alpha:", 1, 0.3).CGColor());
  ui.zone.setAlpha_(0);
  ui.zone.setUserInteractionEnabled_(false);
  ui.panel.addSubview_(ui.zone);
  ui.say = label(16, 0.3, color("whiteColor"));
  ui.say.setTextAlignment_(1);
  ui.say.setAutoresizingMask_(18);
  ui.say.setFrame_([8, 0, 84, 60]);
  ui.zone.addSubview_(ui.say);
  // over all while something can be tapped as a whole
  ui.cover = touchable(plain(0, 0, 10, 10));
  ui.cover.setAutoresizingMask_(18);
  const size = ui.panel.bounds();
  ui.cover.setFrame_([0, 0, size[2], size[3]]);
  ui.cover.setHidden_(true);
  ui.panel.addSubview_(ui.cover);
  gesture("UITapGestureRecognizer", "tap", ui.cover);
  guarded("drop", receive);
}
function dress() {                                            // which of its parts are seen now
  const rests = !showing && !state, zoned = rests && zoning(), o = it(), there = rests && !zoned && !!o, open = there && o.open, film = !!o && o === video;
  const see = (v, yes, delay) => fade(v, yes ? 1 : 0, yes ? 0.2 : 0.12, yes ? delay || 0.06 : 0);
  see(ui.zone, zoned, 0.1);
  see(ui.copy, there); see(ui.hang, there);
  [ui.reachL, ui.reachR].forEach(v => v.setHidden_(!there));
  see(ui.photo, open && !film, 0.08); see(ui.foot, open, 0.14);
  see(ui.small, !open && !film); see(ui.less, open); see(ui.play, !open && film); see(ui.copySign, !film);
  ui.film.setHidden_(!(open && film));
  ui.whole.setHidden_(!film);
  ui.bin.setImage_(glyph(film ? "xmark" : "trash"));
  if (film) see(video.win, there);
  const layer = ui.window.layer();
  if (has(layer, "setDisableUpdateMask:")) layer.setDisableUpdateMask_((there && !open) || (state && state.what === "picture") ? 0x12 : 0);      // not on a screenshot: there is no notch on one
}
function keep(image, from) {
  const [w, h] = image.size(), dots = Math.max(w, h) * (Number(ask(image, "scale")) || 1);
  if (!(w > 0 && h > 0)) throw new Error("an empty picture");
  // A photo of the camera is kept as it is, but shown smaller: SpringBoard has little room
  const k = 1600 / dots, less = dots > 2600 && has(image, "imageByPreparingThumbnailOfSize:") ? image.imageByPreparingThumbnailOfSize_([w * k, h * k]) : null;
  const was = shelf;
  shelf = { image, seen: less || image, ratio: clamp(w / h, 0.2, 6), open: !!(was && was.open), part: was ? was.part : 0.5, start: null };
  const [low, high] = limits();
  shelf.w = low + (high - low) * shelf.part;
  [ui.photo, ui.small].forEach(v => v.setImage_(shelf.seen));
  log("NotchCall: a picture is kept (" + from + "),", Math.round(w) + " x " + Math.round(h));
  ui.haptic.impactOccurred();
  rise();
}
function rise() {                                             // it comes out of the notch
  state = null;
  ++turn;
  ui.cover.setHidden_(true);
  [ui.near, ui.far].forEach(v => fade(v, 0, 0.1, 0));
  if (ui.window.isHidden()) { shape(closed()); ui.window.setHidden_(false); after(0.03, () => guarded("shelf", () => { if (!showing && !state) settle(0.45, 0.62); })); } else settle(0.45, 0.62);
}
function tend() {                                             // twice a second: nothing of it on the Lock Screen, or on a screen that lies on its side
  if (drag && !drag.loading && Date.now() - drag.since > 1500) {       // in case its end was not told
    const m = cls("UIDraggingSystemMonitor"), all = has(m, "sharedInstance") ? ask(m.sharedInstance(), "sessions") : null;
    if (all && has(all, "count") && Number(all.count()) === 0) dragEnds(drag);
  }
  if (code) offerCode();
  if (!it() || showing || state || !ui || zoning()) return;
  const out = covered(), hidden = ui.window.isHidden();
  if (out && video && video.docked) { loosen(); ++turn; return ui.window.setHidden_(true); }
  if (out && !hidden) { ++turn; ui.window.setHidden_(true); } else if (!out && hidden) rise();
}
const board = () => cls("UIPasteboard").generalPasteboard();
function reach(name) {                                        // a tap on one of its parts
  if (video && video.docked) return film(name);
  if (!shelf || (drag && drag.up)) return;
  if (name === "copy") copyOut();
  else if (name === "hang" || (name === "up" && shelf.open)) {
    shelf.open = name === "hang" && !shelf.open;
    ++turn;
    settle(shelf.open ? OPENS : 0, shelf.open ? opensDamping() : 0);
  } else if (name === "bin" || name === "up") {
    shelf = null;
    ++turn;
    settle();
  }
}
// iOS writes the whole picture anew for the pasteboard, which takes a while and much room with a photo. So that is done beside
// SpringBoard's main thread, one at a time, and not at all if the picture still is what was copied last.
let copying = null;
function copyOut() {
  const mine = shelf, pb = board();
  if (copying) return;
  if (mine.count !== undefined && Number(pb.changeCount()) === mine.count) return ticked();
  if (!queue) queue = make("NSOperationQueue").init();
  const op = copying = make("NSInvocationOperation").call("initWithTarget:selector:object:", pb, "setImage:", mine.image), since = Date.now();
  fade(ui.copySign, 0.35, 0.15, 0);
  queue.addOperation_(op);
  const wait = () => after(0.1, () => guarded("copy", () => {
    if (copying !== op) return;
    const done = op.isFinished();
    if (!done && Date.now() - since < 30000) return wait();
    copying = null;
    fade(ui.copySign, 1, 0.15, 0);
    if (!done) return log("NotchCall: the picture could not be copied in time");
    mine.count = copied = Number(board().changeCount());
    if (shelf === mine) ticked();
  }));
  wait();
}
function ticked() {
  ui.haptic.impactOccurred();
  ui.copySign.setImage_(glyph("checkmark"));
  ui.copySign.setTintColor_(GREEN());
  after(1.3, () => guarded("shelf", () => { ui.copySign.setImage_(glyph("doc.on.doc")); ui.copySign.setTintColor_(color("whiteColor")); }));
}
function stretch(how, recognizer, at) {                       // 1 begins, 2 goes on, 3 ends
  const o = it();
  if (!o || !o.open || showing || zoning() || o.grab) return;
  const [low, high] = limits();
  if (at === 1) o.start = o.w;
  if (o.start === null) return;
  let w = how === "pinch" ? o.start * Number(recognizer.call("scale")) : (o.start / o.ratio + recognizer.call("translationInView:", ui.window)[1]) * o.ratio;
  const folds = how === "pull" && w < low * 0.72;
  if (at <= 2) {
    w = w < low ? low - (low - w) * 0.35 : w > high ? high + Math.min(14, (w - high) * 0.15) : w;       // it gives way a little at its ends
    o.w = w;
    return shape(hung());
  }
  o.start = null;
  o.w = clamp(w, low, high);
  if (high > low && !folds) o.part = (o.w - low) / (high - low);
  if (folds) { o.open = false; o.w = low + (high - low) * o.part; if (o === video) play(false); }
  ++turn;
  settle(0.38, 0.82);
}

// ---- dragging ----
// iOS tells SpringBoard of each drag that an app starts. Icons of the Home Screen are dragged by SpringBoard itself: not for us.
const own = () => Number(cls("NSProcessInfo").processInfo().processIdentifier());
function dragBegins(session) {
  if (!on || !pref("shelf") || !ui || !ui.drop) return;
  const info = ask(session, "info"), from = info ? Number(ask(info, "processIdentifier")) : 0;
  if (from === own()) return;
  const mine = drag = { since: Date.now(), up: false, over: false, loading: false };
  after(0.12, () => guarded("drop", () => {
    if (drag !== mine || showing || covered()) return;
    mine.up = true;
    state = null;
    ++turn;
    ui.cover.setHidden_(true);
    [ui.near, ui.far].forEach(v => v.setAlpha_(0));
    hint(shelf ? "Thả vào đây để thay ảnh" : "Thả ảnh vào đây", false);
    if (ui.window.isHidden()) { shape(closed()); ui.window.setHidden_(false); }
    after(0.03, () => guarded("drop", () => { if (drag === mine && !showing) settle(OPENS, opensDamping()); }));
  }));
}
function dragEnds(was) {
  if (!was || was !== drag || was.loading) return;
  drag = null;
  if (was.up && !showing && !state) { ++turn; settle(); }
}
function hint(text, over) {
  ui.say.setText_(text);
  spring(0.3, 0.7, () => { ui.zone.setBackgroundColor_(cls("UIColor").call("colorWithWhite:alpha:", 1, over ? 0.26 : 0.1)); ui.zone.setTransform_(over ? [1.02, 0, 0, 1.02, 0, 0] : [1, 0, 0, 1, 0, 0]); });
}
// A block that is told one object. jinsb's callback() is told nothing, but it is made by the same tool.
function told(fn) {
  const tools = typeof callback === "function" && typeof __jinsb === "object" && __jinsb ? __jinsb.tools : null;
  if (!tools || !tools.block || !tools.wrap) return null;
  const Pointer = callback(() => { }).constructor;
  return new Pointer(tools.block(v => { guarded("drop", () => fn(tools.wrap(v))); return undefined; }, "@").p);
}
function receive() {                                          // iOS asks an object of ours about what is dragged over the notch
  if (typeof newClass !== "function" || !cls("UIDropInteraction") || !told(() => { })) return log("NotchCall: pictures cannot be dropped here, jinsb 2.4.0 or later is needed");
  const copy = make("UIDropProposal").initWithDropOperation_(2), picture = cls("UIImage"), two = t => t + "32@0:8@16@24";
  const can = session => !!(drag && drag.up && !drag.loading && session && session.canLoadObjectsOfClass_(picture));
  const Drop = newClass("NotchCallDrop", "NSObject", {
    "dropInteraction:canHandleSession:": [two("B"), (self, orig, i, session) => { let yes = false; guarded("drop", () => { yes = can(session); }); return yes; }],
    "dropInteraction:sessionDidEnter:": [two("v"), () => { guarded("drop", () => { if (drag && drag.up) { drag.over = true; hint("Thả tay để giữ ảnh", true); ui.haptic.impactOccurred(); } }); }],
    "dropInteraction:sessionDidUpdate:": [two("@"), () => copy],
    "dropInteraction:sessionDidExit:": [two("v"), () => { guarded("drop", () => { if (drag && drag.up && !drag.loading) { drag.over = false; hint(shelf ? "Thả vào đây để thay ảnh" : "Thả ảnh vào đây", false); } }); }],
    "dropInteraction:performDrop:": [two("v"), (self, orig, i, session) => { guarded("drop", () => dropped(session)); }],
  });
  ui.taker = Drop.alloc().init();
  ui.drop = make("UIDropInteraction").initWithDelegate_(ui.taker);
  ui.panel.addInteraction_(ui.drop);
}
function dropped(session) {
  const mine = drag;
  if (!mine) return;
  mine.loading = true;
  hint("Đang lấy ảnh…", true);
  const end = (image, why) => {
    if (drag !== mine) return;
    drag = null;
    if (image) return keep(image, "dropped");
    log("NotchCall: no picture came:", why);
    if (!showing && !state) { ++turn; settle(); }
  };
  session.call("loadObjectsOfClass:completion:", cls("UIImage"), told(list => end(Array.isArray(list) ? list[0] : null, "nothing in it")));
  after(25, () => guarded("drop", () => end(null, "it took too long")));
}
hook("SBDraggingSystemManager", "dragSessionDidBegin:", (self, orig, session) => { orig(); guarded("drop", () => { if (session) dragBegins(session); }); });
hook("SBDraggingSystemManager", "dragSessionDidEnd:", (self, orig) => { orig(); const was = drag; if (was) after(0.1, () => guarded("drop", () => dragEnds(was))); });

// ---- a video in the notch ----
// The floating video of iOS (picture in picture) lies in a window of SpringBoard. That window stays as it is: here it is only moved
// and made larger as a whole, until the video in it lies in the notch, and put back to let it go. So iOS and the app go on with it
// as always, and if anything fails, it is where iOS has it. Meanwhile its window takes no touches; the notch below it does.
const PLAIN = [1, 0, 0, 1, 0, 0], HOLDER = "SBPIPContainerViewController", FILM = "PGPictureInPictureViewController";
let holder = null, hinted = true, along = null, wide = 1;      // wide: how large it was made last, 0 to 1
function inner(v) { const c = ask(v, "contentViewController"), view = c && ask(c, "viewIfLoaded"); return view && view.window() ? view : null; }
function spotOf(v) {                                          // the video in its window, as iOS has laid it
  const view = inner(v.vc);
  return view ? v.win.call("convertRect:fromView:", view.bounds(), view) : null;
}
const proper = f => !!f && f.length === 4 && f.every(Number.isFinite) && f[2] > 20 && f[3] > 20;
function mind() {                                             // twice a second
  if (!pref("video")) { if (video) { loosen(); video = null; if (ui && !showing && !state) { ++turn; settle(); } } return; }
  if (!hinted) { hinted = true; const r = views("SBPIPContainerViewControllerRootView").find(v => v.window()); if (r) holder = ask(r, "nextResponder"); }
  const view = holder && inner(holder), win = view && view.window();
  if (!win) { if (video) ended(); return; }
  if (win.isHidden()) { if (video && video.docked) { loosen(); if (!showing && !state) { ++turn; settle(); } } return; }      // iOS has put it away for now
  if (!ui) build();
  if (!video || key(video.win) !== key(win) || key(video.vc) !== key(holder)) {
    if (video) ended();
    video = { vc: holder, win, level: Number(win.windowLevel()), docked: false, open: false, near: false, grab: null, playing: true, w: 200, ratio: 16 / 9, part: wide, start: null, seen: null, want: !!pref("videoAuto"), since: Date.now() };
    follow(win);
    log("NotchCall: a floating video");
  }
  const f = spotOf(video);
  if (!proper(f)) return;
  const still = video.seen && f.every((x, i) => Math.abs(x - video.seen[i]) < 0.6);
  video.seen = f;
  if (video.docked) {
    if (!still && !video.grab && video.start === null) { sized(f); if (!showing && !state && !zoning()) spring(0.3, 1, () => shape(resting())); }
  } else if (video.want && still && !video.grab && !showing && !state && !zoning() && Date.now() - video.since > 700 && !covered()) dock(true);
}
const key = o => String(o.hash());
function sized(f) {
  const r = clamp(f[2] / f[3], 0.3, 3.2);
  video.ratio = r;
  const was = video.docked;
  video.docked = true;
  const [low, high] = limits();
  video.docked = was;
  video.w = low + (high - low) * video.part;
}
function place(x, y, w) {                                     // the middle and the width it is to have on the screen
  const f = video.seen, [, , bw, bh] = video.win.bounds(), k = w / f[2];
  video.win.setTransform_([k, 0, 0, k, x - bw / 2 - k * (f[0] + f[2] / 2 - bw / 2), y - bh / 2 - k * (f[1] + f[3] / 2 - bh / 2)]);
}
function layVideo() {
  if (!video || !video.docked || (video.grab && video.grab.out) || !video.seen) return;
  if (video.open) return place(W / 2, top() + 7 + video.w / video.ratio / 2, video.w);
  place((W - kept().w) / 2 + EAR / 2 + 3, kept().h / 2 - 1, Math.min(EAR - 2, 24 * video.ratio));
}
function dock(alone) {                                        // into the notch; alone: nobody has brought it there
  const f = spotOf(video);
  if (!proper(f)) return;
  video.seen = f; sized(f);
  state = null;
  if (ui.window.isHidden()) { shape(closed()); ui.window.setHidden_(false); }
  Object.assign(video, { near: false, grab: null, docked: true, open: !alone || !video.been || video.open, want: true, been: true });
  ++turn;
  ui.cover.setHidden_(true);
  [ui.near, ui.far].forEach(v => v.setAlpha_(0));
  video.win.setWindowLevel_(LEVEL + 1);
  video.win.setUserInteractionEnabled_(false);
  const mine = video, id = turn;
  after(0.03, () => guarded("video", () => { if (video === mine && mine.docked && !showing && id === turn) settle(mine.open ? OPENS : 0, mine.open ? opensDamping() : 0); }));
  // iOS may still be moving it to its corner
  let n = 0;
  const stop = every(0.06, () => { if (++n > 16 || video !== mine || !mine.docked || mine.grab) return stop(); guarded("video", () => { const g = spotOf(mine); if (!proper(g) || g.every((x, i) => Math.abs(x - mine.seen[i]) < 0.6)) return; mine.seen = g; sized(g); if (!showing && !state) spring(0.3, 1, () => shape(resting())); }); });
  if (!alone) ui.haptic.impactOccurred();
  log("NotchCall: the video is in the notch");
}
function loosen() {                                           // at once as iOS has it: something else comes, or something is wrong
  const v = video;
  if (!v) return;
  v.near = false; v.grab = null;
  if (!v.docked && !v.raised) return;
  v.docked = v.raised = false;
  try { v.win.setTransform_(PLAIN); v.win.setAlpha_(1); v.win.setWindowLevel_(v.level); } finally { v.win.setUserInteractionEnabled_(true); }
}
function release() {                                          // out of the notch, it floats as always
  const v = video;
  Object.assign(v, { docked: false, near: false, grab: null, want: false, raised: true });
  ++turn;
  settle();
  spring(0.5, 0.82, () => { v.win.setTransform_(PLAIN); v.win.setAlpha_(1); });
  after(0.5, () => guarded("video", () => { if (v === video && !v.docked && !v.grab && v.raised) { v.raised = false; v.win.setWindowLevel_(v.level); v.win.setUserInteractionEnabled_(true); } }));
  log("NotchCall: the video floats");
}
function ended() {                                            // the video was closed, or its app is open again
  const was = video.docked || video.near;
  loosen();
  video = null;
  if (was && ui && !showing && !state) { ++turn; settle(); }
}
function command(sel, ...args) {                              // as the buttons of iOS on the video do
  const c = ask(video.vc, "contentViewController"), kinds = cls("PGCommand");
  if (!has(c, "handleCommand:") || !has(kinds, sel)) { log("NotchCall: the video cannot be told", sel); return false; }
  c.call("handleCommand:", kinds.call(sel, ...args));
  log("NotchCall: told the video:", sel + args.join());
  return true;
}
function play(yes) { if (video.playing !== yes && command("commandForSetPlaying:", yes)) video.playing = yes; }
function film(name) {                                         // a tap, or the swipe up
  const v = video;
  if (v.grab) return;
  if (name === "film") { ui.haptic.impactOccurred(); return play(!v.playing); }
  if (name === "whole" || name === "bin" || (name === "up" && !v.open)) {
    loosen();
    v.want = false;
    ++turn;
    settle();
    return void command(name === "whole" ? "commandForRestoreFromPIP" : "commandForCancelPIP");
  }
  if (!["copy", "hang", "up"].includes(name)) return;
  v.open = name !== "up" && !v.open;
  play(v.open);
  ++turn;
  settle(v.open ? OPENS : 0, v.open ? opensDamping() : 0);
}
// Held and drawn down it comes out of the notch and follows the finger; let go, it floats. Brought back to the notch it goes in again.
const close = (x, y) => y < top() + 84 && Math.abs(x - W / 2) < 150;
function lifted(g, at) {
  const v = video, [x, y] = g.call("locationInView:", ui.window);
  if (at === 1) {
    if (!v || !v.docked || !v.open || showing || state) return;
    const mid = [W / 2, top() + 7 + v.w / v.ratio / 2];
    v.grab = { x, y, mid, out: false };
    ui.haptic.impactOccurred();
    return spring(0.3, 0.7, () => place(mid[0], mid[1], v.w * 1.03));
  }
  const b = v && v.grab;
  if (!b) return;
  if (at === 2) {
    const dx = x - b.x, dy = y - b.y;
    if (!b.out) {
      if (dy < 46) return spring(0.12, 1, () => place(b.mid[0] + dx * 0.25, b.mid[1] + dy * 0.45, v.w * 1.03));         // it holds on a little
      b.out = true; b.k = Math.min(1, v.seen[2] / v.w);       // from here on as large as iOS has it
      v.docked = false; v.raised = true;
      ++turn;
      ui.haptic.impactOccurred();
      settle();
    }
    spring(b.moved ? 0.1 : 0.3, 1, () => place(x - (b.x - b.mid[0]) * b.k, y - (b.y - b.mid[1]) * b.k, v.w * b.k));
    b.moved = true;
    return beckon(close(x, y) && y < b.mid[1] + 46);
  }
  if (!b.out) { v.grab = null; ++turn; return settle(0.38, 0.8); }
  if (v.near && at === 3) return dock();
  release();
}
function beckon(yes) {                                        // the notch opens for it
  if (video.near === yes || showing) return;
  video.near = yes;
  state = null;
  ++turn;
  if (yes) {
    ui.cover.setHidden_(true);
    [ui.near, ui.far].forEach(v => v.setAlpha_(0));
    hint("Thả video vào đây", true);
    ui.haptic.impactOccurred();
    if (ui.window.isHidden()) { shape(closed()); ui.window.setHidden_(false); }
    return settle(OPENS, opensDamping());
  }
  hint("Thả ảnh vào đây", false);
  settle();
}
function follow(win) {                                        // beside what iOS does with a finger on the floating video
  if (typeof newClass !== "function") return;
  if (!along) along = newClass("NotchCallAlong", "NSObject", { "gestureRecognizer:shouldRecognizeSimultaneouslyWithGestureRecognizer:": ["B32@0:8@16@24", () => true] }).alloc().init();
  const view = inner(holder), g = gesture("UIPanGestureRecognizer", "along", view);
  g.setDelegate_(along);
  g.setCancelsTouchesInView_(false);
  g.setDelaysTouchesEnded_(false);
}
function floated(g, at) {
  const v = video;
  if (!v || v.docked || v.grab || showing) return;
  const [x, y] = g.call("locationInView:", ui.window);
  if (at <= 2) return covered() ? undefined : beckon(close(x, y));
  if (!v.near) return;
  if (at === 3) return dock();
  beckon(false);
}
hook(HOLDER, "viewDidLoad", (self, orig) => { orig(); guarded("video", () => { holder = self; }); });
hook(FILM, "prepareStopAnimationWithCompletionHandler:", (self, orig) => { guarded("video", () => { if (video && (video.docked || video.raised)) { loosen(); video.want = false; if (!showing && !state) { ++turn; settle(); } } }); orig(); });       // it flies back to its app from where iOS has it

// ---- a picture one could want to keep ----
function offer(picture, fetch, from) {
  return tell("picture", 6, () => fillIn({ word: "Giữ ảnh", picture }), () => { fold(); fetch(image => keep(image, from)); });
}
let shot = null;
hook("SSMainScreenSnapshotter", "takeScreenshot", (self, orig) => {
  const taken = orig();
  guarded("screenshot", () => { if (on && pref("shelf") && pref("shot") && taken) shot = has(taken, "CGImage") ? taken : ask(taken, "image"); });
  return taken;
});
hook("SpringBoard", "screenCapturer:didCaptureScreenshotsOfScreens:", (self, orig) => {
  orig();
  guarded("screenshot", () => {
    const image = shot;
    shot = null;
    if (image) after(0.7, () => guarded("screenshot", () => offer(image, use => use(image), "screenshot")));
  });
});
// What was copied is read only after the tap, and beside SpringBoard's main thread: the app that copied it may take its time, and
// iOS may ask whether that is allowed.
let copied = -1, queue = null;
function pasted() {
  if (!on || !pref("shelf") || !pref("paste") || !ui || showing || copying) return;
  const pb = board(), now = Number(pb.changeCount());
  if (now === copied) return;
  const first = copied === -1;
  copied = now;
  if (first || !ask(pb, "hasImages")) return;
  offer(null, use => {
    if (!queue) queue = make("NSOperationQueue").init();
    const op = make("NSInvocationOperation").call("initWithTarget:selector:object:", board(), "image", null), since = Date.now();
    queue.addOperation_(op);
    const wait = () => after(0.2, () => guarded("paste", () => { if (!op.isFinished()) { if (Date.now() - since < 60000) wait(); return; } const image = op.result(); if (image) use(image); else log("NotchCall: the copied picture did not come"); }));
    wait();
  }, "copied");
}
guarded("paste", () => { copied = Number(board().changeCount()); if (typeof onPost === "function") onPost("com.apple.pasteboard.notify.changed", () => after(0.3, () => guarded("paste", pasted))); });

// ---- codes ----
// A code that comes with a notification, from whatever app: shown for a while, and a tap copies it. It is never written to the log.
let code = null;                                              // { text, at }
const SURE = /\botp\b|(mã|ma) (xác|xac) (thực|thuc|nhận|nhan|minh)|(mã|ma) (kích|kich) (hoạt|hoat)|(mã|ma) (bảo|bao) (mật|mat)|(mã|ma) (đăng|dang) (nhập|nhap|ký|ky)|(mật|mat) (khẩu|khau) (dùng|dung) (một|mot|1) (lần|lan)|verification|verify|one[- ]?time|pass ?code|(security|login|sign[- ]?in|confirmation|authentication|authorization|access) code|2fa/;
const MAYBE = /(?<!\p{L})(mã|ma|code|pin)(?!\p{L})/u, SALE = /giảm|giam |ưu đãi|uu dai|voucher|khuyến m|khuyen m|coupon|% off|discount|đơn hàng|don hang|vận đơn|van don|tracking|order/;
function codeIn(said) {
  const text = said.normalize("NFC"), low = text.toLowerCase(), sure = low.match(SURE), word = sure || (SALE.test(low) ? null : low.match(MAYBE));
  if (!word) return null;
  let best = null;
  for (const m of low.matchAll(/(?<!\d|\d[.,:\/-]|[*#+]|\p{L})(\d{3}[ -]\d{3}|\d{4,8})(?!\d|[.,:\/-]\d|\*| ?(?:đ|d|vnd|vnđ|%|k|usd|\$|phút|phut|giây|giay|phut|minutes?|min|seconds?)(?!\p{L}))/gu)) {
    const digits = m[1].replace(/\D/g, ""), before = low.slice(Math.max(0, m.index - 26), m.index), at = m.index - word.index;
    if (/^(1900|1800)/.test(digits) && digits.length >= 6) continue;                    // a hotline
    if (/(stk|tk|tài khoản|tai khoan|số thẻ|so the|hotline|tổng đài|tong dai|gọi|goi|call|liên hệ|lien he|lh|sđt|sdt|đơn hàng|don hang|order|số gd|so gd|ref|năm|nam|year|đuôi|duoi|ending(?: in)?|cuối|cuoi)[ :.#]*$/.test(before)) continue;
    const far = (at >= 0 ? at : 60 - at) + (/^(19|20)\d\d$/.test(digits) ? 80 : 0) + (/(là|la|is|:|code|mã|ma|otp)[ :"'‘“]*$/.test(before) ? -40 : 0);
    if (!best || far < best.far) best = { digits, far };
  }
  return best && best.far < (sure ? 200 : 60) ? best.digits : null;
}
const plainText = (obj, sel) => { const v = ask(obj, sel); return v === null ? "" : String(typeof v === "string" ? v : ask(v, "string") || ""); };
function heard(request) {
  if (!on || !pref("otp")) return;
  const said = request.content(), when = ask(request, "timestamp");
  if (!said || (Object.prototype.toString.call(when) === "[object Date]" && Date.now() - when.getTime() > 90000)) return;
  const text = codeIn(["title", "subtitle", "message", "attributedMessage"].map(sel => plainText(said, sel)).filter(t => t).join("\n"));
  if (!text || (code && code.text === text)) return;
  code = { text, at: Date.now() };
  log("NotchCall: a code of", text.length, "digits");
  after(0.4, () => guarded("code", () => { if (code) offerCode(); }));
}
function offerCode() {                                        // not on the Lock Screen: then right after
  const mine = code;
  if (Date.now() - mine.at > 120000) { code = null; return; }
  if (state) return;
  const spaced = mine.text.length === 6 ? mine.text.slice(0, 3) + " " + mine.text.slice(3) : mine.text;
  if (!tell("code", 14, () => fillIn({ word: "Chép mã", value: spaced }), () => {
    board().setString_(mine.text);
    copied = Number(board().changeCount());
    ui.haptic.impactOccurred();
    tell("code", 1.6, () => fillIn({ word: "Đã chép", tint: GREEN(), value: spaced }));
  })) return;
  code = null;
}
[["NCNotificationDispatcher", "postNotificationWithRequest:"], ["SBNotificationBannerDestination", "postNotificationRequest:"]].find(([c, sel]) => hook(c, sel, (self, orig, request) => { orig(); guarded("code", () => { if (request) heard(request); }); }));

// ---- what iOS and jinsb tell ----
function guarded(what, fn) {                                  // an error is written down once, and nothing of ours stays on the screen
  try { fn(); } catch (e) {
    const text = what + ": " + e;
    if (failed !== text) { failed = text; log("NotchCall:", text); }
    test = null;
    if (what === "shelf" || what === "drop") { shelf = null; drag = null; }
    if (what === "touch" && video) video.want = false;
    if (what === "video") { try { loosen(); } catch (e2) { } video = holder = null; }
    try { gone(); } catch (e2) { }
  }
}
hook(TARGET, ACTION, (self, orig, recognizer) => {
  let name = "";
  try { name = recognizer ? String(recognizer.name()) : ""; } catch (e) { }
  if (!name.startsWith(NAME)) return orig();
  guarded("touch", () => {
    const what = name.slice(NAME.length), at = Number(recognizer.call("state"));
    if (what === "pull" || what === "pinch") stretch(what, recognizer, at);
    else if (what === "lift") guarded("video", () => lifted(recognizer, at));
    else if (what === "along") guarded("video", () => floated(recognizer, at));
    else if (at === 3) press(what);
  });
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
let filmed = pref("video");
hinted = !filmed;                                             // one that floats already is looked for once
let wanted = pref("preview"), wantedCode = pref("tryCode");
onPrefs(() => guarded("settings", () => {
  const now = pref("preview"), flipped = now !== wanted;
  wanted = now;
  if (flipped && on) return test ? endTest() : startTest();   // each flip of the switch, whichever way: it starts, or it stops
  const tried = pref("tryCode");
  if (tried !== wantedCode) { wantedCode = tried; if (on) { code = { text: "482913", at: Date.now() }; offerCode(); } return; }
  if (!pref("shelf") && shelf) { shelf = null; if (ui && !showing && !state) { ++turn; settle(); } return; }
  if (pref("video") !== filmed) { filmed = pref("video"); hinted = !filmed; }
  if (ui && state) return fold();
  if (ui && it() && !showing) return settle();
  if (!showing || !ui) return;                                // what is moved while the notch is open shows at once
  arrange();
  if (showing.preview && !showing.pressed) write(pretended());
  spring(0.3, 1, () => shape(opened()));
}));
onSwitch(value => { on = !!value; if (!on) { test = null; drag = null; shelf = null; code = null; guarded("switch", gone); video = null; } });
after(1.5, () => guarded("start", () => {
  build();
  if (!has(center(), "incomingCall")) log("NotchCall: this iOS has no incomingCall, calls are not seen");
  every(0.5, () => guarded("look", look));
  guarded("drag", () => { const m = cls("SBDraggingSystemManager"); if (has(m, "sharedInstance")) m.sharedInstance(); });
}));
