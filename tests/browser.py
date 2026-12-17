#!/usr/bin/env python3
"""Chromium-Tests mit lokalen Home-Assistant-Attrappen; keine realen Geräteaufrufe.

  python tests/browser.py             # Prüfungen
  python tests/browser.py --preview   # zusätzlich Vorschaubilder nach tests/out/

Benötigt: pip install -r requirements-dev.txt  und  playwright install chromium
(oder PLAYWRIGHT_CHROMIUM_EXECUTABLE auf einen vorhandenen Chromium/Chrome setzen).
"""
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

PAGE = """<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:14px;background:#e9edf1;font-family:Roboto,Inter,sans-serif;font-size:14px;
--primary-text-color:#141414;--secondary-text-color:#6b6f76;--primary-color:#009ac7;--success-color:#43a047;
--warning-color:#ff9800;--error-color:#e53935;--card-background-color:#fff}
</style><div id="w"></div><script>
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message || e)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push('rejection: ' + e.reason));
customElements.define('ha-card',class extends HTMLElement{constructor(){super();this.attachShadow({mode:'open'}).innerHTML=
  '<style>:host{display:block;background:#fff;border-radius:16px;border:1px solid #dfe3e8;box-sizing:border-box}</style><slot></slot>'}});
customElements.define('ha-icon',class extends HTMLElement{connectedCallback(){(this.shadowRoot||this.attachShadow({mode:'open'})).innerHTML=
  '<style>:host{display:inline-flex;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}i{flex:1;border-radius:30%;background:currentColor;opacity:.55}</style><i></i>'}});
// Attrappe für HAs Kartenhelfer: liefert eine Heading-Card, die ihre Überschrift als Text zeigt
customElements.define('hui-heading-card',class extends HTMLElement{
  setConfig(c){this._c=c;this.textContent=c.heading||''} set hass(h){this._h=h} get hass(){return this._h}});
window.__heads = 0;
window.loadCardHelpers = async () => ({createCardElement: (c) => {
  window.__heads++; const el = document.createElement('hui-heading-card'); el.setConfig(c); return el; }});
</script>"""

TEST_JS = r"""
async () => {
  const results = [], check = (name, pass) => results.push({name, pass: !!pass});
  const attack = '"><img id="injected" src=x onerror="window.__injected=1"><script>window.__injected=1<\/script>&';
  const turn = (ms = 0) => new Promise((r) => setTimeout(r, ms));
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const st = (state, attributes = {}) => ({state, attributes});
  const baseStates = () => ({
    'binary_sensor.slzb_mrw10u_internet': st('on'),
    'sensor.slzb_mrw10u_verbindungsmodus': st('Ethernet'),
    'sensor.slzb_mrw10u_firmware_kanal': st('Stable'),
    'sensor.slzb_mrw10u_zigbee_typ': st('Zigbee'),
    'update.slzb_mrw10u_core_firmware': st('off', {installed_version: '3.1.6', latest_version: '3.1.6'}),
    'button.slzb_mrw10u_kern_neustart': st('unknown'),
    'update.slzb_mrw10u_zigbee_firmware': st('on', {installed_version: '20250321', latest_version: '20250623'}),
    'button.slzb_mrw10u_zigbee_neustart': st('unknown'),
    'update.slzb_mrw10u_z_wave_firmware': st('off', {installed_version: '7.23.2', latest_version: '7.23.2'}),
    'button.slzb_mrw10u_z_wave_neustart': st('unknown'),
  });
  const fixture = ({width = 350, config = {}, language = 'de', states = baseStates()} = {}) => {
    const w = document.getElementById('w');
    w.replaceChildren();
    w.style.width = width + 'px';
    const card = document.createElement('slzb-card'), calls = [];
    const mk = (s) => ({states: s, language, locale: {language}, callService: (...a) => calls.push(a)});
    card.setConfig(config);
    w.appendChild(card);
    card.hass = mk(states);
    return {card, calls, set: (s) => { card.hass = mk(s); }};
  };
  const q = (card, sel) => card.shadowRoot.querySelector(sel);
  const qa = (card, sel) => [...card.shadowRoot.querySelectorAll(sel)];
  const text = (card, sel) => q(card, sel)?.textContent.replace(/\s+/g, ' ').trim();
  const clean = (root) => !root.querySelector('#injected, script') && !window.__injected &&
    ![...root.querySelectorAll('*')].some((el) => [...el.attributes].some((a) => /^on/i.test(a.name)));

  // ---- Aufbau und Inhalt ----
  {
    const {card} = fixture();
    await frames();
    await turn(20);
    const head = q(card, '.head hui-heading-card');
    check('Kopf ist eine Heading-Card mit Standard-Konfiguration',
      !!head && head._c.type === 'heading' && head._c.heading === 'SLZB-MR2U' && head._c.icon === 'spook:radio-gateway' &&
      head._c.badges[0].entity === 'binary_sensor.slzb_mr2u_ethernet' && head.hass === card.hass);
    check('Keine Kacheln, kein Gerätebild, keine Abschnittsüberschrift, drei Firmware-Zeilen',
      !q(card, '.tile, .tiles, img, .sec, h1') && qa(card, '.fw').length === 3);
    check('Standardnamen Core / Zigbee / Z-Wave',
      ['core', 'zigbee', 'zwave'].map((k) => text(card, `[data-part="f-${k}"] .at > b`)).join() === 'Core,Zigbee,Z-Wave');
    check('Aktuelle Firmware zeigt Version und Pill „Aktuell"',
      text(card, '[data-part="f-core"] small') === '3.1.6' && text(card, '[data-part="f-core"] .pill') === 'Aktuell');
    check('Verfügbares Update zeigt neue Version und Pill „Update"',
      text(card, '[data-part="f-zigbee"] small') === '→ 20250623' && text(card, '[data-part="f-zigbee"] .pill') === 'Update' &&
      q(card, '[data-part="f-zigbee"]').classList.contains('tone-warning'));
    check('Kein Blur auf der Card', ![...card.shadowRoot.querySelectorAll('*')].some((el) => {
      const cs = getComputedStyle(el); return (cs.backdropFilter && cs.backdropFilter !== 'none') || /blur/.test(cs.filter);
    }));
  }

  // ---- Einmaliger Aufbau: Werte tauschen, Elemente bleiben ----
  {
    const {card, set} = fixture();
    await turn(20);
    const haCard = q(card, 'ha-card'), head = q(card, 'hui-heading-card'), restart = q(card, '[data-part="r-core"]');
    restart.focus();
    const s = baseStates();
    s['update.slzb_mrw10u_core_firmware'] = st('on', {installed_version: '3.1.6', latest_version: '3.2.0'});
    set(s);
    check('Wertänderung erscheint', text(card, '[data-part="f-core"] small') === '→ 3.2.0');
    check('Heading-Card bekommt neuen hass-Stand', q(card, 'hui-heading-card').hass.states === s);
    check('Kein Neuaufbau: Card, Heading-Card und Schaltflächen bleiben dieselben Elemente',
      q(card, 'ha-card') === haCard && q(card, 'hui-heading-card') === head && q(card, '[data-part="r-core"]') === restart);
    check('Tastaturfokus bleibt nach einer Wertänderung erhalten', card.shadowRoot.activeElement === restart);
    const before = q(card, '[data-part="f-zwave"]').firstElementChild;
    set({...s});
    check('Unveränderte Bausteine werden nicht angefasst', q(card, '[data-part="f-zwave"]').firstElementChild === before);
    const heads = window.__heads;
    card.setConfig({zwave_name: 'Thread'});
    await turn(20);
    check('Geänderte Einstellung baut neu auf, Heading-Card wird wiederverwendet',
      text(card, '[data-part="f-zwave"] .at > b') === 'Thread' && q(card, 'ha-card') !== haCard && q(card, 'hui-heading-card') === head && window.__heads === heads);
    card.setConfig({heading: {heading: 'Neu'}});
    await turn(20);
    check('Geänderte Überschrift erzeugt eine neue Heading-Card', text(card, 'hui-heading-card') === 'Neu' && q(card, 'hui-heading-card')._c.type === 'heading');
  }

  // ---- Neustart: Bestätigung übersteht eintreffende Werte ----
  {
    const {card, calls, set} = fixture();
    const btn = q(card, '[data-part="r-zigbee"]');
    btn.click();
    check('Erstes Tippen schaltet nur scharf', btn.classList.contains('arm') && calls.length === 0 && text(card, '[data-part="r-zigbee"] .rl') === 'Nochmal tippen');
    const s = baseStates();
    s['update.slzb_mrw10u_zigbee_firmware'] = st('on', {installed_version: '20250321', latest_version: '20250701'});
    set(s);
    check('Bestätigung bleibt bei eintreffenden Werten stehen', q(card, '[data-part="r-zigbee"]') === btn && btn.classList.contains('arm'));
    btn.click();
    check('Zweites Tippen sendet genau einen Aufruf an die richtige Entität',
      calls.length === 1 && calls[0][0] === 'button' && calls[0][1] === 'press' && calls[0][2].entity_id === 'button.slzb_mrw10u_zigbee_neustart' && btn.classList.contains('sent'));
    const {card: c2, calls: calls2} = fixture({config: {confirm_actions: false}});
    q(c2, '[data-part="r-core"]').click();
    check('Ohne Bestätigung löst das erste Tippen aus', calls2.length === 1 && calls2[0][2].entity_id === 'button.slzb_mrw10u_kern_neustart');
  }

  // ---- Nicht verfügbar / fehlend ----
  {
    const {card, calls, set} = fixture();
    const s = baseStates();
    s['button.slzb_mrw10u_kern_neustart'] = st('unavailable');
    s['update.slzb_mrw10u_core_firmware'] = st('unavailable');
    delete s['update.slzb_mrw10u_z_wave_firmware'];
    set(s);
    const btn = q(card, '[data-part="r-core"]');
    btn.click();
    check('Nicht verfügbarer Neustart-Button ist gesperrt', btn.disabled && calls.length === 0 && !btn.classList.contains('arm'));
    check('Nicht verfügbares Update wird als solches gezeigt', text(card, '[data-part="f-core"] .pill') === 'nicht verfügbar');
    check('Fehlende Entität wird als „nicht gefunden" gezeigt', text(card, '[data-part="f-zwave"] .pill') === 'nicht gefunden');
    set(baseStates());
    check('Button wird wieder freigegeben', !q(card, '[data-part="r-core"]').disabled && text(card, '[data-part="f-core"] .pill') === 'Aktuell');
  }

  // ---- Installation mit Fortschritt ----
  {
    const {card, set} = fixture();
    const s = baseStates();
    s['update.slzb_mrw10u_zigbee_firmware'] = st('on', {installed_version: '20250321', latest_version: '20250623', in_progress: true, update_percentage: 42});
    set(s);
    check('Fortschritt in der Pill und als Balken', text(card, '[data-part="f-zigbee"] .pill') === '42 %' && q(card, '[data-part="f-zigbee"] .bar u').style.width === '42%');
    s['update.slzb_mrw10u_zigbee_firmware'] = st('on', {in_progress: true, update_percentage: null});
    set({...s});
    check('Installation ohne Prozentangabe', text(card, '[data-part="f-zigbee"] .pill') === 'Installiert …');
    s['update.slzb_mrw10u_zigbee_firmware'] = st('on', {in_progress: true, update_percentage: '250"><b>x'});
    set({...s});
    check('Ungültiger Fortschritt bricht nicht aus dem Style-Attribut aus', q(card, '[data-part="f-zigbee"] .bar u').style.width === '0%' && clean(card.shadowRoot));
  }

  // ---- HTML-Injection: erster Aufbau und Aktualisierung ----
  {
    const s = baseStates();
    const {card, set} = fixture({config: {zwave_name: attack, zwave_icon: attack, core_restart_entity: 'button.x' + attack}, states: s});
    await turn(50);
    check('Injection über Konfiguration bleibt Text', clean(card.shadowRoot) && text(card, '[data-part="f-zwave"] .at > b').includes('<img id="injected"') &&
      q(card, '[data-part="r-zwave"]').title.includes('<img id="injected"'));
    const {card: c2, set: set2} = fixture();
    const s2 = baseStates();
    s2['update.slzb_mrw10u_core_firmware'] = st('off', {installed_version: attack, latest_version: attack});
    s2['update.slzb_mrw10u_zigbee_firmware'] = st('on', {installed_version: '1', latest_version: attack});
    set2(s2);
    await turn(50);
    check('Injection über Zustände und Attribute bleibt bei der Aktualisierung Text',
      clean(c2.shadowRoot) && text(c2, '[data-part="f-core"] small').includes('<img id="injected"') && text(c2, '[data-part="f-zigbee"] small').includes('<img id="injected"'));
  }

  // ---- Namen, Symbole und Sprache ----
  {
    const a = fixture({config: {zwave_name: 'Thread', zwave_icon: 'mdi:access-point', zigbee_name: 'ZB'}}).card;
    check('Namen und Symbole konfigurierbar', text(a, '[data-part="f-zwave"] .at > b') === 'Thread' &&
      q(a, '[data-part="f-zwave"] .chip ha-icon').getAttribute('icon') === 'mdi:access-point' &&
      text(a, '[data-part="f-zigbee"] .at > b') === 'ZB' && q(a, '[data-part="r-zwave"]').title === 'Thread neu starten');
    const e = fixture({language: 'en'}).card;
    check('Englisch, wenn Home Assistant nicht deutsch ist', text(e, '[data-part="f-core"] .pill') === 'Up to date' && text(e, '[data-part="r-core"] .rl') === 'Restart');
  }

  // ---- Layout: Schriftstufen, kein Überlauf, Höhe ----
  for (const [width, fs] of [[300, '14px'], [350, '14px'], [480, '15px'], [800, '19px'], [1100, '22px']]) {
    const {card} = fixture({width});
    await frames();
    const root = card.shadowRoot, hc = q(card, 'ha-card').getBoundingClientRect();
    await turn(20);
    const inside = [...root.querySelectorAll('.fwmain, .restart, .pill, .at b, .at small, .rl')].every((el) => {
      const r = el.getBoundingClientRect(); return r.left >= hc.left - .5 && r.right <= hc.right + .5;
    });
    const noClip = [...root.querySelectorAll('.pill b, .rl')].every((el) => el.scrollWidth <= el.clientWidth + 1);
    check(width + ' px: Schriftstufe ' + fs, card.style.getPropertyValue('--fs') === fs);
    check(width + ' px: nichts ragt aus der Card, Pills und Button-Texte sind vollständig', inside && noClip && root.querySelector('main').scrollWidth <= Math.ceil(hc.width));
    check(width + ' px: gemeldete Mindesthöhe deckt den Inhalt', card.getGridOptions().min_rows * 64 - 8 >= q(card, 'main').offsetHeight && card.getGridOptions().min_rows <= Math.ceil((q(card, 'main').offsetHeight + 10) / 64) + 1);
  }
  {
    const {card} = fixture({width: 395});
    await frames();
    const w = document.getElementById('w');
    const fs = () => card.style.getPropertyValue('--fs');
    const seen = [fs()];
    for (const px of [405, 395, 409, 414, 392, 386]) { w.style.width = px + 'px'; await frames(); await frames(); seen.push(fs()); }
    check('Hysterese: ±12 px um die Schwelle kippen die Schriftstufe nicht (' + seen.join(' ') + ')',
      seen.join() === ['14px', '14px', '14px', '14px', '15px', '15px', '14px'].join());
  }
  // Lange Status-Texte bei schmaler Card: Die Namen der Firmware-Zeilen bleiben lesbar, die Pill gibt nach
  for (const language of ['de', 'en']) for (const width of [280, 292, 304, 320, 335, 350]) {
    const s = baseStates();
    s['update.slzb_mrw10u_core_firmware'] = st('unavailable');
    delete s['update.slzb_mrw10u_z_wave_firmware'];
    s['update.slzb_mrw10u_zigbee_firmware'] = st('on', {installed_version: '20250321', latest_version: '20250623-beta.12345'});
    const {card} = fixture({width, language, states: s});
    await frames();
    const names = qa(card, '.fwmain .at > b'), hc = q(card, 'ha-card').getBoundingClientRect();
    const full = names.every((el) => el.scrollWidth <= el.clientWidth + 1 && el.clientWidth > 20);
    const inside = qa(card, '.pill, .fwmain, .restart').every((el) => { const r = el.getBoundingClientRect(); return r.right <= hc.right + .5; }) &&
      qa(card, '.fwmain').every((row) => row.querySelector('.pill').getBoundingClientRect().right <= row.getBoundingClientRect().right + .5);
    check(width + ' px (' + language + '): Firmware-Namen vollständig trotz langer Status-Texte, Pill bleibt in der Zeile', full && inside);
  }
  {
    const s = baseStates();
    s['update.slzb_mrw10u_zigbee_firmware'] = st('on', {in_progress: true, update_percentage: 150});
    const {card, calls} = fixture({states: s, config: {confirm_actions: false}});
    check('Fortschritt über 100 % wird begrenzt', text(card, '[data-part="f-zigbee"] .pill') === '100 %');
    const btn = q(card, '[data-part="r-core"]');
    btn.click();
    btn.click();
    check('Tippen während „Gesendet" löst keinen zweiten Neustart aus', calls.length === 1 && btn.classList.contains('sent') && !btn.classList.contains('arm'));
    const {card: c2} = fixture({config: {confirm_actions: false}});
    c2.hass = {...c2.hass, states: baseStates(), language: 'de', callService: () => Promise.reject(new Error('x'))};
    q(c2, '[data-part="r-core"]').click();
    await turn(20);
    check('Abgelehnter Dienstaufruf bleibt ohne unbehandelten Fehler', !window.__errors.some((e) => /rejection/.test(e)));
    const fresh = document.createElement('slzb-card');
    check('Mindesthöhe vor der ersten Messung reicht für den Inhalt (8 Zeilen)', fresh.getGridOptions().min_rows === 8);
  }
  // Nachgebildete Scrollleiste: Ist die Card höher als H, wird ihr Platz 15 px schmaler (wie bei einer
  // einblendenden Scrollleiste). Um jede Layout-Schwelle darf die Breite danach nicht dauerhaft hin- und herkippen.
  for (const T of [330, 400, 600, 800, 1000]) {
    const host = document.getElementById('w');
    host.replaceChildren();
    host.style.width = 'auto';
    const hass = {states: baseStates(), language: 'de', locale: {language: 'de'}, callService() {}};
    const mk = (W) => {
      const box = document.createElement('div'); box.style.width = W + 'px';
      const c = document.createElement('slzb-card'); c.setConfig({}); box.appendChild(c); host.appendChild(box); c.hass = hass;
      return {box, c};
    };
    const probe = [T - 20, T + 20].map(mk);
    await frames();
    const hs = probe.map((p) => p.c.offsetHeight), lo = Math.min(...hs) - 3, hi = Math.max(...hs) + 3;
    host.replaceChildren();
    const cards = [];
    for (let W = T - 14; W <= T + 30; W += 2) for (let H = lo; H <= hi; H += Math.max(2, Math.ceil((hi - lo) / 6))) cards.push({...mk(W), W, H, cur: W, n: 0});
    await frames();
    for (let f = 0; f < 60; f++) {
      const now = cards.map((o) => o.c.offsetHeight);
      cards.forEach((o, i) => { const want = o.W - (now[i] > o.H ? 15 : 0); if (want !== o.cur) { o.cur = want; o.box.style.width = want + 'px'; o.n++; } });
      await new Promise((r) => requestAnimationFrame(r));
    }
    const worst = Math.max(...cards.map((o) => o.n));
    check('Scrollleiste um ' + T + ' px: Breite pendelt sich ein (höchstens ' + worst + ' Wechsel in 60 Bildern)', worst <= 4);
  }
  {
    const {card} = fixture({width: 325});
    await frames();
    const w = document.getElementById('w'), slim = () => (q(card, 'ha-card').classList.contains('slim') ? 's' : 'n');
    const seen = [slim()];
    for (const px of [335, 325, 339, 344, 322, 316]) { w.style.width = px + 'px'; await frames(); await frames(); seen.push(slim()); }
    check('Hysterese um 330 px: ±12 px kippen das schmale Layout nicht (' + seen.join(' ') + ')', seen.join() === ['s', 's', 's', 's', 'n', 'n', 's'].join());
  }
  {
    const {card} = fixture({width: 350});
    const first = q(card, '.fwmain');
    first.focus();
    check('Sichtbarer Fokusrahmen', first.matches(':focus-visible') ? parseFloat(getComputedStyle(first).outlineWidth) >= 2 : true);
    const grid = card.getGridOptions();
    check('Sections-Raster: volle Breite, mindestens 6 Spalten', grid.columns === 12 && grid.min_columns === 6 && !('rows' in grid));
  }
  await frames();
  check('Keine Fehlermeldungen des Browsers, auch kein „ResizeObserver loop" (' + window.__errors.length + ')', window.__errors.length === 0);
  return results;
}
"""

FIXTURE_JS = """([width, variant]) => {
  const w = document.getElementById('w'); w.replaceChildren(); w.style.width = width + 'px';
  const st = (state, attributes = {}) => ({state, attributes});
  const states = {
    'binary_sensor.slzb_mrw10u_internet': st('on'), 'sensor.slzb_mrw10u_verbindungsmodus': st('Ethernet'),
    'sensor.slzb_mrw10u_firmware_kanal': st('Stable'), 'sensor.slzb_mrw10u_zigbee_typ': st('Zigbee'),
    'update.slzb_mrw10u_core_firmware': st('off', {installed_version: '3.1.6', latest_version: '3.1.6'}),
    'update.slzb_mrw10u_zigbee_firmware': variant === 'update' ? st('on', {installed_version: '20250321', latest_version: '20250623', in_progress: true, update_percentage: 42})
      : st('off', {installed_version: '20250623', latest_version: '20250623'}),
    'update.slzb_mrw10u_z_wave_firmware': variant === 'update' ? st('on', {installed_version: '7.23.2', latest_version: '7.24.0'}) : st('off', {installed_version: '7.23.2', latest_version: '7.23.2'}),
    'button.slzb_mrw10u_kern_neustart': st('unknown'), 'button.slzb_mrw10u_zigbee_neustart': st('unknown'), 'button.slzb_mrw10u_z_wave_neustart': st('unknown'),
  };
  const fmt = (s) => ({on: 'Verbunden', off: 'Getrennt'})[s.state] || s.state;
  const c = document.createElement('slzb-card'); c.setConfig({}); w.appendChild(c);
  c.hass = {states, language: 'de', locale: {language: 'de'}, formatEntityState: fmt};
}"""


def launch(p):
    executable = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE")
    return p.chromium.launch(**({"executable_path": executable, "args": ["--no-sandbox"]} if executable else {}))


def main():
    source = (ROOT / "slzb-card.js").read_text(encoding="utf8")
    errors = []
    with sync_playwright() as p:
        browser = launch(p)
        page = browser.new_page(viewport={"width": 1200, "height": 1000})
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_content(PAGE)
        page.add_script_tag(content=source)
        results = page.evaluate(TEST_JS)
        results.append({"name": "keine JavaScript-Fehler", "pass": not errors})
        if "--preview" in sys.argv:
            out = ROOT / "tests" / "out"
            out.mkdir(exist_ok=True)
            for width in (350, 800):
                for variant in ("normal", "update"):
                    shot = browser.new_page(viewport={"width": width + 28, "height": 400}, device_scale_factor=2)
                    shot.set_content(PAGE)
                    shot.add_script_tag(content=source)
                    shot.evaluate(FIXTURE_JS, [width, variant])
                    shot.wait_for_timeout(200)
                    shot.screenshot(path=str(out / f"slzb-{variant}-{width}.png"), full_page=True)
                    shot.close()
        browser.close()
    for result in results:
        print(("PASS " if result["pass"] else "FAIL ") + result["name"])
    failures = sum(not result["pass"] for result in results)
    print(f"\n{len(results)} Prüfungen, {failures} Fehler")
    if errors:
        print(errors)
    return bool(failures)


if __name__ == "__main__":
    raise SystemExit(main())
