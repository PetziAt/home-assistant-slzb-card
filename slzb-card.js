/*
 * SLZB Card – persönlicher Fork (PetziAt) für den SMLIGHT SLZB-MR2U
 * Nur die drei Firmware-/Neustart-Zeilen, randlos im Raster wie Tile-Cards (Überschrift = eigene Heading-Card).
 * Version 3.1.1
 */

const SLZB_VERSION = "3.1.1";

const SLZB_DEFAULTS = {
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
    "tap_again": "Confirm",
    "sent": "Sent",
    "description": "SMLIGHT SLZB: firmware and restart rows"
  },
  "de": {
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
    "tap_again": "Bestätigen",
    "sent": "Gesendet",
    "description": "SMLIGHT SLZB: Firmware- und Neustart-Zeilen"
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

  // Masonry-Dashboard: drei Zeilen à ca. 50 px
  getCardSize() {
    return 4;
  }

  // Sections-Dashboard: genau drei Rasterzeilen, je Firmware-Zeile eine – wie drei Tile-Cards untereinander
  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 3, min_rows: 3, max_rows: 3 };
  }

  connectedCallback() {
    if (!this._ro && typeof ResizeObserver !== "undefined") {
      // Im nächsten Bild statt direkt im Callback, sonst meldet der Browser "ResizeObserver loop …"
      this._ro = new ResizeObserver(() => {
        cancelAnimationFrame(this._raf);
        this._raf = requestAnimationFrame(() => this._applySlim());
      });
    }
    this._ro?.observe(this);
    this._applySlim();
    this._update();
  }

  disconnectedCallback() {
    this._ro?.disconnect();
    cancelAnimationFrame(this._raf);
  }

  // Schmales Layout (bis 330 px) mit ±12 px Hysterese, damit eine ein-/ausblendende Scrollleiste nicht kippt
  _applySlim() {
    const w = this.clientWidth;
    if (!w) return;
    const H = 12;
    this._slim = this._slim === undefined ? w <= 330 : this._slim ? w <= 330 + H : w <= 330 - H;
    this.shadowRoot.querySelector(".wrap")?.classList.toggle("slim", this._slim);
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
  // bestehen: Fokus und ein laufendes "Bestätigen" überstehen eintreffende Werte.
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
    Object.keys(parts).forEach((key) => {
      const now = parts[key], old = this._parts[key];
      if (old && JSON.stringify(old) === JSON.stringify(now)) return;
      const el = this.shadowRoot.querySelector(`[data-part="${key}"]`);
      if (!el) return;
      if (key.startsWith("r-")) {
        el.disabled = now.disabled;
        el.title = now.title;
      } else {
        el.className = now.cls;
        el.innerHTML = now.html;
      }
    });
    this._parts = parts;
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

    this.shadowRoot.innerHTML = `<style>${SlzbCard.css}</style><div class="wrap">${fws}</div>`;

    this.shadowRoot.querySelectorAll("[data-more]").forEach((el) => {
      el.addEventListener("click", () => this._moreInfo(el.dataset.more));
    });
    this.shadowRoot.querySelectorAll("[data-press]").forEach((el) => {
      el.addEventListener("click", () => this._press(el));
    });
    this._applySlim();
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
    // Während "Gesendet" angezeigt wird, zählt ein weiteres Tippen nicht (sonst stünde "Bestätigen" in Grün da)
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
        display: block; width: 100%; height: 100%;
        --txt: var(--primary-text-color, #111);
        --mut: var(--secondary-text-color, #777);
        --pri: var(--primary-color, #03a9f4);
        --ok: var(--success-color, #4caf50);
        --warn: var(--warning-color, #ff9800);
        --err: var(--error-color, #f44336);
        --hover: color-mix(in srgb, var(--txt) 6%, transparent);
      }
      * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
      button { font: inherit; color: inherit; cursor: pointer; touch-action: manipulation; text-align: left; border: 0; background: none; padding: 0; margin: 0; }
      /* Kein eigener Kartenrahmen: drei Zeilen im Abschnittsraster (Zeilenhöhe/-abstand wie Tile-Cards) */
      .wrap {
        height: 100%; display: grid; gap: var(--row-gap, 8px);
        grid-template-rows: repeat(3, minmax(var(--row-height, 56px), 1fr));
        font-size: 14px; color: var(--txt);
      }
      .tone-success { --t: var(--ok); } .tone-warning { --t: var(--warn); }
      .tone-error { --t: var(--err); } .tone-neutral { --t: var(--mut); }
      /* Jede Schaltfläche sieht aus wie eine HA-Karte (Theme-Variablen von ha-card) */
      .panel {
        background: var(--ha-card-background, var(--card-background-color, #fff));
        border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
        border-radius: var(--ha-card-border-radius, 12px);
        box-shadow: var(--ha-card-box-shadow, none);
        transition: background-image .15s, border-color .15s, color .15s;
      }
      .chip {
        flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%;
        background: color-mix(in srgb, var(--t, var(--pri)) 20%, transparent); color: var(--t, var(--pri));
        --mdc-icon-size: 24px;
      }
      .fw { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--column-gap, 8px); min-height: 0; }
      .fwmain { min-width: 0; display: flex; align-items: center; gap: 10px; padding: 0 10px; }
      .at { display: grid; min-width: 3.8em; flex: 1; line-height: 1.3; }
      .at b { font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .at small { color: var(--mut); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .pill {
        flex: 0 1 auto; min-width: 0; display: inline-flex; align-items: center; gap: .45em; height: 28px; padding: 0 .75em 0 .6em; border-radius: 999px;
        background: color-mix(in srgb, var(--t) 16%, transparent); border: 1px solid color-mix(in srgb, var(--t) 40%, transparent);
      }
      .pill b { min-width: 0; font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
      .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--t); box-shadow: 0 0 6px 0 color-mix(in srgb, var(--t) 70%, transparent); }
      .bar { display: block; height: 3px; border-radius: 2px; margin-top: 2px; background: var(--divider-color, #e0e0e0); overflow: hidden; }
      .bar u { display: block; height: 100%; border-radius: inherit; background: var(--t); text-decoration: none; }
      /* Feste Breite: "Neustart", "Bestätigen" und "Gesendet" verschieben die Zeile nicht */
      .restart {
        width: 84px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
        padding: 0 10px; color: var(--mut); --mdc-icon-size: 22px;
      }
      .restart .rl { font-size: 12px; font-weight: 500; white-space: nowrap; }
      .restart[disabled] { opacity: .4; pointer-events: none; }
      .fwmain:active, .restart:active { background-image: linear-gradient(var(--hover), var(--hover)); transform: scale(.985); }
      @media (hover: hover) { .fwmain:hover, .restart:hover { background-image: linear-gradient(var(--hover), var(--hover)); } }
      .fwmain:focus-visible, .restart:focus-visible { outline: 2px solid var(--pri); outline-offset: 2px; }
      .restart.arm { background: color-mix(in srgb, var(--err) 18%, var(--ha-card-background, var(--card-background-color, #fff))); border-color: var(--err); color: var(--err); }
      .restart.sent { background: color-mix(in srgb, var(--ok) 18%, var(--ha-card-background, var(--card-background-color, #fff))); border-color: var(--ok); color: var(--ok); }

      /* sehr schmal (Klasse setzt _applySlim() mit Hysterese): Symbol weg, Pill enger */
      .slim .pill { gap: .35em; padding: 0 .55em 0 .45em; }
      .slim .restart { width: 76px; padding: 0 4px; }
      .slim .fwmain { gap: 8px; padding: 0 8px; }
      .slim .fwmain > .chip { display: none; }
      @media (prefers-reduced-motion: reduce) {
        .panel { transition: none; }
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
