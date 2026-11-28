/**
 * Spool Shelf Card: Spoolman spools drawn in their colour, grouped by location.
 *
 * Data comes only from the entities of the Spoolman integration
 * (Disane87/spoolman-homeassistant), never from the Spoolman API: Home
 * Assistant is often opened over HTTPS and a plain HTTP call would be blocked.
 *
 * One sensor per spool, sensor.spoolman_spool_<id>. Its state is the remaining
 * weight, converted by Home Assistant to the user's unit system (so it may be
 * kg or lb). Its attributes are the Spoolman spool, flattened with "_":
 * filament_name, filament_material, filament_vendor_name, filament_color_hex,
 * filament_multi_color_hexes, filament_multi_color_direction, filament_weight,
 * initial_weight, remaining_weight, used_weight, location, archived...
 * The integration is moving these to sibling entities
 * (sensor.spoolman_spool_<id>_used_weight, _location, _used_percentage...),
 * so every field falls back on its sibling when the attribute is gone.
 */
const CARD_VERSION = "0.1.0";
const SS_TAG = "ha-spool-shelf-card";

console.info(
  "%c SPOOL-SHELF-CARD %c v" + CARD_VERSION + " ",
  "color:white;background:#5c6bc0;font-weight:700;",
  "color:#5c6bc0;background:white;font-weight:700;"
);

const SS_SPOOL_RE = /^sensor\.spoolman_spool_(\d+)$/;
const SS_SORTS = ["name", "remaining", "material", "color"];
const SS_GROUPS = ["location", "material", "color", "vendor"];
// Colour families, in display order.
const SS_FAMILIES = ["white", "grey", "black", "red", "pink", "orange", "brown", "yellow", "green", "blue", "purple", "multi", "none"];
const SS_DEFAULT_DIMMED = ["En commande"];
const SS_DEFAULT_LOW = 200;
// Sibling entities read as fallbacks. A change on any of them re-renders.
const SS_SIBLINGS = [
  "used_weight", "remaining_length", "used_length", "location", "used_percentage",
  "flow_rate", "estimated_runout", "filament_name", "material", "vendor",
  "filament_weight", "color_hex",
];

const SS_T = {
  en: {
    title: "Filaments",
    spools: (n) => (n === 1 ? "1 spool" : `${n} spools`),
    low: (n, w) => `${n} below ${w}`,
    no_location: "No location",
    archived: "Archived",
    empty: "No Spoolman spool found. Install the Spoolman integration and add spools in Spoolman.",
    e_title: "Title",
    e_low: "Low stock threshold",
    e_sort: "Sort within a group",
    sort_name: "Name",
    sort_remaining: "Remaining (least first)",
    sort_material: "Material",
    sort_color: "Colour",
    e_group: "Group by",
    group_location: "Location",
    group_material: "Material",
    group_color: "Colour",
    group_vendor: "Vendor",
    e_filters: "Material filter buttons",
    all: "All",
    no_material: "No material",
    no_vendor: "No vendor",
    families: {
      white: "White and beige", grey: "Grey", black: "Black", red: "Red", pink: "Pink",
      orange: "Orange", brown: "Brown and wood", yellow: "Yellow", green: "Green",
      blue: "Blue", purple: "Purple", multi: "Multi-colour", none: "No colour",
    },
    e_compact: "Compact tiles",
    e_archived: "Show archived spools",
    e_url: "Spoolman URL (a click opens the spool in Spoolman)",
    e_order: "Location order",
    e_dimmed: "Dimmed locations (shown last, for example spools on order)",
    e_entities: "Spools (empty: every spool)",
  },
  fr: {
    title: "Filaments",
    spools: (n) => (n <= 1 ? `${n} bobine` : `${n} bobines`),
    low: (n, w) => `${n} sous ${w}`,
    no_location: "Sans emplacement",
    archived: "Archivée",
    empty: "Aucune bobine Spoolman trouvée. Installez l'intégration Spoolman et ajoutez des bobines dans Spoolman.",
    e_title: "Titre",
    e_low: "Seuil de stock bas",
    e_sort: "Tri dans un groupe",
    sort_name: "Nom",
    sort_remaining: "Restant (le plus bas d'abord)",
    sort_material: "Matière",
    sort_color: "Couleur",
    e_group: "Grouper par",
    group_location: "Emplacement",
    group_material: "Matière",
    group_color: "Couleur",
    group_vendor: "Fabricant",
    e_filters: "Boutons de filtre par matière",
    all: "Toutes",
    no_material: "Matière inconnue",
    no_vendor: "Fabricant inconnu",
    families: {
      white: "Blancs et beiges", grey: "Gris", black: "Noirs", red: "Rouges", pink: "Roses",
      orange: "Oranges", brown: "Marrons et bois", yellow: "Jaunes", green: "Verts",
      blue: "Bleus", purple: "Violets", multi: "Multicolores", none: "Sans couleur",
    },
    e_compact: "Tuiles compactes",
    e_archived: "Afficher les bobines archivées",
    e_url: "URL de Spoolman (un clic ouvre la bobine dans Spoolman)",
    e_order: "Ordre des emplacements",
    e_dimmed: "Emplacements estompés (affichés en dernier, par exemple les bobines en commande)",
    e_entities: "Bobines (vide : toutes les bobines)",
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const SS_BAD = new Set(["unavailable", "unknown", "none", "null", ""]);
const ssOk = (v) => v !== undefined && v !== null && !SS_BAD.has(String(v).trim().toLowerCase());

function ssNum(v) {
  if (!ssOk(v)) return null;
  const n = parseFloat(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

const SS_TO_GRAMS = { g: 1, kg: 1000, mg: 0.001, lb: 453.59237, lbs: 453.59237, oz: 28.349523125 };

/** A weight state in grams, whatever unit Home Assistant converted it to. */
function ssGrams(value, unit) {
  const n = ssNum(value);
  if (n === null) return null;
  const f = SS_TO_GRAMS[String(unit || "g").trim().toLowerCase()];
  return f ? n * f : n;
}

function ssEsc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function ssLang(hass) {
  const l = String((hass && ((hass.locale && hass.locale.language) || hass.language)) || "en").toLowerCase();
  return l.startsWith("fr") ? "fr" : "en";
}

function ssLocale(hass) {
  return (hass && ((hass.locale && hass.locale.language) || hass.language)) || "en";
}

function ssFold(s) {
  return String(s ?? "").trim().toLowerCase();
}

/** "#rrggbb" or "rrggbbaa" from Spoolman, to { hex, alpha }; null when unusable. */
function ssColor(raw) {
  if (!ssOk(raw)) return null;
  let s = String(raw).trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return null;
  const alpha = s.length === 8 ? parseInt(s.slice(6), 16) / 255 : 1;
  return { hex: "#" + s.slice(0, 6).toUpperCase(), alpha: Math.round(alpha * 100) / 100 };
}

/** Relative luminance (WCAG) of "#RRGGBB", 0 for black to 1 for white. */
function ssLuminance(hex) {
  const ch = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Hue (0-360), saturation and lightness (0-1) of "#RRGGBB". */
function ssHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

/** The colour family a filament is grouped under. */
function ssFamily(colors) {
  if (!colors.length) return "none";
  if (colors.length > 1) return "multi";
  const [h, s, l] = ssHsl(colors[0].hex);
  if (l > 0.75 && s < 0.5) return "white";
  if (l < 0.14) return "black";
  if (s < 0.15) return "grey";
  if ((h < 50 || h >= 345) && s < 0.45 && l < 0.6) return "brown";
  if (h < 15 || h >= 345) return "red";
  if (h < 45) return l < 0.4 ? "brown" : "orange";
  if (h < 70) return "yellow";
  if (h < 170) return "green";
  if (h < 255) return "blue";
  if (h < 290) return "purple";
  return "pink";
}

/** The colours of a filament: the multi-colour list when there is one. */
function ssColors(multi, single) {
  const list = ssOk(multi)
    ? String(multi).split(",").map(ssColor).filter(Boolean)
    : [];
  if (list.length) return list;
  const one = ssColor(single);
  return one ? [one] : [];
}

function ssFirstPositive(...vals) {
  for (const v of vals) if (v !== null && v !== undefined && v > 0) return v;
  return null;
}

/**
 * Everything the card shows about one spool, read from its sensor and, when an
 * attribute is missing, from the sibling entities. null for an entity that is
 * missing or unavailable.
 */
function ssReadSpool(hass, entityId) {
  const st = hass.states[entityId];
  if (!st || !ssOk(st.state)) return null;
  const a = st.attributes || {};
  const m = SS_SPOOL_RE.exec(entityId);
  const id = m ? m[1] : (ssOk(a.id) ? String(a.id) : null);
  const sib = (suffix, domain = "sensor") => {
    if (id === null) return undefined;
    const s = hass.states[`${domain}.spoolman_spool_${id}_${suffix}`];
    return s && ssOk(s.state) ? s : undefined;
  };
  const text = (attr, suffix) => {
    if (ssOk(a[attr])) return String(a[attr]).trim();
    const s = sib(suffix);
    return s ? String(s.state).trim() : null;
  };
  const sibGrams = (suffix) => {
    const s = sib(suffix);
    return s ? ssGrams(s.state, s.attributes && s.attributes.unit_of_measurement) : null;
  };

  const name = text("filament_name", "filament_name") || a.friendly_name || entityId;
  const material = text("filament_material", "material");
  const vendor = text("filament_vendor_name", "vendor");
  const colors = ssColors(a.filament_multi_color_hexes, ssOk(a.filament_color_hex) ? a.filament_color_hex : (sib("color_hex") || {}).state);
  const direction = a.filament_multi_color_direction === "longitudinal" ? "longitudinal" : "coaxial";

  const initial = ssFirstPositive(ssNum(a.initial_weight), ssNum(a.filament_weight), sibGrams("filament_weight"));
  const used = ssNum(a.used_weight) ?? sibGrams("used_weight");
  // The state is 0 when Spoolman tracks no weight for the spool; the
  // attribute, when still published, tells that case apart from an empty spool.
  let remaining = "remaining_weight" in a && a.remaining_weight === null
    ? null
    : ssGrams(st.state, a.unit_of_measurement);
  if (remaining === null) remaining = ssNum(a.remaining_weight);
  if (remaining === null && initial !== null && used !== null) remaining = initial - used;
  if (remaining !== null) remaining = Math.max(0, remaining);

  const usedPct = ssNum((sib("used_percentage") || {}).state) ?? ssNum(a.used_percentage);
  let pct = null;
  if (usedPct !== null) pct = 100 - usedPct;
  else if (remaining !== null && initial) pct = (remaining / initial) * 100;
  if (pct !== null) pct = Math.min(100, Math.max(0, pct));

  let location = ssOk(a.location) ? String(a.location).trim() : null;
  if (!location) {
    const s = sib("location") || sib("location", "select");
    location = s ? String(s.state).trim() : "";
  }
  const archived = a.archived === true || String(a.archived).toLowerCase() === "true";

  const family = ssFamily(colors);
  const hsl = colors.length ? ssHsl(colors[0].hex) : [999, 0, 0];
  return { entity: entityId, id, name, material, vendor, colors, direction, family, hsl, initial, remaining, pct, location, archived };
}

function ssFmt(hass) {
  const loc = ssLocale(hass);
  let g, kg, pc;
  try {
    g = new Intl.NumberFormat(loc, { style: "unit", unit: "gram", maximumFractionDigits: 0 });
    kg = new Intl.NumberFormat(loc, { style: "unit", unit: "kilogram", maximumFractionDigits: 1 });
    pc = new Intl.NumberFormat(loc, { style: "percent", maximumFractionDigits: 0 });
  } catch (e) {
    g = { format: (n) => `${Math.round(n)} g` };
    kg = { format: (n) => `${Math.round(n * 10) / 10} kg` };
    pc = { format: (n) => `${Math.round(n * 100)}%` };
  }
  return {
    grams: (n) => g.format(Math.round(n)),
    weight: (n) => (n >= 1000 ? kg.format(n / 1000) : g.format(Math.round(n))),
    pct: (n) => pc.format(n / 100),
  };
}

// ── Drawing ──────────────────────────────────────────────────────────────────

const SS_CORE = 13;   // filament starts at the hub barrel
const SS_FULL = 41;   // and reaches the flange rim when the spool is full

function ssPolar(r, deg) {
  const a = (deg - 90) * Math.PI / 180;
  return [Math.round(r * Math.cos(a) * 100) / 100, Math.round(r * Math.sin(a) * 100) / 100];
}

/** Filament between two radii, as one sector of a ring (whole ring if span is 360). */
function ssBand(r0, r1, a0, span, color) {
  const rnd = (n) => Math.round(n * 100) / 100;
  const r = rnd((r0 + r1) / 2);
  const paint = `fill="none" stroke="${color.hex}" stroke-width="${rnd(r1 - r0)}"`
    + (color.alpha < 1 ? ` stroke-opacity="${color.alpha}"` : "");
  if (span >= 360) return `<circle r="${r}" ${paint}/>`;
  const [x0, y0] = ssPolar(r, a0);
  const [x1, y1] = ssPolar(r, a0 + span);
  return `<path d="M${x0} ${y0}A${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${x1} ${y1}" ${paint}/>`;
}

/**
 * One spool, front view: flange rim and spokes, hub, and the filament wound
 * between hub and rim, as thick as what is left. Multi-colour filaments are
 * split in sectors (coaxial) or in concentric bands (longitudinal).
 */
function ssSpoolSvg(sp) {
  const colors = sp.colors.length ? sp.colors : [{ hex: "#9E9E9E", alpha: 1 }];
  const pct = sp.pct === null ? 100 : sp.pct;
  let outer = SS_CORE + (SS_FULL - SS_CORE) * pct / 100;
  if (pct > 0 && outer - SS_CORE < 1.5) outer = SS_CORE + 1.5;
  const parts = [];
  if (pct > 0) {
    if (colors.length > 1 && sp.direction === "longitudinal") {
      const step = (outer - SS_CORE) / colors.length;
      colors.forEach((c, i) => parts.push(ssBand(SS_CORE + i * step, SS_CORE + (i + 1) * step, 0, 360, c)));
    } else if (colors.length > 1) {
      const span = 360 / colors.length;
      colors.forEach((c, i) => parts.push(ssBand(SS_CORE, outer, i * span, span + 0.6, c)));
    } else {
      parts.push(ssBand(SS_CORE, outer, 0, 360, colors[0]));
    }
    // Winding lines, so a full spool reads as wound filament and not a disc.
    for (let r = SS_CORE + 3; r < outer - 0.8; r += 3) {
      parts.push(`<circle r="${Math.round(r * 100) / 100}" class="wind"/>`);
    }
    // Shading gives the wound filament some volume, which also tells a white
    // spool apart from the empty well behind it.
    parts.push(`<circle r="${Math.round(outer * 100) / 100}" fill="url(#ss-shade)"/>`);
    // Very light (white, natural) and very dark filaments get an outline, so
    // they stay visible on the empty spool in both themes.
    const lums = colors.map((c) => ssLuminance(c.hex));
    if (lums.some((l) => l > 0.6) || lums.some((l) => l < 0.03)) {
      parts.push(`<circle r="${Math.round(outer * 100) / 100}" class="edge"/>`);
    }
  }
  const spokes = [0, 90, 180, 270].map((d) => {
    const [x0, y0] = ssPolar(8, d);
    const [x1, y1] = ssPolar(43, d);
    return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
  }).join("");
  return `<svg class="reel" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">`
    + `<defs><radialGradient id="ss-shade" gradientUnits="userSpaceOnUse" cx="-12" cy="-14" r="58">`
    + `<stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>`
    + `<stop offset=".75" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>`
    + `</radialGradient></defs>`
    + `<circle r="45" class="well"/>`
    + parts.join("")
    + `<g class="frame"><circle r="45.5" class="rim"/>${spokes}<circle r="${SS_CORE}" class="barrel"/></g>`
    + `<circle r="4" class="hole"/>`
    + `</svg>`;
}

// ── Card ─────────────────────────────────────────────────────────────────────

const SS_STYLE = `
:host { display: block; }
ha-card { padding: 14px 14px 12px; }
.head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin: 0 2px 6px; }
.title { font-size: var(--ha-card-header-font-size, 1.25rem); font-weight: 500; color: var(--primary-text-color); }
.sum { font-size: .85rem; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
.alert { font-size: .8rem; font-weight: 500; color: var(--error-color); border: 1px solid var(--error-color); border-radius: 999px; padding: 0 8px; }
.filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 2px 8px; }
.chip { font: inherit; font-size: .78rem; cursor: pointer; padding: 2px 10px; border-radius: 999px; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
.chip span { color: var(--secondary-text-color); }
.chip.on { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
.chip.on span { color: inherit; opacity: .8; }
.section { padding: 8px 0 4px; border-top: 1px solid var(--divider-color); }
.head + .section { border-top: none; }
.section.dim { border: 1px dashed var(--divider-color); border-radius: 12px; padding: 8px 8px 4px; margin-top: 10px; opacity: .6; }
.shead { display: flex; align-items: baseline; gap: 8px; margin: 0 2px 6px; font-size: .8rem; color: var(--secondary-text-color); }
.loc { font-weight: 600; color: var(--primary-text-color); background: var(--secondary-background-color); border-radius: 999px; padding: 1px 9px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px 4px; }
.spool { display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; padding: 6px 4px; border-radius: 10px; cursor: pointer; outline: none; }
.spool:hover { background: var(--secondary-background-color); }
.spool:focus-visible { box-shadow: 0 0 0 2px var(--primary-color); }
.reel { width: 64px; height: 64px; display: block; }
.well { fill: var(--secondary-background-color); }
.frame { stroke: var(--primary-text-color); fill: none; opacity: .85; }
.rim { stroke-width: 6; }
.frame line { stroke-width: 5; stroke-linecap: round; }
.barrel { fill: var(--primary-text-color); stroke: none; }
.hole { fill: var(--card-background-color, var(--ha-card-background, #fff)); }
.wind { fill: none; stroke: #000; stroke-opacity: .09; stroke-width: .6; }
.edge { fill: none; stroke: var(--secondary-text-color); stroke-opacity: .8; stroke-width: 1; }
.name { margin-top: 4px; font-size: .85rem; font-weight: 500; line-height: 1.2; color: var(--primary-text-color); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.meta { font-size: .72rem; color: var(--secondary-text-color); max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.amount { font-size: .75rem; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
.amount b { font-weight: 600; color: var(--primary-text-color); }
.spool.low .amount b { color: var(--error-color); }
.tag { margin-top: 2px; font-size: .68rem; color: var(--secondary-text-color); border: 1px solid var(--divider-color); border-radius: 999px; padding: 0 6px; }
.empty { padding: 8px 2px; font-size: .9rem; color: var(--secondary-text-color); }
.compact .grid { grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 2px; }
.compact .reel { width: 44px; height: 44px; }
.compact .name { font-size: .76rem; margin-top: 2px; }
.compact .meta { font-size: .66rem; }
.compact .amount { font-size: .68rem; }
`;

class SpoolShelfCard extends HTMLElement {
  static getConfigElement() { return document.createElement(`${SS_TAG}-editor`); }
  static getStubConfig() { return { low_threshold: SS_DEFAULT_LOW }; }

  setConfig(config) {
    if (!config || typeof config !== "object") throw new Error("Invalid configuration");
    // Lovelace hands a frozen object: everything computed lives on this._cfg.
    this._cfg = ssNormConfig(config);
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => this._onActivate(ev));
      this.shadowRoot.addEventListener("keydown", (ev) => this._onKey(ev));
    }
    this._dirty = true;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._cfg) return;
    if (this.shouldUpdate(hass)) this._render();
  }

  get hass() { return this._hass; }

  /** The spool sensors shown: configured, or every sensor.spoolman_spool_<n>. */
  _mains(hass) {
    if (this._cfg.entities.length) return this._cfg.entities;
    return Object.keys(hass.states)
      .filter((e) => e.startsWith("sensor.spoolman_spool_") && SS_SPOOL_RE.test(e))
      .sort((a, b) => parseInt(a.slice(22), 10) - parseInt(b.slice(22), 10));
  }

  _tracked(hass) {
    const ids = [];
    for (const e of this._mains(hass)) {
      ids.push(e);
      const m = SS_SPOOL_RE.exec(e);
      if (m) {
        for (const s of SS_SIBLINGS) ids.push(`sensor.spoolman_spool_${m[1]}_${s}`);
        ids.push(`select.spoolman_spool_${m[1]}_location`);
      }
    }
    return ids;
  }

  /** True when a followed Spoolman entity, the spool list or the language changed. */
  shouldUpdate(hass) {
    if (this._dirty || !this._seen) return true;
    const ids = this._tracked(hass);
    if (ids.join("|") + "#" + ssLocale(hass) !== this._seenKey) return true;
    return ids.some((e) => hass.states[e] !== this._seen.get(e));
  }

  _remember(hass) {
    const ids = this._tracked(hass);
    this._seenKey = ids.join("|") + "#" + ssLocale(hass);
    this._seen = new Map(ids.map((e) => [e, hass.states[e]]));
    this._dirty = false;
  }

  /** All spools shown, before the material filter. */
  _spoolsAll() {
    const hass = this._hass, c = this._cfg;
    return this._mains(hass)
      .map((e) => ssReadSpool(hass, e))
      .filter(Boolean)
      .filter((s) => c.show_archived || !s.archived);
  }

  /**
   * Sections in display order, each with its spools sorted. Spools in a dimmed
   * location stay under that location, at the end, whatever the grouping.
   */
  _model(spools) {
    const hass = this._hass, c = this._cfg, t = SS_T[ssLang(hass)];
    const coll = new Intl.Collator(ssLocale(hass), { numeric: true, sensitivity: "base" });
    const byName = (a, b) => coll.compare(a.name, b.name);
    const byColor = (a, b) => (SS_FAMILIES.indexOf(a.family) - SS_FAMILIES.indexOf(b.family))
      || (a.hsl[0] - b.hsl[0]) || (b.hsl[2] - a.hsl[2]);
    const sorters = {
      name: byName,
      remaining: (a, b) => ((a.remaining ?? Infinity) - (b.remaining ?? Infinity)) || byName(a, b),
      material: (a, b) => coll.compare(a.material || "", b.material || "") || byName(a, b),
      color: (a, b) => byColor(a, b) || byName(a, b),
    };
    const dimIndex = new Map(c.dimmed_locations.map((l, i) => [ssFold(l), i]));
    const orderIndex = new Map(c.location_order.map((l, i) => [ssFold(l), i]));
    const keyOf = {
      location: (s) => [ssFold(s.location), s.location || t.no_location],
      material: (s) => [ssFold(s.material), s.material || t.no_material],
      vendor: (s) => [ssFold(s.vendor), s.vendor || t.no_vendor],
      color: (s) => [s.family, t.families[s.family]],
    };
    const groups = new Map();
    for (const s of spools) {
      const dim = dimIndex.has(ssFold(s.location));
      const [k, label] = dim ? keyOf.location(s) : keyOf[c.group_by](s);
      const key = (dim ? "dim:" : "") + k;
      if (!groups.has(key)) groups.set(key, { key: k, label, dim, spools: [] });
      groups.get(key).spools.push(s);
    }
    const sections = [...groups.values()];
    for (const sec of sections) sec.spools.sort(sorters[c.sort]);
    const rank = (sec) => {
      if (c.group_by === "color") return SS_FAMILIES.indexOf(sec.key);
      if (c.group_by === "location" && orderIndex.has(sec.key)) return orderIndex.get(sec.key) - 1e6;
      return 0;
    };
    sections.sort((a, b) => {
      if (a.dim !== b.dim) return a.dim ? 1 : -1;
      if (a.dim) return dimIndex.get(a.key) - dimIndex.get(b.key);
      const ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (!a.key !== !b.key) return a.key ? -1 : 1; // unknown last
      return coll.compare(a.label, b.label);
    });
    return sections;
  }

  _tile(sp, dim, fmt, t) {
    const low = !dim && sp.remaining !== null && sp.remaining < this._cfg.low_threshold;
    const meta = [sp.vendor, sp.material].filter(Boolean).join(" · ");
    const weight = sp.remaining === null ? "" : `<b>${ssEsc(fmt.grams(sp.remaining))}</b>`;
    const pct = !dim && sp.pct !== null ? ssEsc(fmt.pct(sp.pct)) : "";
    const amount = [weight, pct].filter(Boolean).join(" · ");
    const label = [sp.vendor, sp.name, sp.material].filter(Boolean).join(" ");
    return `<div class="spool${low ? " low" : ""}" role="button" tabindex="0" data-action="open" data-value="${ssEsc(sp.entity)}" title="${ssEsc(label)}">`
      + ssSpoolSvg(sp)
      + `<div class="name">${ssEsc(sp.name)}</div>`
      + (meta ? `<div class="meta">${ssEsc(meta)}</div>` : "")
      + (amount ? `<div class="amount">${amount}</div>` : "")
      + (sp.archived ? `<div class="tag">${ssEsc(t.archived)}</div>` : "")
      + `</div>`;
  }

  _render() {
    if (!this._hass || !this._cfg || !this.shadowRoot) return;
    const c = this._cfg, t = SS_T[ssLang(this._hass)], fmt = ssFmt(this._hass);
    const all = this._spoolsAll();
    // Filter buttons list the materials of the spools in stock (not dimmed).
    const dimSet = new Set(c.dimmed_locations.map(ssFold));
    const materials = new Map();
    for (const s of all) {
      if (dimSet.has(ssFold(s.location)) || !s.material) continue;
      const k = ssFold(s.material);
      if (!materials.has(k)) materials.set(k, { label: s.material, n: 0 });
      materials.get(k).n++;
    }
    if (this._filter && !materials.has(this._filter)) this._filter = null;
    const shown = this._filter ? all.filter((s) => ssFold(s.material) === this._filter) : all;
    const sections = this._model(shown);
    this._spools = new Map();
    let count = 0, total = 0, low = 0;
    for (const sec of sections) {
      for (const s of sec.spools) {
        this._spools.set(s.entity, s);
        if (sec.dim) continue;
        count++;
        total += s.remaining || 0;
        if (s.remaining !== null && s.remaining < c.low_threshold) low++;
      }
    }
    const title = c.title === undefined ? t.title : c.title;
    const head = `<div class="head">`
      + (title ? `<span class="title">${ssEsc(title)}</span>` : "")
      + `<span class="sum">${ssEsc(t.spools(count))} · ${ssEsc(fmt.weight(total))}</span>`
      + (low ? `<span class="alert">${ssEsc(t.low(low, fmt.grams(c.low_threshold)))}</span>` : "")
      + `</div>`;
    const coll = new Intl.Collator(ssLocale(this._hass), { numeric: true, sensitivity: "base" });
    const chips = c.show_filters && materials.size > 1
      ? `<div class="filters">`
        + `<button class="chip${this._filter ? "" : " on"}" data-action="filter" data-value="">${ssEsc(t.all)}</button>`
        + [...materials.entries()].sort((a, b) => coll.compare(a[1].label, b[1].label))
          .map(([k, m]) => `<button class="chip${this._filter === k ? " on" : ""}" data-action="filter" data-value="${ssEsc(k)}">${ssEsc(m.label)} <span>${m.n}</span></button>`).join("")
        + `</div>`
      : "";
    const body = sections.length
      ? sections.map((sec) => {
        const w = sec.spools.reduce((n, s) => n + (s.remaining || 0), 0);
        return `<div class="section${sec.dim ? " dim" : ""}">`
          + `<div class="shead"><span class="loc">${ssEsc(sec.label)}</span>`
          + `<span>${sec.spools.length} · ${ssEsc(fmt.weight(w))}</span></div>`
          + `<div class="grid">${sec.spools.map((s) => this._tile(s, sec.dim, fmt, t)).join("")}</div>`
          + `</div>`;
      }).join("")
      : `<div class="empty">${ssEsc(t.empty)}</div>`;
    this.shadowRoot.innerHTML = `<style>${SS_STYLE}</style>`
      + `<ha-card class="${c.compact ? "compact" : ""}">${head}${chips}${body}</ha-card>`;
    this._remember(this._hass);
  }

  /** The innermost element of the event path carrying a data-action. */
  _actionOf(ev) {
    const path = ev.composedPath ? ev.composedPath() : [];
    return path.find((n) => n && n.getAttribute && n.getAttribute("data-action")) || null;
  }

  _onActivate(ev) {
    const el = this._actionOf(ev);
    if (!el) return;
    const action = el.getAttribute("data-action");
    const value = el.getAttribute("data-value") || "";
    if (action === "open") this._tap(value);
    else if (action === "filter") this._setFilter(value);
  }

  _onKey(ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const el = this._actionOf(ev);
    if (!el || (el.tagName && el.tagName.toUpperCase() === "BUTTON")) return; // buttons click by themselves
    ev.preventDefault();
    this._onActivate(ev);
  }

  _setFilter(value) {
    this._filter = value && this._filter !== value ? value : null;
    this._dirty = true;
    this._render();
  }

  _tap(entityId) {
    this._open(entityId);
  }

  /** The spool page in Spoolman when its URL is set, otherwise the more-info dialog. */
  _open(entityId) {
    const sp = this._spools && this._spools.get(entityId);
    if (!sp) return;
    if (this._cfg.spoolman_url && sp.id !== null) {
      window.open(`${this._cfg.spoolman_url}/spool/show/${sp.id}`, "_blank", "noopener");
      return;
    }
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId: sp.entity }, bubbles: true, composed: true,
    }));
  }

  getCardSize() {
    if (!this._hass || !this._cfg) return 3;
    const sections = this._model(this._spoolsAll());
    const per = this._cfg.compact ? 6 : 4;
    const rows = sections.reduce((n, s) => n + 0.5 + Math.ceil(s.spools.length / per) * (this._cfg.compact ? 2 : 3), 1);
    return Math.max(2, Math.ceil(rows));
  }

  getGridOptions() {
    return { columns: 12, min_columns: 4, rows: "auto" };
  }
}

function ssList(v) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === "string" && v.trim()) return [v.trim()];
  return [];
}

/** A working copy of the configuration with every default filled in. */
function ssNormConfig(c) {
  const low = ssNum(c.low_threshold);
  return {
    title: typeof c.title === "string" ? c.title : undefined,
    low_threshold: low === null ? SS_DEFAULT_LOW : low,
    dimmed_locations: c.dimmed_locations === undefined ? SS_DEFAULT_DIMMED.slice() : ssList(c.dimmed_locations),
    location_order: ssList(c.location_order),
    sort: SS_SORTS.includes(c.sort) ? c.sort : "name",
    group_by: SS_GROUPS.includes(c.group_by) ? c.group_by : "location",
    show_filters: c.show_filters === true,
    show_archived: c.show_archived === true,
    spoolman_url: ssOk(c.spoolman_url) ? String(c.spoolman_url).trim().replace(/\/+$/, "") : "",
    entities: (Array.isArray(c.entities) ? c.entities : [])
      .map((e) => (typeof e === "string" ? e : e && e.entity))
      .filter((e) => typeof e === "string" && e.trim())
      .map((e) => e.trim()),
    compact: c.compact === true,
  };
}

// ── Editor ───────────────────────────────────────────────────────────────────

function ssStable(v) {
  if (Array.isArray(v)) return `[${v.map(ssStable).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + ssStable(v[k])).join(",")}}`;
  return JSON.stringify(v);
}

class SpoolShelfCardEditor extends HTMLElement {
  setConfig(config) {
    // Home Assistant echoes every config-changed back here: skip the echo.
    if (this._config && ssStable(config) === ssStable(this._config)) return;
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  _spoolOptions() {
    const states = this._hass.states;
    const found = Object.keys(states).filter((e) => SS_SPOOL_RE.test(e));
    const ids = Array.from(new Set([...ssNormConfig(this._config).entities, ...found]));
    return ids.map((e) => {
      const sp = states[e] ? ssReadSpool(this._hass, e) : null;
      const label = sp ? [sp.vendor, sp.name, sp.material].filter(Boolean).join(" ") : e;
      return { value: e, label: `${label} (${e.replace("sensor.", "")})` };
    });
  }

  _locationOptions() {
    const states = this._hass.states;
    const c = ssNormConfig(this._config);
    const locs = new Set([...c.location_order, ...c.dimmed_locations]);
    for (const e of Object.keys(states)) {
      if (!SS_SPOOL_RE.test(e)) continue;
      const sp = ssReadSpool(this._hass, e);
      if (sp && sp.location) locs.add(sp.location);
    }
    return [...locs].sort((a, b) => a.localeCompare(b)).map((l) => ({ value: l, label: l }));
  }

  _render() {
    if (!this._hass || !this._config) return;
    const t = SS_T[ssLang(this._hass)];
    const c = ssNormConfig(this._config);
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => s.label || s.name;
      this._form.addEventListener("value-changed", (ev) => this._changed(ev.detail.value));
      this.appendChild(this._form);
    }
    const locations = this._locationOptions();
    this._form.hass = this._hass;
    this._form.data = {
      title: c.title === undefined ? "" : c.title,
      low_threshold: c.low_threshold,
      sort: c.sort,
      group_by: c.group_by,
      show_filters: c.show_filters,
      compact: c.compact,
      show_archived: c.show_archived,
      spoolman_url: c.spoolman_url,
      location_order: c.location_order,
      dimmed_locations: c.dimmed_locations,
      entities: c.entities,
    };
    this._form.schema = [
      { name: "title", label: t.e_title, selector: { text: {} } },
      { name: "low_threshold", label: t.e_low, selector: { number: { mode: "box", min: 0, step: 10, unit_of_measurement: "g" } } },
      { name: "sort", label: t.e_sort, selector: { select: { mode: "dropdown", options: [
        { value: "name", label: t.sort_name },
        { value: "remaining", label: t.sort_remaining },
        { value: "material", label: t.sort_material },
        { value: "color", label: t.sort_color },
      ] } } },
      { name: "group_by", label: t.e_group, selector: { select: { mode: "dropdown", options: SS_GROUPS.map((g) => ({ value: g, label: t["group_" + g] })) } } },
      { name: "show_filters", label: t.e_filters, selector: { boolean: {} } },
      { name: "compact", label: t.e_compact, selector: { boolean: {} } },
      { name: "show_archived", label: t.e_archived, selector: { boolean: {} } },
      { name: "spoolman_url", label: t.e_url, selector: { text: { type: "url" } } },
      { name: "location_order", label: t.e_order, selector: { select: { multiple: true, reorder: true, options: locations } } },
      { name: "dimmed_locations", label: t.e_dimmed, selector: { select: { multiple: true, custom_value: true, options: locations } } },
      { name: "entities", label: t.e_entities, selector: { select: { multiple: true, reorder: true, options: this._spoolOptions() } } },
    ];
  }

  /** Writes only what differs from the defaults, so the YAML stays short. */
  _changed(v) {
    const next = { ...this._config };
    const put = (k, val, keep) => { if (keep) next[k] = val; else delete next[k]; };
    const title = typeof v.title === "string" ? v.title.trim() : "";
    put("title", title, title !== "");
    const low = ssNum(v.low_threshold);
    put("low_threshold", low, low !== null && low !== SS_DEFAULT_LOW);
    put("sort", v.sort, SS_SORTS.includes(v.sort) && v.sort !== "name");
    put("group_by", v.group_by, SS_GROUPS.includes(v.group_by) && v.group_by !== "location");
    put("show_filters", true, v.show_filters === true);
    put("compact", true, v.compact === true);
    put("show_archived", true, v.show_archived === true);
    const url = typeof v.spoolman_url === "string" ? v.spoolman_url.trim() : "";
    put("spoolman_url", url, url !== "");
    const order = ssList(v.location_order);
    put("location_order", order, order.length > 0);
    const dimmed = ssList(v.dimmed_locations);
    put("dimmed_locations", dimmed, ssStable(dimmed) !== ssStable(SS_DEFAULT_DIMMED));
    const ents = ssList(v.entities);
    put("entities", ents, ents.length > 0);
    if (ssStable(next) === ssStable(this._config)) return;
    this._config = next;
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: next }, bubbles: true, composed: true,
    }));
  }
}

customElements.define(SS_TAG, SpoolShelfCard);
customElements.define(`${SS_TAG}-editor`, SpoolShelfCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: SS_TAG,
  name: "Spool Shelf Card",
  description: "Spoolman spools drawn in their filament colour with the amount left, grouped by location.",
  preview: true,
  documentationURL: "https://github.com/ADNPolymerase/ha-spool-shelf-card",
});
