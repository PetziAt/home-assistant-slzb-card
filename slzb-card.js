/*
 * SLZB Card – persönlicher Fork (PetziAt) für den SMLIGHT SLZB-MR2U
 * Kopf = eingebettete Heading-Card, darunter Firmware & Neustart für drei Funkteile.
 * Version 3.0.0
 */

const SLZB_VERSION = "3.0.0";

const SLZB_DEFAULTS = {
  // Komplette Heading-Card-Konfiguration (type wird immer auf "heading" gesetzt)
  heading: {
    heading_style: "title",
    heading: "SLZB-MR2U",
    icon: "spook:radio-gateway",
    badges: [
      {
        type: "entity",
        show_state: true,
        show_icon: true,
        entity: "binary_sensor.slzb_mr2u_ethernet",
        color: "light-green",
        state_content: "state",
      },
    ],
  },
  confirm_actions: true,
  core_name: "Core",
  core_icon: "mdi:chip",
  core_update_entity: "update.slzb_mrw10u_core_firmware",
  core_restart_entity: "button.slzb_mrw10u_kern_neustart",
  zigbee_name: "Zigbee",
  zigbee_icon: "mdi:zigbee",
  zigbee_update_entity: "update.slzb_mrw10u_zigbee_firmware",
  zigbee_restart_entity: "button.slzb_mrw10u_zigbee_neustart",
  zwave_name: "Z-Wave",
  zwave_icon: "mdi:z-wave",
  zwave_update_entity: "update.slzb_mrw10u_z_wave_firmware",
  zwave_restart_entity: "button.slzb_mrw10u_z_wave_neustart",
};

// Language: German when Home Assistant uses German, otherwise English.
const SLZB_I18N={
  "en": {
    "l_heading": "Heading (heading card configuration)",
    "l_confirm_actions": "Confirm restart with a second tap",
    "l_core_name": "Core: name",
    "l_core_icon": "Core: icon",
    "l_core_update_entity": "Core: update",
    "l_core_restart_entity": "Core: restart button",
    "l_zigbee_name": "Radio 1: name",
    "l_zigbee_icon": "Radio 1: icon",
    "l_zigbee_update_entity": "Radio 1: update",
    "l_zigbee_restart_entity": "Radio 1: restart button",
    "l_zwave_name": "Radio 2: name",
    "l_zwave_icon": "Radio 2: icon",
    "l_zwave_update_entity": "Radio 2: update",
    "l_zwave_restart_entity": "Radio 2: restart button",
    "s_general": "General",
    "s_firmware": "Firmware & restart",
    "not_found": "not found",
    "unavailable": "unavailable",
    "installing": "Installing …",
    "update_available": "Update available",
    "update": "Update",
    "up_to_date": "Up to date",
    "restart_title": "Restart {label}",
    "restart": "Restart",
    "tap_again": "Tap again",
    "sent": "Sent",
    "description": "SMLIGHT SLZB overview: heading, firmware and restart"
  },
  "de": {
    "l_heading": "Überschrift (Heading-Card-Konfiguration)",
    "l_confirm_actions": "Neustart mit zweitem Tippen bestätigen",
    "l_core_name": "Core: Name",
    "l_core_icon": "Core: Symbol",
    "l_core_update_entity": "Core: Update",
    "l_core_restart_entity": "Core: Neustart-Button",
    "l_zigbee_name": "Funk 1: Name",
    "l_zigbee_icon": "Funk 1: Symbol",
    "l_zigbee_update_entity": "Funk 1: Update",
    "l_zigbee_restart_entity": "Funk 1: Neustart-Button",
    "l_zwave_name": "Funk 2: Name",
    "l_zwave_icon": "Funk 2: Symbol",
    "l_zwave_update_entity": "Funk 2: Update",
    "l_zwave_restart_entity": "Funk 2: Neustart-Button",
    "s_general": "Allgemein",
    "s_firmware": "Firmware & Neustart",
    "not_found": "nicht gefunden",
    "unavailable": "nicht verfügbar",
    "installing": "Installiert …",
    "update_available": "Update verfügbar",
    "update": "Update",
    "up_to_date": "Aktuell",
    "restart_title": "{label} neu starten",
    "restart": "Neustart",
    "tap_again": "Nochmal tippen",
    "sent": "Gesendet",
    "description": "SMLIGHT-SLZB-Übersicht: Überschrift, Firmware und Neustart"
  }
};
const SLZBLang=(hass)=>String(hass?.locale?.language||hass?.language||globalThis.document?.querySelector?.("home-assistant")?.hass?.locale?.language||globalThis.document?.documentElement?.lang||globalThis.navigator?.language||"en").toLowerCase().startsWith("de")?"de":"en";
const SLZBT=(hass)=>SLZB_I18N[SLZBLang(hass)];

const slzbEsc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const slzbUnavailable = (st) => st.state === "unavailable" || st.state === "unknown";

class SlzbCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = { ...SLZB_DEFAULTS };
    this._sig = "";
    this._parts = {};
  }

  /* ---------- Home-Assistant-Schnittstelle ---------- */

  setConfig(config) {
    this._config = { ...SLZB_DEFAULTS, ...(config || {}) };
    this._sig = "";
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._head) this._head.hass = hass;
    this._update();
  }

  get hass() {
    return this._hass;
  }

  static getStubConfig() {
    return { ...SLZB_DEFAULTS };
  }

  static getConfigForm() {
    const T = SLZBT();
    const ent = (name, domain) => ({ name, selector: { entity: { domain } } });
    const radio = (k) => [
      { name: `${k}_name`, selector: { text: {} } },
      { name: `${k}_icon`, selector: { icon: {} } },
      ent(`${k}_update_entity`, "update"),
      ent(`${k}_restart_entity`, "button"),
    ];
    return {
      schema: [
        {
          type: "expandable",
          name: "",
          title: T.s_general,
          schema: [
            { name: "heading", selector: { object: {} } },
            { name: "confirm_actions", selector: { boolean: {} } },
          ],
        },
        {
          type: "expandable",
          name: "",
          title: T.s_firmware,
          schema: [...radio("core"), ...radio("zigbee"), ...radio("zwave")],
        },
      ],
      computeLabel: (schema) => T[`l_${schema.name}`] || schema.name,
    };
  }

  // Masonry-Dashboard: ungefähre Höhe in Zeilen (je ca. 50 px)
  getCardSize() {
    const h = this.shadowRoot?.querySelector("ha-card")?.offsetHeight;
    return h ? Math.ceil(h / 50) : 8;
  }

  // Sections-Dashboard: Höhe ergibt sich aus dem Inhalt; min_rows verhindert, dass im Layout-Editor
  // weniger Zeilen eingestellt werden, als der Inhalt braucht (sonst ragt die Card in die nächste hinein)
  getGridOptions() {
    return { columns: 12, min_columns: 6, min_rows: this._minRows || 8 };
  }

  connectedCallback() {
    if (!this._ro && typeof ResizeObserver !== "undefined") {
      // Im nächsten Bild statt direkt im Callback: Die Schriftstufe ändert die Höhe der Card, und eine Größenänderung
      // innerhalb des Callbacks meldet der Browser als Fehler ("ResizeObserver loop …")
      this._ro = new ResizeObserver(() => {
        cancelAnimationFrame(this._raf);
        this._raf = requestAnimationFrame(() => {
          this._applyTier();
          this._measure();
        });
      });
    }
    this._ro?.observe(this);
    this._applyTier();
    this._update();
  }

  disconnectedCallback() {
    this._ro?.disconnect();
    cancelAnimationFrame(this._raf);
  }

  // Schriftstufe nach Breite (14/15/17/19/22 px ab 0/400/600/800/1000 px) mit ±12 px Hysterese: Ändert eine
  // ein- und ausblendende Scrollleiste die Breite um wenige Pixel, kippt die Stufe nicht hin und her
  _applyTier() {
    const w = this.clientWidth;
    if (!w) return;
    const T = [0, 400, 600, 800, 1000], S = [14, 15, 17, 19, 22], H = 12;
    let t = this._tier;
    if (t === undefined) {
      t = 0;
      for (let i = 1; i < T.length; i++) if (w >= T[i]) t = i;
    } else {
      while (t < T.length - 1 && w >= T[t + 1] + H) t++;
      while (t > 0 && w < T[t] - H) t--;
    }
    if (t !== this._tier) {
      this._tier = t;
      this.style.setProperty("--fs", S[t] + "px");
    }
    // Schmales Layout (bis 330 px) ebenfalls mit Hysterese statt per Container-Abfrage: Es ändert die Höhe,
    // und eine dadurch ein- und ausblendende Scrollleiste würde die Breite sonst endlos um die Schwelle kippen
    this._slim = this._slim === undefined ? w <= 330 : this._slim ? w <= 330 + H : w <= 330 - H;
    this.shadowRoot.querySelector("ha-card")?.classList.toggle("slim", this._slim);
  }

  // Natürliche Inhaltshöhe in Grid-Zeilen umrechnen (HA: 56 px Zeile + 8 px Abstand)
  _measure() {
    const card = this.shadowRoot?.querySelector("ha-card"), main = card?.querySelector("main");
    if (!main || !this.clientWidth) return;
    const cs = getComputedStyle(card), hs = getComputedStyle(this);
    const h = main.offsetHeight + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    const rh = parseFloat(hs.getPropertyValue("--row-height")) || 56, gap = parseFloat(hs.getPropertyValue("--row-gap")) || 8;
    this._minRows = Math.max(1, Math.ceil((h + gap) / (rh + gap)));
  }

  /* ---------- Hilfsfunktionen ---------- */

  _state(id) {
    return id && this._hass ? this._hass.states[id] : undefined;
  }

  _fmt(st) {
    try {
      if (typeof this._hass.formatEntityState === "function") return this._hass.formatEntityState(st);
    } catch (e) {
      /* Fallback unten */
    }
    const unit = st.attributes?.unit_of_measurement;
    return unit ? `${st.state} ${unit}` : st.state;
  }

  /* ---------- Bausteine: je Baustein Klasse (Farbton) und Inhalt ---------- */

  // [Kürzel, Label, Symbol, Update-Schlüssel, Button-Schlüssel] – Name und Symbol aus der Konfiguration
  _fwDefs() {
    const c = this._config;
    return ["core", "zigbee", "zwave"].map((k) => [
      k,
      String(c[`${k}_name`] ?? SLZB_DEFAULTS[`${k}_name`]),
      c[`${k}_icon`] || SLZB_DEFAULTS[`${k}_icon`],
      `${k}_update_entity`,
      `${k}_restart_entity`,
    ]);
  }

  _fwPart(label, icon, updId) {
    const T = SLZBT(this._hass);
    const up = this._state(updId);
    let tone = "neutral", status = T.not_found, sub = "", bar = "";
    if (up) {
      const a = up.attributes || {};
      const iv = a.installed_version, lv = a.latest_version;
      if (slzbUnavailable(up)) {
        tone = "warning";
        status = T.unavailable;
      } else if (a.in_progress) {
        tone = "warning";
        const p = Number(a.update_percentage);
        const known = a.update_percentage != null && Number.isFinite(p);
        status = known ? `${Math.round(Math.max(0, Math.min(100, p)))} %` : T.installing;
        sub = lv ? `→ ${lv}` : "";
        bar = `<i class="bar"><u style="width:${known ? Math.max(0, Math.min(100, p)) : 0}%"></u></i>`;
      } else if (up.state === "on") {
        tone = "warning";
        status = T.update;
        sub = lv ? `→ ${lv}` : T.update_available;
      } else {
        tone = "success";
        status = T.up_to_date;
        sub = iv ? `${iv}` : "";
      }
    }
    return {
      cls: `panel fwmain tone-${tone}`,
      html: `<span class="chip"><ha-icon icon="${slzbEsc(icon)}"></ha-icon></span><span class="at"><b>${slzbEsc(label)}</b>${sub ? `<small>${slzbEsc(sub)}</small>` : ""}${bar}</span><span class="pill"><i class="dot"></i><b>${slzbEsc(status)}</b></span>`,
    };
  }

  // Alle Bausteine mit ihrem aktuellen Stand; die Neustart-Buttons tragen nur "gesperrt" und den Hinweistext
  _computeParts() {
    const c = this._config, T = SLZBT(this._hass), parts = {};
    this._fwDefs().forEach(([k, label, icon, updKey, btnKey]) => {
      parts[`f-${k}`] = this._fwPart(label, icon, c[updKey]);
      const btn = this._state(c[btnKey]);
      parts[`r-${k}`] = { disabled: !btn || btn.state === "unavailable", title: T.restart_title.replace("{label}", label) };
    });
    return parts;
  }

  /* ---------- Aufbau und Aktualisierung ---------- */

  // Die Card wird nur einmal aufgebaut (und neu bei geänderter Konfiguration oder Sprache). Danach tauscht
  // _update() nur den Inhalt der Bausteine, deren Stand sich geändert hat. Die Schaltflächen selbst bleiben
  // bestehen: Fokus und ein laufendes "Nochmal tippen" überstehen eintreffende Werte.
  _update() {
    if (!this._hass) return;
    const sig = JSON.stringify([SLZBLang(this._hass), this._config]);
    const parts = this._computeParts();
    if (sig !== this._sig) {
      this._sig = sig;
      this._parts = parts;
      this._build(parts);
      return;
    }
    let changed = false;
    Object.keys(parts).forEach((key) => {
      const now = parts[key], old = this._parts[key];
      if (old && JSON.stringify(old) === JSON.stringify(now)) return;
      const el = this.shadowRoot.querySelector(`[data-part="${key}"]`);
      if (!el) return;
      changed = true;
      if (key.startsWith("r-")) {
        el.disabled = now.disabled;
        el.title = now.title;
      } else {
        el.className = now.cls;
        el.innerHTML = now.html;
      }
    });
    this._parts = parts;
    if (changed) this._measure();
  }

  _build(parts) {
    const c = this._config;
    const T = SLZBT(this._hass);

    const fws = this._fwDefs()
      .map(([k, , , updKey, btnKey]) => {
        const p = parts[`f-${k}`], r = parts[`r-${k}`];
        return `<div class="fw">
          <button class="${p.cls}" data-part="f-${k}" data-more="${slzbEsc(c[updKey])}">${p.html}</button>
          <button class="panel restart" data-part="r-${k}" data-press="${slzbEsc(c[btnKey])}" ${r.disabled ? "disabled" : ""} title="${slzbEsc(r.title)}">
            <ha-icon icon="mdi:restart"></ha-icon><span class="rl">${slzbEsc(T.restart)}</span>
          </button>
        </div>`;
      })
      .join("");

    this.shadowRoot.innerHTML = `
      <style>${SlzbCard.css}</style>
      <ha-card>
        <main>
          <div class="head"></div>
          <section class="fws">${fws}</section>
        </main>
      </ha-card>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-press]").forEach((el) => {
      el.addEventListener("click", () => this._press(el));
    });
    this._mountHead();
    this._ensureHead();
    this._applyTier();
    this._measure();
  }

  /* ---------- Überschrift: echte Heading-Card von Home Assistant ---------- */

  // Wird nur neu erzeugt, wenn sich die Heading-Konfiguration ändert; sonst bekommt sie nur hass
  async _ensureHead() {
    const cfg = { ...(this._config.heading || {}), type: "heading" };
    const key = JSON.stringify(cfg);
    if (this._headKey === key) return;
    this._headKey = key;
    const helpers = await globalThis.window?.loadCardHelpers?.();
    if (!helpers || this._headKey !== key) return;
    const el = helpers.createCardElement(cfg);
    // Nachgeladene Card-Typen melden sich mit ll-rebuild – dann neu erzeugen
    el.addEventListener("ll-rebuild", (ev) => {
      ev.stopPropagation();
      this._headKey = undefined;
      this._ensureHead();
    });
    el.hass = this._hass;
    this._head = el;
    this._mountHead();
  }

  _mountHead() {
    const slot = this.shadowRoot.querySelector?.(".head");
    if (!slot || !this._head || this._head.parentNode === slot) return;
    slot.replaceChildren(this._head);
    this._measure();
  }

  /* ---------- Aktionen ---------- */

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(
      new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } })
    );
  }

  _press(btn) {
    const id = btn.dataset.press;
    // Während "Gesendet" angezeigt wird, zählt ein weiteres Tippen nicht (sonst stünde "Nochmal tippen" in Grün da)
    if (!id || btn.disabled || !this._hass || btn.classList.contains("sent")) return;
    const label = btn.querySelector(".rl");
    const T = SLZBT(this._hass);
    const reset = () => {
      btn.classList.remove("arm", "sent");
      label.textContent = T.restart;
    };

    // Erstes Tippen nur "scharf schalten", erst das zweite löst aus
    if (this._config.confirm_actions !== false && !btn.classList.contains("arm")) {
      btn.classList.add("arm");
      label.textContent = T.tap_again;
      clearTimeout(btn._t);
      btn._t = setTimeout(reset, 4000);
      return;
    }

    clearTimeout(btn._t);
    btn.classList.remove("arm");
    btn.classList.add("sent");
    label.textContent = T.sent;
    // Einen fehlgeschlagenen Aufruf meldet Home Assistant selbst; hier nur die unbehandelte Ablehnung vermeiden
    Promise.resolve(this._hass.callService(id.split(".")[0], "press", { entity_id: id })).catch(() => {});
    btn._t = setTimeout(reset, 2500);
  }

  /* ---------- Styles ---------- */

  /* Alle Größen in em: Die Basisschrift wächst mit der Kartenbreite (iPhone → iPad → Kiosk).
     Bewusst ohne backdrop-filter/blur – schont den Raspberry Pi. */
  static get css() {
    return `
      :host {
        display: block; width: 100%; height: 100%; container-type: inline-size;
        --txt: var(--primary-text-color, #111);
        --mut: var(--secondary-text-color, #777);
        --pri: var(--primary-color, #03a9f4);
        --ok: var(--success-color, #4caf50);
        --warn: var(--warning-color, #ff9800);
        --err: var(--error-color, #f44336);
        --line: color-mix(in srgb, var(--txt) 12%, transparent);
        --fill: color-mix(in srgb, var(--txt) 5%, transparent);
        --fill-hi: color-mix(in srgb, var(--txt) 10%, transparent);
      }
      * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
      button { font: inherit; color: inherit; cursor: pointer; touch-action: manipulation; text-align: left; border: 0; background: none; padding: 0; margin: 0; }
      /* Hintergrund, Rand und Radius kommen vom Theme */
      ha-card { position: relative; height: 100%; font-size: var(--fs, 14px); overflow: hidden; color: var(--txt); }
      main { position: relative; z-index: 1; padding: 16px; display: grid; gap: .6em; }
      .tone-primary { --t: var(--pri); } .tone-success { --t: var(--ok); } .tone-warning { --t: var(--warn); }
      .tone-error { --t: var(--err); } .tone-neutral { --t: var(--mut); }
      .panel { background: var(--fill); border: 1px solid var(--line); border-radius: 1.1em; }
      .chip {
        flex: none; display: grid; place-items: center; width: 2.1em; height: 2.1em; border-radius: .65em;
        background: color-mix(in srgb, var(--t, var(--pri)) 18%, transparent); color: var(--t, var(--pri));
      }
      .chip ha-icon { --mdc-icon-size: 1.3em; }

      /* Kopf: Heading-Card bringt ihr eigenes Styling mit */
      .head:empty { display: none; }
      .at { display: grid; gap: .1em; min-width: 0; flex: 1; }
      .at b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .at small { color: var(--mut); font-size: .85em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .fwmain:active, .restart:active { background: var(--fill-hi); transform: scale(.985); }
      @media (hover: hover) { .fwmain:hover, .restart:hover { background: var(--fill-hi); } }
      .fwmain:focus-visible, .restart:focus-visible { outline: 2px solid var(--pri); outline-offset: 2px; }

      /* Firmware-Zeilen */
      .fws { display: grid; gap: .6em; }
      .fw { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .6em; }
      .fwmain { min-width: 0; min-height: 4.2em; display: flex; align-items: center; gap: .7em; padding: .6em .8em; }
      .fwmain .at { min-width: 3.8em; }
      .pill {
        flex: 0 1 auto; min-width: 0; display: inline-flex; align-items: center; gap: .5em; min-height: 2em; padding: .15em .8em .15em .6em; border-radius: 999px;
        background: color-mix(in srgb, var(--t) 16%, transparent); border: 1px solid color-mix(in srgb, var(--t) 40%, transparent);
      }
      .pill b { min-width: 0; font-weight: 600; font-size: .9em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
      .dot { flex: none; width: .6em; height: .6em; border-radius: 50%; background: var(--t); box-shadow: 0 0 .55em .05em color-mix(in srgb, var(--t) 70%, transparent); }
      .bar { display: block; height: .3em; border-radius: .2em; margin-top: .25em; background: var(--line); overflow: hidden; }
      .bar u { display: block; height: 100%; border-radius: inherit; background: var(--t); text-decoration: none; }
      .restart {
        min-width: 5.4em; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .15em;
        padding: .5em .7em; color: var(--mut); --mdc-icon-size: 1.4em;
        transition: background .15s, color .15s, border-color .15s;
      }
      .restart .rl { font-size: .8em; font-weight: 600; white-space: nowrap; }
      .restart[disabled] { opacity: .4; pointer-events: none; }
      .restart.arm { background: color-mix(in srgb, var(--err) 18%, transparent); border-color: var(--err); color: var(--err); }
      .restart.sent { background: color-mix(in srgb, var(--ok) 18%, transparent); border-color: var(--ok); color: var(--ok); }

      /* sehr schmal (Klasse setzt _applyTier() mit Hysterese): Pill enger, damit Name und Version lesbar bleiben */
      .slim main { padding: 12px; }
      .slim .pill { gap: .35em; padding: .1em .6em .1em .45em; }
      .slim .restart { min-width: 4.8em; }
      .slim .fwmain { gap: .5em; padding: .6em; }
      .slim .fwmain > .chip { display: none; }
      @media (prefers-reduced-motion: reduce) {
        .restart { transition: none; }
        .fwmain:active, .restart:active { transform: none; }
      }
    `;
  }
}

if (!customElements.get("slzb-card")) {
  customElements.define("slzb-card", SlzbCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "slzb-card")) {
  window.customCards.push({
    type: "slzb-card",
    name: "SLZB Card",
    description: SLZBT().description,
    preview: false,
    documentationURL: "https://github.com/PetziAt/home-assistant-slzb-card",
  });
}

console.info(
  `%c SLZB-CARD %c v${SLZB_VERSION} `,
  "color:white;background:#03a9f4;font-weight:700;border-radius:3px 0 0 3px",
  "color:#03a9f4;background:white;font-weight:700;border-radius:0 3px 3px 0"
);
