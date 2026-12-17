<p align="center">
  <img src="https://raw.githubusercontent.com/BeGiBue/home-assistant-slzb-card/main/images/slzb-card-logo-160.png?v=2" alt="SLZB Card" width="160">
</p>

# SLZB Card

**English** | [Deutsch](https://github.com/BeGiBue/home-assistant-slzb-card#deutsch)

## Fork-Konfiguration (PetziAt, ab 3.0.0)

```yaml
type: custom:slzb-card
heading:                     # komplette Heading-Card-Konfiguration, type wird erzwungen
  heading_style: title
  heading: SLZB-MR2U
  icon: spook:radio-gateway
  badges:
    - type: entity
      entity: binary_sensor.slzb_mr2u_ethernet
      show_state: true
      show_icon: true
      color: light-green
      state_content: state
confirm_actions: true
core_name: Core
core_icon: mdi:chip
core_update_entity: update.…
core_restart_entity: button.…
zigbee_name: Zigbee
zigbee_icon: mdi:zigbee
zigbee_update_entity: update.…
zigbee_restart_entity: button.…
zwave_name: Thread           # zweiter Funkteil, frei benennbar
zwave_icon: mdi:…
zwave_update_entity: update.…
zwave_restart_entity: button.…
```

Die Abschnitte unten beschreiben das Upstream-Original (Kacheln, Bild, Titel) und gelten für diesen Fork nur noch teilweise.

## English

Overview card for the SMLIGHT SLZB-MRW10U (PoE device with Zigbee, Z-Wave and Thread) in Home Assistant.

<img src="https://raw.githubusercontent.com/BeGiBue/home-assistant-slzb-card/main/screenshots/slzb-normal-350-light.png?v=2" width="350" alt="SLZB Card, 350 px wide, light theme">

### Features

- Connection, connection mode, firmware channel and radio protocol at a glance
- Firmware status for core, radio module and Z-Wave with version number and install progress
- Restart buttons with a second-tap confirmation
- Built-in device image or your own image URL
- Follows light/dark mode and themes. Works on phone, tablet and desktop

The card uses German when Home Assistant is set to German and English otherwise.

### Requirements

- The SMLIGHT integration must already provide the status, update and button entities. The card does not connect to the device itself.
- The default entity IDs are examples and must match your installation.

### Installation

1. Open the card in the Marketplace and install it:

   [![Open in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=BeGiBue&repository=home-assistant-slzb-card&category=plugin)

   Without the button: go to Settings → Marketplace and search for "SLZB Card". Before Home Assistant 2026.11 the same button opens HACS.
2. Reload the browser. The Marketplace adds the dashboard resource itself. If you manage resources in YAML, add the line shown in the install dialog.
3. Edit the dashboard, select "Add card" and choose "SLZB Card".

Independent community project with no affiliation to SMLIGHT or Home Assistant. Brand and product names belong to their respective owners. License: [AGPL-3.0-only](https://github.com/BeGiBue/home-assistant-slzb-card/blob/main/LICENSE).

## Deutsch

[English](https://github.com/BeGiBue/home-assistant-slzb-card#english) | **Deutsch**

Übersichtskarte für den SMLIGHT SLZB-MRW10U (PoE-Gerät mit Zigbee, Z-Wave und Thread) in Home Assistant.

<img src="https://raw.githubusercontent.com/BeGiBue/home-assistant-slzb-card/main/screenshots/slzb-normal-350-light.png?v=2" width="350" alt="SLZB Card, 350 px breit, helles Theme">

### Funktionen

- Verbindung, Verbindungsmodus, Firmware-Kanal und Funkstandard auf einen Blick
- Firmware-Status für Core, Funkmodul und Z-Wave mit Versionsnummer und Installationsfortschritt
- Neustart-Buttons mit Bestätigung durch zweites Tippen
- Eingebettetes Gerätebild oder eigene Bild-URL
- Passt sich Light-/Dark-Mode und Themes an. Läuft auf Handy, Tablet und Desktop

Ist Home Assistant auf Deutsch eingestellt, erscheint die Karte auf Deutsch. Sonst erscheint sie auf Englisch.

### Voraussetzungen

- Die SMLIGHT-Integration muss die Status-, Update- und Button-Entitäten bereitstellen. Die Karte verbindet sich nicht selbst mit dem Gerät.
- Die voreingestellten Entity-IDs sind Beispiele und müssen zur eigenen Installation passen.

### Installation

1. Karte im Marketplace öffnen und installieren:

   [![Im Marketplace öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=BeGiBue&repository=home-assistant-slzb-card&category=plugin)

   Ohne Button: Einstellungen → Marketplace, nach „SLZB Card“ suchen. Vor Home Assistant 2026.11 führt derselbe Button zu HACS.
2. Browser neu laden. Die Dashboard-Ressource trägt der Marketplace selbst ein. Wer Ressourcen in YAML pflegt, ergänzt die Zeile aus dem Installationsdialog.
3. Dashboard bearbeiten, „Karte hinzufügen“ und „SLZB Card“ wählen.

Unabhängiges Community-Projekt ohne Verbindung zu SMLIGHT oder Home Assistant. Marken und Produktnamen gehören ihren jeweiligen Rechteinhabern. Lizenz: [AGPL-3.0-only](https://github.com/BeGiBue/home-assistant-slzb-card/blob/main/LICENSE).
