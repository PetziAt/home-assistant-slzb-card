import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Exercise the actual rendering sink without a browser or npm dependencies.
// Browser layout and the Home Assistant backend remain separate release checks.
function loadCard(win = {}) {
  const definitions = new Map();
  const context = {
    HTMLElement: class {
      attachShadow() {
        this.shadowRoot = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
      }
      dispatchEvent(event) { this.lastEvent = event; }
    },
    customElements: { get: (name) => definitions.get(name), define: (name, card) => definitions.set(name, card) },
    window: win, console: { info() {} },
    CustomEvent: class { constructor(type, options) { this.type = type; Object.assign(this, options); } },
    setTimeout: () => 0, clearTimeout() {},
  };
  vm.runInNewContext(readFileSync(new URL("../slzb-card.js", import.meta.url), "utf8"), context);
  return new (definitions.get("slzb-card"))();
}

const attack = '\"><img id="injected" src=x onerror="globalThis.pwned=1"><script>globalThis.pwned=1</script>&';
function render(config, states = {}) {
  const card = loadCard();
  card.setConfig(config);
  card.hass = { states, language: "de", locale: { language: "de" } };
  return card;
}
function assertEscaped(html) {
  assert.doesNotMatch(html, /<img id="injected"|<script>/);
  assert.match(html, /&lt;img id=&quot;injected&quot;/);
  assert.match(html, /&lt;script&gt;/);
}

test("configured names and icons remain escaped at the DOM sink", () => {
  const card = render({ core_name: attack, zigbee_name: attack, zwave_name: attack, zwave_icon: attack });
  assertEscaped(card.shadowRoot.innerHTML);
});

test("update versions remain text", () => {
  const card = render({ core_update_entity: "update.adversarial" }, {
    "update.adversarial": { state: "on", attributes: { installed_version: attack, latest_version: attack } },
  });
  assertEscaped(card.shadowRoot.innerHTML);
});

test("configured entity identifier is escaped in data attributes", () => {
  const card = render({ core_update_entity: attack, core_restart_entity: attack });
  assertEscaped(card.shadowRoot.innerHTML);
  assert.match(card.shadowRoot.innerHTML, /data-more="&quot;&gt;&lt;img/);
});

test("heading card is created via HA helpers and always typed as heading", async () => {
  const created = [];
  const win = { loadCardHelpers: async () => ({ createCardElement: (c) => { created.push(c); return { addEventListener() {} }; } }) };
  const card = loadCard(win);
  card.setConfig({ heading: { type: "custom:other", heading: attack } });
  card.hass = { states: {}, language: "de", locale: { language: "de" } };
  await new Promise((r) => setImmediate(r));
  assert.equal(created.length, 1);
  assert.equal(created[0].type, "heading");
  assert.equal(created[0].heading, attack);
  card.hass = { states: {}, language: "de", locale: { language: "de" } };
  await new Promise((r) => setImmediate(r));
  assert.equal(created.length, 1, "same heading config must not recreate the card");
});

test("without HA helpers the card renders without throwing", () => {
  const card = render({});
  assert.match(card.shadowRoot.innerHTML, /class="head"/);
});

test("restart confirmation requires a second activation before the service call", () => {
  const card = render({});
  const calls = [];
  card._hass.callService = (...args) => { calls.push(args); };
  const classes = new Set();
  const button = {
    dataset: { press: "button.slzb_restart" }, disabled: false,
    classList: { contains: (name) => classes.has(name), add: (...names) => names.forEach((name) => classes.add(name)), remove: (...names) => names.forEach((name) => classes.delete(name)) },
    querySelector: () => ({}),
  };
  card._press(button);
  assert.equal(calls.length, 0);
  card._press(button);
  assert.equal(calls.length, 1);
  assert.deepEqual([...calls[0].slice(0, 2)], ["button", "press"]);
  assert.equal(calls[0][2].entity_id, "button.slzb_restart");
});
