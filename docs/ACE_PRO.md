# Anycubic ACE Pro in Mainsail

This fork adds Anycubic ACE Pro management for the
[acepro-any-klipper](https://github.com/ducati1198/acepro-any-klipper) driver. It ports the
functions of the driver's Fluidd UI to Mainsail and adds a filament library with RFID lookup.
Everything appears only when Klipper exposes the `ace` object (`[ace]` section), and stays
hidden on printers without an ACE.

## Dashboard panel "ACE Pro"

- **Status row**: loaded tool, filament position (from `save_variables`), toolhead and
  splitter sensors, endless spool mode, active spool mapping (the chip clears it with
  `ACE_CLEAR_TOOL_MAP`), unload button (`ACE_CHANGE_TOOL TOOL=-1`). When ACE Pro is off a
  banner offers to turn it on (`SET_PIN PIN=ACE_Pro VALUE=1`).
- **Tool change progress**: steps reported by the driver (`toolchange_steps`,
  `toolchange_phase`), e.g. heat, cut, retract, load, purge, wipe.
- **Four layouts** (settings menu → Layout, saved in the Moonraker database): cards, compact
  strip, spool rack, table. Click a slot to edit or move it.
- **Dryer** per unit: presets (PLA 45 °C 4 h, PETG 55 °C 6 h, ABS/ASA 65 °C 6 h, TPU
  50 °C 6 h, Nylon 65 °C 8 h, the one suited to the loaded spools is marked), temperature
  (up to `max_dryer_temperature`) and time, remaining time, stop. Heater errors reported by
  the ACE (e.g. `PTC_err`) are shown in red.
- **Settings menu**: ACE Pro on/off, endless spool on/off (through `output_pin endless_spool`
  when the config has it) and match mode, RFID inventory sync per unit (runtime only), layout,
  smart load / smart unload, unload all spools, refresh slots, reconnect, reset active tool,
  filament library, health and counters, cutter test and calibration (only with a cutter, see
  below), link to the full page.

## Slot editor

One dialog for everything about a slot:

- **Manual assignment** from a library profile or free fields (material, nozzle temperature,
  color, optional slicer preset): `ACE_SET_SLOT T=<n> MATERIAL= COLOR="R,G,B" TEMP=
[FILAMENT_SETTINGS_ID=]`. _Mark empty_ sends `ACE_SET_SLOT T=<n> EMPTY=1`. _Save to library_
  stores the fields (and the RFID SKU of the spool) as a new profile.
- **RFID**: the SKU of a tagged spool is looked up in the library. A known SKU offers _Apply
  profile_ (the ACE decodes the temperature of Bambu Lab tags wrongly, e.g. 975 °C); an unknown
  SKU offers _Add to library_ with a profile prefilled from the tag. The same one-click buttons
  appear on the slot cards and in the table.
- **Moves**: load / unload, retract to the ACE (`ACE_FULL_UNLOAD TOOL=`), feed assist on/off,
  feed and retract by length and speed, stop motor. Moves are locked while printing.

## Filament library

Profiles (brand, name, material, temperature, color, slicer preset, RFID SKUs, and optionally
nozzle range, pressure advance, max flow and spool length) are stored in
the Moonraker database, namespace `mainsail`, key `ace.filaments`, so they survive browser
changes and Mainsail updates. Other keys used: `ace.layout`, `ace.mapPresets` (named spool
mappings), `ace.fileMappings` (last mapping per G-code file). The list can be searched by brand,
name or material.

## Runout groups (endless spool)

With endless spool on and a driver that publishes `runout_order`, the ACE page and the dashboard
panel show the active runout sequence and one block per group of two or more ready spools with the
same material and colour (as on K2-OpenHost). _Order_ opens an editor: move the spools up or down,
then _Save_ (`ACE_SET_RUNOUT_ORDER ORDER=2,1,0`: the group first, the other groups keep their place)
or _Automatic_ (the group leaves the order; an empty order sends `ORDER=AUTO`, slot order). Saving
an order drops the old per-spool chains in the driver.

## ACE page (sidebar "ACE Pro")

Spool rack of every unit, tool change progress, health table (connection, firmware, port,
protocol, RFID sync, chamber, feed assist and dryer per unit, reconnect), counters grouped as
filament moves (loads, unloads, tool changes, runout swaps), tip and purge (tip formings, cuts,
purged m / g) and recoveries (refeeds, feed-assist restores, USB disconnects, tangle pauses); only
the counters the driver publishes are shown, each resets alone (`ACE_RESET_STATS WHAT=<name>`) or
all together (`ACE_RESET_STATS`). Runout groups (see above). A "Cutter and basket" card
appears only when the printer has them.

## Print start

When ACE Pro is on, Mainsail's start print dialog gets an **ACE spools** step: each filament
of the sliced file is matched to an ACE spool (or the last choice for that file). The matcher is
the K2-OpenHost one: the material must match (PETG never goes on PETG-CF) and the colour must be
close in OKLab with the same hue, or the slicer preset name must equal the slot preset; identical
spools are taken in the runout order; each spool is used once while possible, then shared. A
single-filament file with no match uses the loaded spool if it is the same material. Filaments
without a match stay "not mapped" and print as sliced. List or map view, drag a row onto another to swap spools, saved
mappings, auto-match, "as sliced", warnings for empty slots / different material or color /
shared spools, purge estimate, and "dry these spools first" (one `ACE_START_DRYING` per unit
at the gentlest temperature; the print does not start).

On _Print_, Mainsail sends `ACE_SET_TOOL_MAP MAP=0:2,1:3 FILE="<path relative to gcodes>"` and
waits for it before `printer.print.start`. The map is sent for "as sliced" too (`MAP=`), so a map
embedded in the file by the slicer plugin (`KEEP_EXISTING=1`) cannot override the choice. If the
driver rejects the mapping, the print is not started and the error is shown.

## Cutter, basket and tip forming

The cutter test (`CUT_TIP`), the cutter calibration wizard (`CUT_CAL_START`, `CUT_CAL_STEP`,
`CUT_CAL_END`) and the cut counter warning appear only when `gcode_macro _ACE_VARS` defines
`cut_full_x`, `cutter_enable` is not False and `CUT_TIP` exists. The basket buttons
(`SERVO_TEST ANGLE=`) need the `SERVO_TEST` macro and `servo_enable` not False. Printers that
use tip forming (e.g. the Sovol SV08, whose `CUT_TIP` forms the tip) see none of them.

## Drying macros (printer config)

The same presets are available from the console, the slicer or other macros with these macros:

```ini
[gcode_macro ACE_DRY]
description: Dry the ACE spools. MATERIAL=PLA|PETG|ABS|ASA|TPU|PA, or TEMP= (°C) DURATION= (min). [INSTANCE=0]
gcode:
  {% set presets = {"PLA": [45, 240], "PETG": [55, 360], "ABS": [65, 360], "ASA": [65, 360], "TPU": [50, 360], "PA": [65, 480]} %}
  {% set mat = params.MATERIAL|default("PLA")|upper %}
  {% if mat not in presets and params.TEMP is not defined %}
    {action_raise_error("ACE_DRY: unknown MATERIAL=%s, use PLA, PETG, ABS, ASA, TPU, PA or TEMP= DURATION=" % mat)}
  {% endif %}
  {% set p = presets[mat] if mat in presets else [45, 240] %}
  {% set temp = params.TEMP|default(p[0])|int %}
  {% set dur = params.DURATION|default(p[1])|int %}
  {% set inst = params.INSTANCE|default(0)|int %}
  RESPOND MSG="ACE dryer: {temp} C for {dur} min"
  ACE_START_DRYING INSTANCE={inst} TEMP={temp} DURATION={dur}

[gcode_macro ACE_DRY_STOP]
description: Stop the ACE dryer. [INSTANCE=0]
gcode:
  ACE_STOP_DRYING INSTANCE={params.INSTANCE|default(0)|int}
```

The driver refuses temperatures above `max_dryer_temperature` (65 °C on the ACE Pro).

## Installing on the printer

Each push to `develop` publishes a `mainsail.zip` pre-release. Point Moonraker's update
manager at this repository:

```ini
[update_manager mainsail]
type: web
channel: beta
repo: MzTechnology97/mainsail-acepro
path: ~/mainsail
```
