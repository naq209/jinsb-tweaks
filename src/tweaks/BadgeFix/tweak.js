// BadgeFix for jinsb, iOS 27. iOS lets the red badge of an icon grow from a hundredth of its size when it comes, and shrink
// to that when it goes, as when a Focus hides the badges. If the shrinking is left on a badge that iOS uses again, each later
// size is a hundred times too large: the badge covers the screen. Here such a remainder is taken off.
//
// Nothing is changed about a badge that has the size iOS meant. What was found is written to the log, as it may tell where it
// comes from.
const VERSION = "0.1";
const BADGE = "SBIconBadgeView", ICON = "SBIconView", UPDATE = "_updateAccessoryViewAnimated:";
const LARGE = 1.6;                                            // iOS's own bounce stays below this
const SOON = [0.02, 0.06, 0.15, 0.35, 0.8], REST = 1.5;       // when a changing badge is looked at; when it has come to rest
const OFTEN = 4;                                              // after so many times without success in a minute it is left alone
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const key = obj => String(obj.hash());
const listed = value => Array.isArray(value) ? value : [];
const guarded = (what, fn) => { try { return fn(); } catch (e) { if (what !== failed) log("BadgeFix:", failed = what, String(e)); } };
let on = true, failed = "";
const watched = new Map();                                    // badge -> its latest change: { badge }
const mended = new Map();                                     // badge -> when it was put right

const sizeOf = t => Array.isArray(t) ? Math.hypot(Number(t[0]), Number(t[1])) : 1;
function sizes(badge) {                                       // as it is meant, and as the eye sees it
  const meant = sizeOf(badge.transform()), seen = badge.layer().presentationLayer();
  const shown = seen ? Math.abs(Number(seen.call("valueForKeyPath:", "transform.scale.x"))) : meant;
  return { meant, shown: Number.isFinite(shown) ? shown : meant };
}
function motions(layer) {                                     // the animations of its size
  return listed(layer.animationKeys()).map(String).map(name => {
    const a = layer.animationForKey_(name), path = has(a, "keyPath") ? String(a.keyPath()) : "";
    return { name, path, text: name + " (" + path + (has(a, "isAdditive") && a.isAdditive() ? ", additive" : "") + (has(a, "speed") ? ", speed " + Number(a.speed()) : "") + ")" };
  }).filter(a => /^transform($|\.scale)/.test(a.path));
}
function iconOf(badge) {
  let v = badge.superview();
  for (let i = 0; v && i < 4; i++, v = v.superview()) if (has(v, UPDATE)) return v;
  return null;
}
function mend(badge, size) {
  const id = key(badge), now = Date.now(), times = (mended.get(id) || []).filter(t => now - t < 60000);
  if (times.length >= OFTEN) return;
  times.push(now);
  mended.set(id, times);
  if (times.length === OFTEN) log("BadgeFix: a badge grows again and again, it is left alone now");
  const layer = badge.layer(), rest = motions(layer), icon = iconOf(badge);
  log("BadgeFix: a badge was", Math.max(size.meant, size.shown).toFixed(1), "times as large; meant:", size.meant.toFixed(2) + "; left over:", rest.map(a => a.text).join(", ") || "nothing");
  rest.forEach(a => layer.removeAnimationForKey_(a.name));
  if (size.meant > LARGE) badge.setTransform_([1, 0, 0, 1, 0, 0]);
  // iOS may take the end of that old animation for the end of the badge: then it makes a new one
  if (icon) after(0.15, () => guarded("icon", () => { if (on) icon.call(UPDATE, false); }));
}
function look(badge) {
  const size = sizes(badge);
  if (Math.max(size.meant, size.shown) > LARGE) mend(badge, size);
}
function atRest(badge) {                                      // gone, and still shrinking: that would make the next one too large
  look(badge);
  if (!has(badge, "displayingAccessory") || badge.displayingAccessory()) return;
  const layer = badge.layer(), rest = motions(layer);
  if (!rest.length) return;
  log("BadgeFix: left on a hidden badge:", rest.map(a => a.text).join(", "));
  rest.forEach(a => layer.removeAnimationForKey_(a.name));
}
function changed(badge, moving) {
  if (!on) return;
  const id = key(badge), mine = { badge }, latest = fn => () => { if (on && watched.get(id) === mine) guarded("badge", () => fn(badge)); };
  watched.set(id, mine);
  (moving ? SOON : [0.05]).forEach(s => after(s, latest(look)));
  after(REST, () => { latest(atRest)(); if (watched.get(id) === mine) watched.delete(id); });
}
function all() {                                              // one may be too large already
  let n = 0;
  for (const icon of views(ICON)) guarded("icons", () => {
    const badge = has(icon, "accessoryView") ? icon.accessoryView() : null;
    if (badge && String(badge.call("class")) === BADGE) { n++; look(badge); }
  });
  return n;
}
hook(BADGE, "configureAnimatedForIcon:infoProvider:animator:", (self, orig) => { const r = orig(); guarded("change", () => changed(self, true)); return r; });
hook(BADGE, "configureForIcon:infoProvider:", (self, orig) => { const r = orig(); guarded("set", () => changed(self, false)); return r; });
onSwitch(value => { on = !!value; watched.clear(); mended.clear(); if (on) all(); });
after(1, () => log("BadgeFix", VERSION, "ready,", all(), "badges"));
