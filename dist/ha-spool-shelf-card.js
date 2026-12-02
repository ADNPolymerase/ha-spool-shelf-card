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
const CARD_VERSION = "0.6.2";
const SS_TAG = "ha-spool-shelf-card";

console.info(
  "%c SPOOL-SHELF-CARD %c v" + CARD_VERSION + " ",
  "color:white;background:#5c6bc0;font-weight:700;",
  "color:#5c6bc0;background:white;font-weight:700;"
);

const SS_SPOOL_RE = /^sensor\.spoolman_spool_(\d+)$/;
const SS_SORTS = ["name", "remaining", "material", "color"];
const SS_GROUPS = ["location", "material", "color", "vendor"];
const SS_TAPS = ["menu", "spoolman", "more-info"];
const SS_WARM = 30; // °C above which the dryer is shown as heating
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
    move_to: "Move to",
    put_back: (l) => `Back to ${l}`,
    swap_spool: (slot) => `Put another spool in ${slot}`,
    other_location: "Other location",
    move: "Move",
    weight_left: "Weight left",
    save: "Save",
    archive: "Archive",
    confirm: "Confirm archiving",
    unarchive: "Unarchive",
    open_spoolman: "Open in Spoolman",
    details: "Details",
    close: "Close",
    free: "Free",
    put_in_dryer: "Put a spool in the dryer",
    nothing_to_dry: "No spool to put in the dryer.",
    no_spool: "No spool available.",
    since: (d) => `for ${d}`,
    no_id: "This spool has no Spoolman ID: it can only be opened.",
    failed: "Spoolman refused the change",
    e_tap: "Tap on a spool",
    tap_menu: "Menu (move, weight, archive)",
    tap_spoolman: "Open in Spoolman",
    "tap_more-info": "Home Assistant details",
    e_dryer: "Dryer",
    e_dryer_location: "Dryer location (a Spoolman location)",
    e_dryer_name: "Name shown",
    e_dryer_temp: "Temperature sensor",
    e_dryer_hum: "Humidity sensor",
    e_dryer_cap: "Spools it holds",
    e_dryer_since: "Spoolman extra field holding the drying start (optional)",
    printer_offline: "Printer offline",
    canvas_off: "CANVAS not connected",
    unit_off: "Not connected",
    slot_empty: "Empty",
    printing: "Printing",
    not_in_spoolman: "Not assigned in Spoolman",
    loaded_in: (slot) => `Probably in ${slot}: tap to assign it`,
    mismatch: "The printer reports another filament",
    which_spool: (slot) => `Which spool is in ${slot}?`,
    match: "matches",
    reported: (txt) => `Printer: ${txt}`,
    e_printer: "Printer (Elegoo CANVAS, Bambu Lab AMS)",
    e_printer_prefix: "Entity prefix found (CANVAS or AMS)",
    e_printer_slots: "Or the slot entities, in order",
    e_printer_layout: "Slot layout",
    layout_row: "In a row (AMS)",
    layout_canvas: "2 x 2 like the CANVAS (A1 A4 over A2 A3)",
    e_printer_active: "Active slot sensor (optional)",
    e_printer_connected: "Connection sensor of the unit (optional)",
    e_printer_name: "Name shown",
    e_printer_loc: "Location prefix in Spoolman (default CANVAS or AMS: CANVAS A1, AMS B2...)",
    e_printer_storage: "Where a spool goes back when another one takes its slot (optional)",
    e_printer_previous: "Spoolman extra field noting where a spool was before its slot (optional)",
    all: "All",
    no_material: "No material",
    no_vendor: "No vendor",
    families: {
      white: "White and beige", grey: "Grey", black: "Black", red: "Red", pink: "Pink",
      orange: "Orange", brown: "Brown and wood", yellow: "Yellow", green: "Green",
      blue: "Blue", purple: "Purple", multi: "Multi-colour", none: "No colour",
    },
    e_compact: "Compact tiles",
    e_view: "Spool drawing",
    view_front: "Front",
    view_three_quarter: "Three-quarter",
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
    move_to: "Déplacer vers",
    put_back: (l) => `Remettre : ${l}`,
    swap_spool: (slot) => `Mettre une autre bobine en ${slot}`,
    other_location: "Autre emplacement",
    move: "Déplacer",
    weight_left: "Poids restant",
    save: "Enregistrer",
    archive: "Archiver",
    confirm: "Confirmer l'archivage",
    unarchive: "Désarchiver",
    open_spoolman: "Ouvrir dans Spoolman",
    details: "Détails",
    close: "Fermer",
    free: "Libre",
    put_in_dryer: "Mettre une bobine au séchoir",
    nothing_to_dry: "Aucune bobine à mettre au séchoir.",
    no_spool: "Aucune bobine disponible.",
    since: (d) => `depuis ${d}`,
    no_id: "Cette bobine n'a pas d'identifiant Spoolman : elle peut seulement être ouverte.",
    failed: "Spoolman a refusé la modification",
    e_tap: "Appui sur une bobine",
    tap_menu: "Menu (déplacer, poids, archiver)",
    tap_spoolman: "Ouvrir dans Spoolman",
    "tap_more-info": "Fiche Home Assistant",
    e_dryer: "Séchoir",
    e_dryer_location: "Emplacement du séchoir (un emplacement Spoolman)",
    e_dryer_name: "Nom affiché",
    e_dryer_temp: "Capteur de température",
    e_dryer_hum: "Capteur d'humidité",
    e_dryer_cap: "Nombre de bobines qu'il contient",
    e_dryer_since: "Champ extra Spoolman du début de séchage (facultatif)",
    printer_offline: "Imprimante hors ligne",
    canvas_off: "CANVAS non connecté",
    unit_off: "Non connecté",
    slot_empty: "Vide",
    printing: "En cours",
    not_in_spoolman: "Non associée dans Spoolman",
    loaded_in: (slot) => `Sans doute en ${slot} : appuyer pour l'y associer`,
    mismatch: "L'imprimante annonce un autre filament",
    which_spool: (slot) => `Quelle bobine est en ${slot} ?`,
    match: "correspond",
    reported: (txt) => `Imprimante : ${txt}`,
    e_printer: "Imprimante (CANVAS Elegoo, AMS Bambu Lab)",
    e_printer_prefix: "Préfixe d'entités trouvé (CANVAS ou AMS)",
    e_printer_slots: "Ou les entités des emplacements, dans l'ordre",
    e_printer_layout: "Disposition des emplacements",
    layout_row: "En ligne (AMS)",
    layout_canvas: "2 x 2 comme le CANVAS (A1 A4 au-dessus de A2 A3)",
    e_printer_active: "Capteur de l'emplacement actif (facultatif)",
    e_printer_connected: "Capteur de connexion de l'unité (facultatif)",
    e_printer_name: "Nom affiché",
    e_printer_loc: "Préfixe d'emplacement dans Spoolman (par défaut CANVAS ou AMS : CANVAS A1, AMS B2...)",
    e_printer_storage: "Où retourne une bobine quand une autre prend sa place (facultatif)",
    e_printer_previous: "Champ extra Spoolman qui note où était une bobine avant sa case (facultatif)",
    all: "Toutes",
    no_material: "Matière inconnue",
    no_vendor: "Fabricant inconnu",
    families: {
      white: "Blancs et beiges", grey: "Gris", black: "Noirs", red: "Rouges", pink: "Roses",
      orange: "Oranges", brown: "Marrons et bois", yellow: "Jaunes", green: "Verts",
      blue: "Bleus", purple: "Violets", multi: "Multicolores", none: "Sans couleur",
    },
    e_compact: "Tuiles compactes",
    e_view: "Dessin des bobines",
    view_front: "De face",
    view_three_quarter: "Vue 3/4",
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

  // Spoolman extra fields, flattened by the integration as extra_<key>.
  const extra = {};
  for (const k of Object.keys(a)) if (k.startsWith("extra_")) extra[k.slice(6)] = a[k];
  const family = ssFamily(colors);
  const hsl = colors.length ? ssHsl(colors[0].hex) : [999, 0, 0];
  return { entity: entityId, id, name, material, vendor, colors, direction, family, hsl, initial, remaining, pct, location, archived, extra };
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

/** "3 h", "45 min", "2 d" in the user's language. */
function ssDuration(ms, hass) {
  const loc = ssLocale(hass);
  const min = Math.max(0, Math.round(ms / 60000));
  const [n, unit] = min < 60 ? [min, "minute"] : min < 48 * 60 ? [Math.floor(min / 60), "hour"] : [Math.floor(min / 1440), "day"];
  try { return new Intl.NumberFormat(loc, { style: "unit", unit, unitDisplay: "short" }).format(n); }
  catch (e) { return `${n} ${unit[0]}`; }
}

/** A sensor value with its unit, or null. */
function ssReading(hass, entityId, digits) {
  const st = entityId && hass.states[entityId];
  if (!st || ssNum(st.state) === null) return null;
  const n = ssNum(st.state);
  const unit = (st.attributes && st.attributes.unit_of_measurement) || "";
  const txt = new Intl.NumberFormat(ssLocale(hass), { maximumFractionDigits: digits }).format(n);
  return { value: n, text: unit === "%" ? `${txt} %` : `${txt} ${unit}`.trim() };
}

/**
 * One slot of a filament unit, read from its entity. Elegoo's CANVAS gives a
 * sensor whose state is the colour, with siblings for the type (_a<n>_attributes)
 * and the preset name (_a<n>_name). Bambu Lab's AMS gives one sensor per tray
 * whose state is the filament name and whose attributes hold color, cols,
 * type, empty, active and remain.
 */
function ssReadSlot(hass, entityId, index) {
  const st = hass.states[entityId];
  const a = (st && st.attributes) || {};
  const raw = st && ssOk(st.state) ? String(st.state).trim() : "";
  const isHex = /^#?[0-9a-f]{6}([0-9a-f]{2})?$/i.test(raw);
  const visible = (c) => (c && c.alpha > 0 ? c : null); // Bambu reports an empty tray as #00000000
  let colors = Array.isArray(a.cols) && a.cols.length > 1 ? a.cols.map(ssColor).map(visible).filter(Boolean) : [];
  if (!colors.length) {
    const one = visible(isHex ? ssColor(raw) : ssColor(a.color ?? a.filament_color_hex ?? a.color_hex));
    if (one) colors = [one];
  }
  let type = ssOk(a.type) ? String(a.type).trim() : null;
  let name = ssOk(a.name) ? String(a.name).trim() : (!isHex && raw ? raw : null);
  let brand = ssOk(a.brand) ? String(a.brand).trim() : null;
  const m = /^sensor\.(.+)_a(\d+)_color$/.exec(entityId);
  if (m) {
    const att = hass.states[`sensor.${m[1]}_a${m[2]}_attributes`];
    const nm = hass.states[`sensor.${m[1]}_a${m[2]}_name`];
    if (att && ssOk(att.state)) type = String(att.state).trim();
    if (att && att.attributes && ssOk(att.attributes.brand)) brand = String(att.attributes.brand).trim();
    if (nm && ssOk(nm.state)) name = String(nm.state).trim();
  }
  const empty = a.empty === true || (!colors.length && !type);
  const remain = ssNum(a.remain);
  return {
    n: index + 1, entity: entityId, colors, color: colors[0] || null, type, name, brand,
    loaded: !empty, attrActive: !empty && (a.active === true || a.in_use === true),
    remain: remain !== null && remain >= 0 ? remain : null, known: !!st && ssOk(st.state),
  };
}

/** How far a spool is from what a slot reports: lower is closer. */
function ssMatch(slot, sp) {
  const a = ssFold(slot.type), b = ssFold(sp.material);
  const typeGap = !a || !b ? 1 : a === b ? 0 : (a.startsWith(b) || b.startsWith(a)) ? 0.5 : 3;
  let colorGap = 1;
  if (slot.color && sp.colors.length) {
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const p = rgb(slot.color.hex), q = rgb(sp.colors[0].hex);
    colorGap = Math.sqrt(p.reduce((n, v, i) => n + (v - q[i]) ** 2, 0)) / 441.7;
  }
  return { score: typeGap + colorGap * 2, good: typeGap <= 0.5 && colorGap < 0.2 };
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

const SS_VIEWS = ["front", "three_quarter"];
const SS_K = 0.52;  // three-quarter view: flanges seen as ellipses this narrow
const SS_DX = 15;  // and this far from the middle of the spool
let ssUid = 0;

/**
 * One spool: flange rim and spokes, hub, and the filament wound between hub
 * and rim, as thick as what is left. Multi-colour filaments are split in
 * sectors (coaxial) or in concentric bands (longitudinal).
 *
 * "front" looks at the spool face on. "three_quarter" turns it: the back
 * flange, the wound filament seen from the side, then the front flange,
 * which is the front view squeezed horizontally.
 */
function ssSpoolSvg(sp, view, opts = {}) {
  const colors = sp.colors.length ? sp.colors : [{ hex: "#9E9E9E", alpha: 1 }];
  const pct = sp.pct === null ? 100 : sp.pct;
  const rnd = (n) => Math.round(n * 100) / 100;
  let outer = SS_CORE + (SS_FULL - SS_CORE) * pct / 100;
  if (pct > 0 && outer - SS_CORE < 1.5) outer = SS_CORE + 1.5;
  const lums = colors.map((c) => ssLuminance(c.hex));
  const needsEdge = lums.some((l) => l > 0.6) || lums.some((l) => l < 0.03);
  const face = [];
  if (pct > 0) {
    if (colors.length > 1 && sp.direction === "longitudinal") {
      const step = (outer - SS_CORE) / colors.length;
      colors.forEach((c, i) => face.push(ssBand(SS_CORE + i * step, SS_CORE + (i + 1) * step, 0, 360, c)));
    } else if (colors.length > 1) {
      const span = 360 / colors.length;
      colors.forEach((c, i) => face.push(ssBand(SS_CORE, outer, i * span, span + 0.6, c)));
    } else {
      face.push(ssBand(SS_CORE, outer, 0, 360, colors[0]));
    }
    // Winding lines, so a full spool reads as wound filament and not a disc.
    for (let r = SS_CORE + 3; r < outer - 0.8; r += 3) face.push(`<circle r="${rnd(r)}" class="wind"/>`);
    // Shading gives the wound filament some volume, which also tells a white
    // spool apart from the empty well behind it.
    face.push(`<circle r="${rnd(outer)}" fill="url(#ss-shade)"/>`);
    // Very light (white, natural) and very dark filaments get an outline, so
    // they stay visible on the empty spool in both themes.
    if (needsEdge) face.push(`<circle r="${rnd(outer)}" class="edge"/>`);
  }
  const spokes = [0, 90, 180, 270].map((d) => {
    const [x0, y0] = ssPolar(8, d);
    const [x1, y1] = ssPolar(43, d);
    return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
  }).join("");
  // The spokes turn while the spool feeds the printer.
  const frame = `<g class="frame spin"><circle r="45.5" class="rim"/>${spokes}<circle r="${SS_CORE}" class="barrel"/></g><circle r="4" class="hole"/>`;
  const defs = [`<radialGradient id="ss-shade" gradientUnits="userSpaceOnUse" cx="-12" cy="-14" r="58">`
    + `<stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>`
    + `<stop offset=".75" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>`
    + `</radialGradient>`];

  let body;
  if (view === "three_quarter") {
    const k = SS_K, dx = SS_DX;
    // The wound filament seen from the side: a cylinder between the flanges.
    const side = (r) => `M${-dx} ${rnd(-r)}L${dx} ${rnd(-r)}A${rnd(r * k)} ${rnd(r)} 0 0 1 ${dx} ${rnd(r)}`
      + `L${-dx} ${rnd(r)}A${rnd(r * k)} ${rnd(r)} 0 0 1 ${-dx} ${rnd(-r)}Z`;
    defs.push(`<linearGradient id="ss-side" x1="0" y1="0" x2="0" y2="1">`
      + `<stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/>`
      + `<stop offset=".7" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".32"/>`
      + `</linearGradient>`);
    let cyl;
    if (pct > 0) {
      let fill;
      if (colors.length > 1 && sp.direction !== "longitudinal") {
        // Coaxial: the colours run side by side along the spool's width.
        const id = `ss-c${++ssUid}`;
        const step = 1 / colors.length;
        defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${-dx - outer * k}" y1="0" x2="${dx + outer * k}" y2="0">`
          + colors.map((c, i) => `<stop offset="${rnd(i * step)}" stop-color="${c.hex}"/><stop offset="${rnd((i + 1) * step)}" stop-color="${c.hex}"/>`).join("")
          + `</linearGradient>`);
        fill = `url(#${id})`;
      } else {
        // One colour, or the outer band of a longitudinal filament.
        fill = colors[colors.length - 1].hex;
      }
      const op = colors[colors.length - 1].alpha < 1 ? ` fill-opacity="${colors[colors.length - 1].alpha}"` : "";
      cyl = `<path d="${side(outer)}" fill="${fill}"${op} class="side"/>`
        + `<path d="${side(outer)}" fill="url(#ss-side)"/>`
        + (needsEdge ? `<path d="${side(outer)}" class="edge"/>` : "");
    } else {
      cyl = `<path d="${side(SS_CORE)}" class="barrel"/>`;
    }
    body = `<g transform="translate(${-dx} 0) scale(${k} 1)"><circle r="45" class="well"/><g class="frame"><circle r="45.5" class="rim"/></g></g>`
      + cyl
      + `<g transform="translate(${dx} 0) scale(${k} 1)">${face.join("")}${frame}</g>`;
  } else {
    body = `<circle r="45" class="well"/>${face.join("")}${frame}`;
  }
  const turn = opts.turn ? ` turn${opts.turn === "ccw" ? " ccw" : ""}` : "";
  return `<svg class="reel${turn}" viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">`
    + `<defs>${defs.join("")}</defs>${body}</svg>`;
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
.head + .section, .filters + .section, .boxes + .section { border-top: none; }
.dryer .grid { grid-template-columns: repeat(auto-fill, 96px); }
.compact .dryer .grid { grid-template-columns: repeat(auto-fill, 72px); }
.section.dim { border: 1px dashed var(--divider-color); border-radius: 12px; padding: 8px 8px 4px; margin-top: 10px; opacity: .6; }
.shead { display: flex; align-items: baseline; gap: 8px; margin: 0 2px 6px; font-size: .8rem; color: var(--secondary-text-color); }
.loc { font-weight: 600; color: var(--primary-text-color); background: var(--secondary-background-color); border-radius: 999px; padding: 1px 9px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 6px 4px; }
.spool { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; min-width: 0; padding: 6px 4px; border-radius: 10px; cursor: pointer; outline: none; }
.spool.guessed { box-shadow: inset 0 0 0 1.5px var(--primary-color); }
.slottag { position: absolute; top: 4px; right: 4px; z-index: 1; font: inherit; font-size: .7rem; font-weight: 700; cursor: pointer; padding: 1px 7px; border-radius: 999px; border: none; background: var(--primary-color); color: var(--text-primary-color, #fff); }
.slottag.weak { background: var(--card-background-color, #fff); color: var(--primary-color); box-shadow: inset 0 0 0 1.5px var(--primary-color); }
.spool:hover { background: var(--secondary-background-color); }
.spool:focus-visible { box-shadow: 0 0 0 2px var(--primary-color); }
.reel { width: 64px; height: 64px; display: block; }
.well { fill: var(--secondary-background-color); }
.frame { stroke: var(--primary-text-color); fill: none; opacity: .85; }
.rim { stroke-width: 6; }
.frame line { stroke-width: 5; stroke-linecap: round; }
.barrel { fill: var(--primary-text-color); stroke: none; }
.reel > path.barrel { opacity: .85; }
.hole { fill: var(--card-background-color, var(--ha-card-background, #fff)); }
.wind { fill: none; stroke: #000; stroke-opacity: .09; stroke-width: .6; }
.edge { fill: none; stroke: var(--secondary-text-color); stroke-opacity: .8; stroke-width: 1; }
.name { margin-top: 4px; font-size: .85rem; font-weight: 500; line-height: 1.2; color: var(--primary-text-color); overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.meta { font-size: .72rem; color: var(--secondary-text-color); max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.amount { font-size: .75rem; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
.amount b { font-weight: 600; color: var(--primary-text-color); }
.spool.low .amount b { color: var(--error-color); }
.tag { margin-top: 2px; font-size: .68rem; color: var(--secondary-text-color); border: 1px solid var(--divider-color); border-radius: 999px; padding: 0 6px; }
.dryer { flex: 0 1 auto; min-width: 0; }
.dbox { position: relative; width: fit-content; min-width: 220px; max-width: 100%; box-sizing: border-box; border: 2px solid var(--secondary-text-color); border-radius: 14px; padding: 30px 6px 6px; background: var(--secondary-background-color); }
.dryer.warm .dbox { border-color: var(--warning-color, #ffa600); background: color-mix(in srgb, var(--warning-color, #ffa600) 9%, var(--secondary-background-color)); }
.dlid { position: absolute; left: 0; right: 0; top: 0; height: 22px; border-radius: 11px 11px 0 0; background: var(--secondary-text-color); display: flex; align-items: center; justify-content: space-between; padding: 0 10px; gap: 8px; }
.dryer.warm .dlid { background: var(--warning-color, #ffa600); }
.dname { font-size: .78rem; font-weight: 600; color: var(--card-background-color, #fff); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.screen { font-size: .74rem; font-variant-numeric: tabular-nums; font-family: ui-monospace, Menlo, monospace; color: var(--primary-text-color); background: var(--card-background-color, #fff); border-radius: 6px; padding: 0 6px; white-space: nowrap; }
.slot { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 6px 4px; border-radius: 10px; cursor: pointer; color: var(--secondary-text-color); font-size: .78rem; }
.slot:hover { background: var(--card-background-color); }
.slot svg { width: 64px; height: 64px; }
.compact .slot svg { width: 44px; height: 44px; }
.slot circle { fill: none; stroke: var(--secondary-text-color); stroke-width: 2; stroke-dasharray: 5 5; }
.boxes { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-start; margin: 4px 0 10px; }
.printer { flex: 1 1 100%; min-width: 0; }
.printer.fit { flex: 0 1 auto; }
.pbox { position: relative; border: 2px solid var(--primary-text-color); border-radius: 14px; padding: 30px 6px 6px; background: var(--secondary-background-color); }
.plid { position: absolute; left: 0; right: 0; top: 0; height: 22px; border-radius: 11px 11px 0 0; background: var(--primary-text-color); display: flex; align-items: center; justify-content: space-between; padding: 0 10px; gap: 8px; }
.printer.off .pbox { opacity: .7; border-style: dashed; }
.punits { display: flex; flex-wrap: wrap; gap: 8px; }
.punit { flex: 1 1 280px; display: grid; grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr)); gap: 4px; }
.punit.canvas { flex: 0 0 230px; }
.printer.fit .pbox { width: fit-content; max-width: 100%; box-sizing: border-box; }
.printer.unlinked .pslot { opacity: .45; }
@keyframes ss-turn { to { transform: rotate(360deg); } }
.reel.turn .spin { animation: ss-turn 8s linear infinite; }
.reel.turn.ccw .spin { animation-direction: reverse; }
@media (prefers-reduced-motion: reduce) { .reel.turn .spin { animation: none; } }
.pslot { display: flex; flex-direction: column; align-items: center; min-width: 0; border-radius: 10px; padding-top: 2px; }
.pslot.active { box-shadow: inset 0 0 0 2px var(--primary-color); background: var(--card-background-color); }
.plabel { font-size: .72rem; font-weight: 700; color: var(--secondary-text-color); display: flex; gap: 4px; align-items: center; }
.pslot.active .plabel { color: var(--primary-color); }
.pslot .spool, .pslot .slot { width: 100%; box-sizing: border-box; }
.pslot .spool:hover, .pslot .slot:hover { background: none; }
.ghost .reel { opacity: .55; }
.warn { font-size: .68rem; color: var(--warning-color, #ffa600); text-align: center; }
.suggest { font-size: .7rem; color: var(--primary-color); text-align: center; }
.btn.good { border-color: var(--success-color, #43a047); }
.btn.good::after { content: attr(data-match); margin-left: auto; font-size: .72rem; color: var(--success-color, #43a047); }
.btn.slotbtn { font-weight: 600; }
.since { font-size: .7rem; color: var(--secondary-text-color); }
dialog { border: none; border-radius: 16px; padding: 0; max-width: min(420px, 92vw); width: 100%; background: var(--card-background-color, #fff); color: var(--primary-text-color); box-shadow: 0 8px 32px rgba(0,0,0,.35); }
dialog::backdrop { background: rgba(0,0,0,.45); }
.sheet { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.shead2 { display: flex; align-items: center; gap: 12px; }
.shead2 .reel { width: 56px; height: 56px; flex: none; }
.shead2 .name { margin: 0; font-size: 1rem; -webkit-line-clamp: 3; }
.shead2 .x { margin-left: auto; align-self: flex-start; }
.lbl { font-size: .78rem; font-weight: 600; color: var(--secondary-text-color); margin-bottom: 6px; }
.locs { display: flex; flex-wrap: wrap; gap: 6px; }
.row { display: flex; gap: 6px; align-items: center; }
.row input { flex: 1; min-width: 0; font: inherit; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); }
.btn { font: inherit; font-size: .85rem; cursor: pointer; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--divider-color); background: none; color: var(--primary-text-color); }
.btn.primary { background: var(--primary-color); border-color: var(--primary-color); color: var(--text-primary-color, #fff); }
.btn.dry { border-color: var(--warning-color, #ffa600); }
.btn.danger { border-color: var(--error-color); color: var(--error-color); }
.btn:disabled { opacity: .5; cursor: default; }
.links { display: flex; flex-wrap: wrap; gap: 6px; justify-content: space-between; }
.err { color: var(--error-color); font-size: .85rem; }
.pick { display: flex; flex-direction: column; gap: 4px; max-height: 50vh; overflow: auto; }
.pick .btn { display: flex; align-items: center; gap: 8px; text-align: left; }
.dot { width: 14px; height: 14px; border-radius: 50%; flex: none; border: 1px solid var(--divider-color); }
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
    if (!this.shouldUpdate(hass)) return;
    // A render replaces the menu and what is typed in it: wait until it closes.
    if (this._menu) { this._dirty = true; return; }
    this._render();
  }

  connectedCallback() {
    // The "for 3 h" of the dryer moves on even when no entity changes.
    if (!this._tick) this._tick = setInterval(() => {
      if (this._cfg && this._cfg.dryer && this._cfg.dryer.since_field && this._hass && !this._menu) {
        this._dirty = true;
        this._render();
      }
    }, 60000);
  }

  disconnectedCallback() {
    if (this._tick) { clearInterval(this._tick); this._tick = null; }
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

  _tile(sp, dim, fmt, t, since, opts) {
    const low = !dim && sp.remaining !== null && sp.remaining < this._cfg.low_threshold;
    const meta = [sp.vendor, sp.material].filter(Boolean).join(" · ");
    const weight = sp.remaining === null ? "" : `<b>${ssEsc(fmt.grams(sp.remaining))}</b>`;
    const pct = !dim && sp.pct !== null ? ssEsc(fmt.pct(sp.pct)) : "";
    const amount = [weight, pct].filter(Boolean).join(" · ");
    const label = [sp.vendor, sp.name, sp.material].filter(Boolean).join(" ");
    const guess = opts && opts.guess;
    const badge = guess
      ? `<button class="slottag${guess.good ? "" : " weak"}" data-action="assign-slot" data-value="${guess.n}|${ssEsc(sp.entity)}" title="${ssEsc(t.loaded_in(guess.label))}">${ssEsc(guess.label)}${guess.good ? "" : " ?"}</button>`
      : "";
    return `<div class="spool${low ? " low" : ""}${guess ? " guessed" : ""}" role="button" tabindex="0" data-action="open" data-value="${ssEsc(sp.entity)}" title="${ssEsc(label)}">`
      + badge
      + ssSpoolSvg(sp, this._cfg.spool_view, opts)
      + `<div class="name">${ssEsc(sp.name)}</div>`
      + (meta ? `<div class="meta">${ssEsc(meta)}</div>` : "")
      + (amount ? `<div class="amount">${amount}</div>` : "")
      + (since ? `<div class="since">${ssEsc(since)}</div>` : "")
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
    const dryer = c.dryer;
    const inDryer = dryer ? shown.filter((s) => ssFold(s.location) === ssFold(dryer.location)) : [];
    const slotLocs = new Set(this._slotLocations().map(ssFold));
    const inPrinter = all.filter((s) => slotLocs.has(ssFold(s.location)));
    const boxed = new Set([...inDryer, ...inPrinter]);
    const sections = this._model(shown.filter((s) => !boxed.has(s)));
    this._spools = new Map();
    let count = 0, total = 0, low = 0;
    for (const s of [...inDryer, ...inPrinter.filter((x) => shown.includes(x))]) {
      this._spools.set(s.entity, s);
      count++;
      total += s.remaining || 0;
      if (s.remaining !== null && s.remaining < c.low_threshold) low++;
    }
    for (const sp of all) if (!this._spools.has(sp.entity)) this._spools.set(sp.entity, sp);
    this._all = all;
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
    const guessed = new Map();
    if (c.printer) for (const g of this._slotGuesses(this._printerState()).values()) guessed.set(g.spool.entity, g);
    const body = (sections.length || dryer || c.printer)
      ? (c.printer || dryer ? `<div class="boxes">${this._printerHtml(inPrinter, fmt, t)}${this._dryerHtml(inDryer, fmt, t)}</div>` : "") + sections.map((sec) => {
        const w = sec.spools.reduce((n, s) => n + (s.remaining || 0), 0);
        return `<div class="section${sec.dim ? " dim" : ""}">`
          + `<div class="shead"><span class="loc">${ssEsc(sec.label)}</span>`
          + `<span>${sec.spools.length} · ${ssEsc(fmt.weight(w))}</span></div>`
          + `<div class="grid">${sec.spools.map((s) => this._tile(s, sec.dim, fmt, t, "", { guess: guessed.get(s.entity) })).join("")}</div>`
          + `</div>`;
      }).join("")
      : `<div class="empty">${ssEsc(t.empty)}</div>`;
    this.shadowRoot.innerHTML = `<style>${SS_STYLE}</style>`
      + `<ha-card class="${c.compact ? "compact" : ""}">${head}${chips}${body}${this._menuHtml(fmt, t)}</ha-card>`;
    this._remember(this._hass);
    if (this._menu) {
      const d = this.shadowRoot.querySelector("dialog");
      if (d && d.showModal && !d.open) {
        d.addEventListener("close", () => { if (this._menu) this._closeMenu(); });
        d.showModal();
      }
    }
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
    if (el.tagName && el.tagName.toUpperCase() === "INPUT" && ev.type === "click") return;
    if (action === "open") this._tap(value);
    else if (action === "filter") this._setFilter(value);
    else if (action === "dryer-pick") this._openMenu("@dryer");
    else if (action === "close") this._closeMenu();
    else if (action === "move") this._move(this._menuSpool(), value);
    else if (action === "put-back") this._putBack(this._menuSpool());
    else if (action === "clear-location") this._clearLocation(this._menuSpool());
    else if (action === "swap") this._openMenu(`@slot:${parseInt(value, 10)}`);
    else if (action === "dry") this._move(this._spools.get(value), this._cfg.dryer && this._cfg.dryer.location);
    else if (action === "slot") this._tapSlot(parseInt(value, 10));
    else if (action === "assign-here") this._assign(this._menuSpool(), parseInt(value, 10));
    else if (action === "assign-slot") {
      const [n, entity] = value.split("|");
      this._assign(this._spools.get(entity), parseInt(n, 10));
    }
    else if (action === "assign") this._assign(this._spools.get(value), this._slotOfMenu());
    else if (action === "move-input") this._move(this._menuSpool(), this._inputValue(".newloc"));
    else if (action === "save-weight") this._saveWeight(this._menuSpool(), this._inputValue(".weight"));
    else if (action === "archive") this._archive(this._menuSpool(), el);
    else if (action === "unarchive") this._patch(this._menuSpool(), { archived: false });
    else if (action === "spoolman") { const id = this._menu; this._closeMenu(); this._open(id, "spoolman"); }
    else if (action === "more-info") { const id = this._menu; this._closeMenu(); this._open(id, "more-info"); }
  }

  _onKey(ev) {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const el = this._actionOf(ev);
    if (!el) return;
    const tag = el.tagName ? el.tagName.toUpperCase() : "";
    if (tag === "BUTTON") return; // buttons click by themselves
    if (tag === "INPUT" && ev.key !== "Enter") return; // let spaces be typed
    ev.preventDefault();
    this._onActivate(ev);
  }

  _setFilter(value) {
    this._filter = value && this._filter !== value ? value : null;
    this._dirty = true;
    this._render();
  }

  _tap(entityId) {
    const how = this._cfg.tap_action;
    if (how === "menu") this._openMenu(entityId);
    else this._open(entityId, how);
  }

  /** The spool page in Spoolman, or the more-info dialog. */
  _open(entityId, how) {
    const sp = this._spools && this._spools.get(entityId);
    if (!sp) return;
    if (how !== "more-info" && this._cfg.spoolman_url && sp.id !== null) {
      window.open(`${this._cfg.spoolman_url}/spool/show/${sp.id}`, "_blank", "noopener");
      return;
    }
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId: sp.entity }, bubbles: true, composed: true,
    }));
  }

  // ── Menu ──

  _openMenu(entityId) {
    this._menu = entityId;
    this._menuError = null;
    this._armed = false;
    this._render();
  }

  _closeMenu() {
    const d = this.shadowRoot && this.shadowRoot.querySelector("dialog");
    this._menu = null;
    this._menuError = null;
    this._armed = false;
    if (d && d.open && d.close) d.close();
    this._dirty = true;
    this._render();
  }

  _menuSpool() {
    return this._menu && this._spools ? this._spools.get(this._menu) : null;
  }

  _inputValue(selector) {
    const el = this.shadowRoot && this.shadowRoot.querySelector(selector);
    return el && typeof el.value === "string" ? el.value : "";
  }

  /** Every location a spool can be moved to. */
  _locations() {
    const c = this._cfg, seen = new Map();
    const add = (l) => { if (l && !seen.has(ssFold(l))) seen.set(ssFold(l), l); };
    c.location_order.forEach(add);
    (this._all || []).forEach((s) => add(s.location));
    c.dimmed_locations.forEach(add);
    const coll = new Intl.Collator(ssLocale(this._hass), { numeric: true, sensitivity: "base" });
    const order = new Map(c.location_order.map((l, i) => [ssFold(l), i]));
    return [...seen.values()].sort((a, b) => {
      const ia = order.has(ssFold(a)) ? order.get(ssFold(a)) : Infinity;
      const ib = order.has(ssFold(b)) ? order.get(ssFold(b)) : Infinity;
      return ia - ib || coll.compare(a, b);
    });
  }

  async _patch(sp, data) {
    if (!sp || sp.id === null) return false;
    try {
      await this._hass.callService("spoolman", "patch_spool", { id: Number(sp.id), ...data });
    } catch (e) {
      this._menuError = `${SS_T[ssLang(this._hass)].failed}: ${(e && e.message) || e}`;
      if (this._menu) this._render();
      return false;
    }
    if (this._menu) this._closeMenu();
    return true;
  }

  _move(sp, location, extra) {
    const loc = String(location || "").trim();
    if (!sp || !loc || ssFold(loc) === ssFold(sp.location)) return Promise.resolve(false);
    const data = { location: loc };
    if (extra) data.extra = { ...extra };
    const dryer = this._cfg.dryer;
    // Entering the dryer stamps its start in the extra field. Spoolman keeps the
    // other extra keys, and the integration JSON-encodes the value.
    if (dryer && dryer.since_field && ssFold(loc) === ssFold(dryer.location)) {
      data.extra = { ...(data.extra || {}), [dryer.since_field]: new Date(Date.now()).toISOString() };
    }
    return this._patch(sp, data);
  }

  /**
   * Where a spool was before it entered a printer slot, from the previous_field
   * extra field: undefined when the field is not set, "" for no location.
   */
  _previousOf(sp) {
    const field = this._cfg.printer && this._cfg.printer.previous_field;
    if (!sp || !field || !(field in sp.extra)) return undefined;
    let v = sp.extra[field];
    if (typeof v === "string") {
      try { v = JSON.parse(v); } catch (e) { /* plain text */ }
    }
    return typeof v === "string" ? v.trim() : undefined;
  }

  /** Puts a spool back where it was before its slot, and clears the note. */
  _putBack(sp) {
    const back = this._previousOf(sp);
    if (back === undefined) return Promise.resolve(false);
    return this._patch(sp, { location: back, extra: { [this._cfg.printer.previous_field]: "" } });
  }

  /** Takes a spool out of its location, and clears the slot note. */
  _clearLocation(sp) {
    if (!sp || !String(sp.location || "").trim()) return Promise.resolve(false);
    const data = { location: "" };
    const field = this._cfg.printer && this._cfg.printer.previous_field;
    if (field && this._previousOf(sp) !== undefined) data.extra = { [field]: "" };
    return this._patch(sp, data);
  }

  _saveWeight(sp, value) {
    const n = ssNum(value);
    if (!sp || n === null || n < 0) return Promise.resolve(false);
    return this._patch(sp, { remaining_weight: Math.round(n * 10) / 10 });
  }

  /** First press arms the button, the second archives. */
  _archive(sp, el) {
    if (!this._armed) {
      this._armed = true;
      if (el) {
        el.textContent = SS_T[ssLang(this._hass)].confirm;
        if (el.classList) el.classList.add("danger");
      }
      return Promise.resolve(false);
    }
    this._armed = false;
    return this._patch(sp, { archived: true });
  }

  // ── Printer ──

  /**
   * The slot entities and their Spoolman locations. A prefix stands for an
   * Elegoo CANVAS (sensor.<prefix>_a1_color...) or a Bambu Lab AMS
   * (sensor.<prefix>_tray_1...); slots lists them by hand, AMS after AMS.
   */
  _printerSetup() {
    const p = this._cfg.printer, states = this._hass.states;
    let ids = p.slots.slice(), kind = "list", active = p.active_entity, conn = p.connected_entity;
    if (!ids.length) {
      const trays = [1, 2, 3, 4].map((n) => `sensor.${p.prefix}_tray_${n}`).filter((e) => states[e]);
      if (trays.length && !states[`sensor.${p.prefix}_a1_color`]) {
        ids = trays;
        kind = "bambu";
      } else {
        ids = [1, 2, 3, 4].map((n) => `sensor.${p.prefix}_a${n}_color`);
        kind = "elegoo";
        active = active || `sensor.${p.prefix}_active_tray_id`;
        conn = conn || `binary_sensor.${p.prefix}_canvas_connected`;
      }
    } else if (ids.some((e) => /_a\d+_color$/.test(e))) kind = "elegoo";
    const prefix = p.location_prefix || (kind === "elegoo" ? "CANVAS" : "AMS");
    let unitIdx = 0, ext = 0;
    const labels = ids.map((e) => {
      if (/external/i.test(e)) return ++ext > 1 ? `Ext ${ext}` : "Ext";
      const i = unitIdx++;
      return `${"ABCDEFGH"[Math.floor(i / 4)] || "?"}${(i % 4) + 1}`;
    });
    return { ids, labels, locations: labels.map((l) => `${prefix} ${l}`), active, conn, kind };
  }

  /** Spoolman locations of the slots, "CANVAS A1" or "AMS B3". */
  _slotLocations() {
    return this._cfg.printer ? this._printerSetup().locations : [];
  }

  _slotOfMenu() {
    const m = /^@slot:(\d+)$/.exec(this._menu || "");
    return m ? parseInt(m[1], 10) : 0;
  }

  _printerState() {
    const hass = this._hass, setup = this._printerSetup();
    const slots = setup.ids.map((e, i) => ({ ...ssReadSlot(hass, e, i), label: setup.labels[i] }));
    const conn = setup.conn ? hass.states[setup.conn] : null;
    const tray = setup.active ? hass.states[setup.active] : null;
    const trayIdx = tray && ssOk(tray.state) && /^\d+$/.test(String(tray.state).trim()) ? parseInt(tray.state, 10) : -1;
    for (const sl of slots) sl.active = sl.loaded && (sl.attrActive || sl.n - 1 === trayIdx);
    const online = slots.some((x) => x.known) || (conn && ssOk(conn.state)) || (tray && ssOk(tray.state));
    const linked = conn && ssOk(conn.state) ? !["off", "false", "disconnected"].includes(String(conn.state).toLowerCase()) : null;
    return { slots, online, linked, kind: setup.kind };
  }

  /** Every spool Spoolman places in a slot. */
  _spoolsInSlot(n, spools) {
    const loc = ssFold(this._slotLocations()[n - 1]);
    return spools.filter((s) => ssFold(s.location) === loc);
  }

  /**
   * The spool Spoolman has in a slot, if any. When several spools share the
   * slot's location, the one closest to what the printer reports.
   */
  _spoolInSlot(n, spools) {
    const list = this._spoolsInSlot(n, spools);
    if (list.length < 2) return list[0] || null;
    const slot = ssReadSlot(this._hass, this._printerSetup().ids[n - 1], n - 1);
    if (!slot.loaded) return list[0];
    return list.map((s) => ({ s, m: ssMatch(slot, s) })).sort((a, b) => a.m.score - b.m.score)[0].s;
  }

  /** Spools that could be in a slot, closest to what the printer reports first. */
  _candidates(slot) {
    const c = this._cfg;
    const slotLocs = new Set(this._slotLocations().map(ssFold));
    return (this._all || [])
      .filter((s) => !s.archived && !slotLocs.has(ssFold(s.location))
        && !c.dimmed_locations.some((l) => ssFold(l) === ssFold(s.location)))
      .map((s) => ({ s, m: slot && slot.loaded ? ssMatch(slot, s) : { score: 0, good: false } }))
      .sort((a, b) => a.m.score - b.m.score);
  }

  /**
   * For each loaded slot Spoolman has no spool in, the spool most likely to be
   * there. The spool is in Spoolman, so the closest one is always taken; one
   * spool goes to one slot only, the closest pairs first.
   */
  _slotGuesses(st) {
    const out = new Map();
    if (!this._cfg.printer) return out;
    const pairs = [];
    for (const slot of st.slots) {
      if (!slot.loaded || this._spoolInSlot(slot.n, this._all || [])) continue;
      for (const { s, m } of this._candidates(slot)) pairs.push({ slot, s, m });
    }
    pairs.sort((a, b) => a.m.score - b.m.score);
    const taken = new Set();
    for (const p of pairs) {
      if (out.has(p.slot.n) || taken.has(p.s.entity)) continue;
      out.set(p.slot.n, { spool: p.s, good: p.m.good, label: p.slot.label, n: p.slot.n });
      taken.add(p.s.entity);
    }
    return out;
  }

  _guessFor(sp) {
    if (!this._cfg.printer) return undefined;
    for (const g of this._slotGuesses(this._printerState()).values()) if (g.spool.entity === sp.entity) return g;
    return undefined;
  }

  _tapSlot(n) {
    const sp = this._spoolInSlot(n, this._all || []);
    if (sp) this._openMenu(sp.entity);
    else this._openMenu(`@slot:${n}`);
  }

  /**
   * Puts a spool in a slot. The spools already there leave it: to
   * storage_location, or to no location without it.
   */
  async _assign(sp, n) {
    if (!sp || !n) return false;
    const p = this._cfg.printer;
    const loc = this._slotLocations()[n - 1];
    const field = p.previous_field;
    const prev = this._spoolsInSlot(n, this._all || []).filter((s) => s !== sp && s.entity !== sp.entity);
    for (const old of prev) {
      const back = this._previousOf(old);
      const data = { id: Number(old.id), location: p.storage_location || back || "" };
      if (field && back !== undefined) data.extra = { [field]: "" };
      try {
        await this._hass.callService("spoolman", "patch_spool", data);
      } catch (e) {
        this._menuError = `${SS_T[ssLang(this._hass)].failed}: ${(e && e.message) || e}`;
        if (this._menu) this._render();
        return false;
      }
    }
    // Note where the spool comes from, unless it only changes slot.
    const fromSlot = this._slotLocations().some((l) => ssFold(l) === ssFold(sp.location));
    const extra = field && !fromSlot ? { [field]: sp.location || "" } : undefined;
    return this._move(sp, loc, extra);
  }

  _printerHtml(spools, fmt, t) {
    const p = this._cfg.printer;
    if (!p) return "";
    const st = this._printerState();
    const guesses = this._slotGuesses(st);
    const unlinked = st.online && st.linked === false;
    const status = !st.online ? t.printer_offline : unlinked ? (st.kind === "elegoo" ? t.canvas_off : t.unit_off) : "";
    const canvas = p.layout === "canvas";
    const cell = (slot, ccw) => {
      const sp = this._spoolInSlot(slot.n, spools);
      const active = slot.active && !unlinked;
      const turn = active ? { turn: ccw ? "ccw" : "cw" } : {};
      const label = `<div class="plabel">${ssEsc(slot.label)}${active ? ` · ${ssEsc(t.printing)}` : ""}</div>`;
      const reported = (slot.name || [slot.brand, slot.type].filter(Boolean).join(" "))
        + (slot.remain !== null ? ` · ${fmt.pct(slot.remain)}` : "");
      let inner;
      if (sp) {
        const m = slot.loaded ? ssMatch(slot, sp) : null;
        inner = this._tile(sp, false, fmt, t, "", turn).replace('data-action="open"', 'data-action="slot"').replace(`data-value="${ssEsc(sp.entity)}"`, `data-value="${slot.n}"`)
          + (m && !m.good ? `<div class="warn" title="${ssEsc(t.reported(reported))}">${ssEsc(t.mismatch)}</div>` : "");
      } else if (slot.loaded) {
        // Filament the printer reports but Spoolman does not place here.
        const ghost = { colors: slot.colors, pct: slot.remain === null ? 100 : slot.remain, direction: "coaxial" };
        const guess = guesses.get(slot.n);
        inner = `<div class="spool ghost" role="button" tabindex="0" data-action="slot" data-value="${slot.n}" title="${ssEsc(t.reported(reported))}">`
          + ssSpoolSvg(ghost, this._cfg.spool_view, turn)
          + `<div class="name">${ssEsc(slot.name || slot.type || "?")}</div>`
          + `<div class="meta">${ssEsc(t.not_in_spoolman)}</div>`
          + (guess ? `<div class="suggest">${ssEsc(guess.spool.name)}${guess.good ? "" : " ?"}</div>` : "")
          + `</div>`;
      } else {
        inner = `<div class="slot" role="button" tabindex="0" data-action="slot" data-value="${slot.n}">`
          + `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="40"/></svg><div>${ssEsc(t.slot_empty)}</div></div>`;
      }
      return `<div class="pslot${active ? " active" : ""}">${label}${inner}</div>`;
    };
    // Slots come four by four, one unit (AMS, CANVAS) each; external spools apart.
    const units = [];
    const regular = st.slots.filter((x) => !/^Ext/.test(x.label));
    for (let i = 0; i < regular.length; i += 4) units.push(regular.slice(i, i + 4));
    const ext = st.slots.filter((x) => /^Ext/.test(x.label));
    if (ext.length) units.push(ext);
    const html = units.map((u) => {
      // The CANVAS goes round the box: 1 and 2 down the left, 3 and 4 back up
      // the right, the left spools unwinding the other way.
      const grid = canvas && u.length === 4 && !/^Ext/.test(u[0].label);
      const order = grid ? [0, 3, 1, 2] : u.map((_, i) => i);
      return `<div class="punit${grid ? " canvas" : ""}" style="--n:${grid ? 2 : u.length}">`
        + order.map((i) => cell(u[i], grid && (i === 0 || i === 1))).join("") + `</div>`;
    }).join("");
    return `<div class="printer${st.online ? "" : " off"}${unlinked ? " unlinked" : ""}${canvas ? " fit" : ""}"><div class="pbox">`
      + `<div class="plid"><span class="dname">${ssEsc(p.name || (st.kind === "elegoo" ? "CANVAS" : "AMS"))}</span>`
      + (status ? `<span class="screen">${ssEsc(status)}</span>` : "")
      + `</div><div class="punits">${html}</div></div></div>`;
  }

  _dryerHtml(spools, fmt, t) {
    const dryer = this._cfg.dryer;
    if (!dryer) return "";
    const temp = ssReading(this._hass, dryer.temperature_entity, 0);
    const hum = ssReading(this._hass, dryer.humidity_entity, 0);
    const screen = [temp && temp.text, hum && hum.text].filter(Boolean).join(" · ");
    const warm = temp && temp.value > SS_WARM;
    const since = (sp) => {
      if (!dryer.since_field) return "";
      const raw = sp.extra[dryer.since_field];
      const at = raw ? Date.parse(String(raw).replace(/^"|"$/g, "")) : NaN;
      return Number.isFinite(at) ? t.since(ssDuration(Date.now() - at, this._hass)) : "";
    };
    const free = Math.max(dryer.capacity ? dryer.capacity - spools.length : (spools.length ? 0 : 1), 0);
    const slot = `<div class="slot" role="button" tabindex="0" data-action="dryer-pick" title="${ssEsc(t.put_in_dryer)}">`
      + `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="40"/></svg><div>${ssEsc(t.free)}</div></div>`;
    return `<div class="dryer${warm ? " warm" : ""}"><div class="dbox">`
      + `<div class="dlid"><span class="dname">${ssEsc(dryer.name || dryer.location)}</span>`
      + (screen ? `<span class="screen">${ssEsc(screen)}</span>` : "")
      + `</div><div class="grid">`
      + spools.map((sp) => this._tile(sp, false, fmt, t, since(sp), { guess: this._guessFor(sp) })).join("")
      + slot.repeat(free)
      + `</div></div></div>`;
  }

  _menuHtml(fmt, t) {
    if (!this._menu) return "";
    const c = this._cfg;
    const err = this._menuError ? `<div class="err">${ssEsc(this._menuError)}</div>` : "";
    const close = `<button class="btn x" data-action="close" aria-label="${ssEsc(t.close)}">✕</button>`;
    let inner;
    if (this._slotOfMenu()) {
      const n = this._slotOfMenu();
      const slot = this._printerState().slots[n - 1] || { label: "?", loaded: false };
      const reported = slot.loaded ? (slot.name || [slot.brand, slot.type].filter(Boolean).join(" ")) : "";
      const list = this._candidates(slot);
      inner = `<div class="shead2"><div><div class="name">${ssEsc(t.which_spool(slot.label))}</div>`
        + (reported ? `<div class="meta">${ssEsc(t.reported(reported))}</div>` : "")
        + `</div>${close}</div>`
        + (list.length
          ? `<div class="pick">${list.map(({ s, m }) => `<button class="btn${m.good ? " good" : ""}" data-action="assign" data-value="${ssEsc(s.entity)}"${m.good ? ` data-match="${ssEsc(t.match)}"` : ""}>`
            + `<span class="dot" style="background:${(s.colors[0] || { hex: "#9E9E9E" }).hex}"></span>`
            + `${ssEsc([s.name, s.material].filter(Boolean).join(" · "))}${s.location ? ` · ${ssEsc(s.location)}` : ""}</button>`).join("")}</div>`
          : `<div class="since">${ssEsc(t.no_spool)}</div>`);
    } else if (this._menu === "@dryer") {
      const candidates = (this._all || []).filter((s) => !s.archived
        && ssFold(s.location) !== ssFold(c.dryer && c.dryer.location)
        && !c.dimmed_locations.some((l) => ssFold(l) === ssFold(s.location)));
      inner = `<div class="shead2"><div class="name">${ssEsc(t.put_in_dryer)}</div>${close}</div>`
        + (candidates.length
          ? `<div class="pick">${candidates.map((s) => `<button class="btn" data-action="dry" data-value="${ssEsc(s.entity)}">`
            + `<span class="dot" style="background:${(s.colors[0] || { hex: "#9E9E9E" }).hex}"></span>`
            + `${ssEsc([s.name, s.material].filter(Boolean).join(" · "))}${s.remaining !== null ? ` · ${ssEsc(fmt.grams(s.remaining))}` : ""}</button>`).join("")}</div>`
          : `<div class="since">${ssEsc(t.nothing_to_dry)}</div>`);
    } else {
      const sp = this._menuSpool();
      if (!sp) return "";
      const meta = [sp.vendor, sp.material].filter(Boolean).join(" · ");
      const head = `<div class="shead2">${ssSpoolSvg(sp, c.spool_view)}<div><div class="name">${ssEsc(sp.name)}</div>`
        + (meta ? `<div class="meta">${ssEsc(meta)}</div>` : "")
        + `<div class="amount">${ssEsc(sp.location || t.no_location)}</div></div>${close}</div>`;
      const links = `<div class="links">`
        + (c.spoolman_url && sp.id !== null ? `<button class="btn" data-action="spoolman">${ssEsc(t.open_spoolman)}</button>` : "")
        + `<button class="btn" data-action="more-info">${ssEsc(t.details)}</button></div>`;
      if (sp.id === null) {
        inner = head + `<div class="since">${ssEsc(t.no_id)}</div>` + links;
      } else {
        const dryLoc = c.dryer && c.dryer.location;
        const slotLocs = this._slotLocations();
        const slotSet = new Set(slotLocs.map(ssFold));
        const locs = this._locations().filter((l) => ssFold(l) !== ssFold(sp.location) && ssFold(l) !== ssFold(dryLoc) && !slotSet.has(ssFold(l)));
        const slotBtns = slotLocs.map((l, i) => (ssFold(l) === ssFold(sp.location) ? ""
          : `<button class="btn slotbtn" data-action="assign-here" data-value="${i + 1}">${ssEsc(l.replace(/^.*\s/, ""))}</button>`)).join("");
        const back = slotSet.has(ssFold(sp.location)) ? this._previousOf(sp) : undefined;
        const inSlot = slotLocs.findIndex((l) => ssFold(l) === ssFold(sp.location)) + 1;
        const swapBtn = inSlot
          ? `<button class="btn" data-action="swap" data-value="${inSlot}">${ssEsc(t.swap_spool(this._printerState().slots[inSlot - 1].label))}</button>` : "";
        const clearBtn = String(sp.location || "").trim()
          ? `<button class="btn" data-action="clear-location">${ssEsc(t.no_location)}</button>` : "";
        const backBtn = back !== undefined
          ? `<button class="btn primary" data-action="put-back">${ssEsc(t.put_back(back || t.no_location))}</button>` : "";
        const dryBtn = dryLoc && ssFold(dryLoc) !== ssFold(sp.location)
          ? `<button class="btn dry" data-action="move" data-value="${ssEsc(dryLoc)}">${ssEsc(c.dryer.name || dryLoc)}</button>` : "";
        inner = head
          + backBtn
          + swapBtn
          + `<div><div class="lbl">${ssEsc(t.move_to)}</div><div class="locs">${slotBtns}${dryBtn}`
          + locs.map((l) => `<button class="btn" data-action="move" data-value="${ssEsc(l)}">${ssEsc(l)}</button>`).join("")
          + clearBtn
          + `</div><div class="row" style="margin-top:6px"><input class="newloc" type="text" placeholder="${ssEsc(t.other_location)}" data-action="move-input">`
          + `<button class="btn" data-action="move-input">${ssEsc(t.move)}</button></div></div>`
          + `<div><div class="lbl">${ssEsc(t.weight_left)} (g)</div><div class="row">`
          + `<input class="weight" type="number" min="0" step="1" inputmode="decimal" value="${sp.remaining === null ? "" : Math.round(sp.remaining)}" data-action="save-weight">`
          + `<button class="btn primary" data-action="save-weight">${ssEsc(t.save)}</button></div></div>`
          + (sp.archived
            ? `<button class="btn" data-action="unarchive">${ssEsc(t.unarchive)}</button>`
            : `<button class="btn" data-action="archive">${ssEsc(t.archive)}</button>`)
          + links;
      }
    }
    return `<dialog data-action="close"><div class="sheet" data-action="none">${err}${inner}</div></dialog>`;
  }

  getCardSize() {
    if (!this._hass || !this._cfg) return 3;
    const sections = this._model(this._spoolsAll());
    const per = this._cfg.compact ? 6 : 4;
    const rows = (this._cfg.dryer ? 3.5 : 0) + (this._cfg.printer ? 4 : 0) + sections.reduce((n, s) => n + 0.5 + Math.ceil(s.spools.length / per) * (this._cfg.compact ? 2 : 3), 1);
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
    tap_action: SS_TAPS.includes(c.tap_action) ? c.tap_action : "menu",
    spool_view: SS_VIEWS.includes(c.spool_view) ? c.spool_view : "front",
    dryer: ssNormDryer(c.dryer),
    printer: ssNormPrinter(c.printer),
  };
}

function ssNormPrinter(p) {
  if (!p || typeof p !== "object") return null;
  const str = (v) => (ssOk(v) ? String(v).trim() : "");
  const prefix = str(p.prefix).replace(/^(sensor|binary_sensor)\./, "").replace(/_+$/, "");
  const slots = (Array.isArray(p.slots) ? p.slots : [])
    .map((x) => (typeof x === "string" ? x : x && x.entity))
    .filter((x) => typeof x === "string" && x.trim())
    .map((x) => x.trim())
    .slice(0, 34);
  if (!prefix && !slots.length) return null;
  return {
    prefix, slots,
    name: str(p.name),
    layout: p.layout === "canvas" ? "canvas" : "row",
    location_prefix: str(p.location_prefix),
    storage_location: str(p.storage_location),
    previous_field: str(p.previous_field),
    active_entity: str(p.active_entity),
    connected_entity: str(p.connected_entity),
  };
}

function ssNormDryer(d) {
  if (!d || typeof d !== "object" || !ssOk(d.location)) return null;
  const str = (v) => (ssOk(v) ? String(v).trim() : "");
  const cap = ssNum(d.capacity);
  return {
    location: String(d.location).trim(),
    name: str(d.name),
    temperature_entity: str(d.temperature_entity),
    humidity_entity: str(d.humidity_entity),
    capacity: cap !== null && cap >= 1 ? Math.min(12, Math.round(cap)) : 0,
    since_field: str(d.since_field),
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

  /**
   * Prefixes of the filament units found: an Elegoo CANVAS (sensor.<prefix>_a1_color
   * with its _a1_attributes) or a Bambu Lab AMS (sensor.<prefix>_tray_1 with a colour).
   */
  _printerPrefixes() {
    const states = this._hass.states, out = [];
    for (const e of Object.keys(states)) {
      let m = /^sensor\.(.+)_a1_color$/.exec(e);
      if (m && states[`sensor.${m[1]}_a1_attributes`]) { out.push({ value: m[1], label: `Elegoo CANVAS · ${m[1]}` }); continue; }
      m = /^sensor\.(.+)_tray_1$/.exec(e);
      if (m && states[e].attributes && ("color" in states[e].attributes || "empty" in states[e].attributes)) out.push({ value: m[1], label: `Bambu Lab AMS · ${m[1]}` });
    }
    return out;
  }

  _locationOptions() {
    const states = this._hass.states;
    const c = ssNormConfig(this._config);
    const locs = new Set([...c.location_order, ...c.dimmed_locations]);
    if (c.dryer) locs.add(c.dryer.location);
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
      tap_action: c.tap_action,
      spool_view: c.spool_view,
      printer: c.printer ? {
        prefix: c.printer.prefix, slots: c.printer.slots, name: c.printer.name, layout: c.printer.layout,
        location_prefix: c.printer.location_prefix, storage_location: c.printer.storage_location, previous_field: c.printer.previous_field,
        active_entity: c.printer.active_entity, connected_entity: c.printer.connected_entity,
      } : {},
      dryer: c.dryer ? {
        location: c.dryer.location, name: c.dryer.name,
        temperature_entity: c.dryer.temperature_entity, humidity_entity: c.dryer.humidity_entity,
        capacity: c.dryer.capacity || undefined, since_field: c.dryer.since_field,
      } : {},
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
      { name: "spool_view", label: t.e_view, selector: { select: { mode: "dropdown", options: SS_VIEWS.map((v) => ({ value: v, label: t["view_" + v] })) } } },
      { name: "compact", label: t.e_compact, selector: { boolean: {} } },
      { name: "show_archived", label: t.e_archived, selector: { boolean: {} } },
      { name: "spoolman_url", label: t.e_url, selector: { text: { type: "url" } } },
      { name: "tap_action", label: t.e_tap, selector: { select: { mode: "dropdown", options: SS_TAPS.map((a) => ({ value: a, label: t["tap_" + a] })) } } },
      { type: "expandable", name: "printer", title: t.e_printer, schema: [
        { name: "prefix", label: t.e_printer_prefix, selector: { select: { custom_value: true, options: this._printerPrefixes() } } },
        { name: "slots", label: t.e_printer_slots, selector: { entity: { multiple: true, filter: { domain: "sensor" } } } },
        { name: "name", label: t.e_printer_name, selector: { text: {} } },
        { name: "layout", label: t.e_printer_layout, selector: { select: { mode: "dropdown", options: [
          { value: "row", label: t.layout_row }, { value: "canvas", label: t.layout_canvas },
        ] } } },
        { name: "location_prefix", label: t.e_printer_loc, selector: { text: {} } },
        { name: "storage_location", label: t.e_printer_storage, selector: { select: { custom_value: true, options: locations } } },
        { name: "previous_field", label: t.e_printer_previous, selector: { text: {} } },
        { name: "active_entity", label: t.e_printer_active, selector: { entity: { filter: { domain: "sensor" } } } },
        { name: "connected_entity", label: t.e_printer_connected, selector: { entity: { filter: { domain: "binary_sensor" } } } },
      ] },
      { type: "expandable", name: "dryer", title: t.e_dryer, schema: [
        { name: "location", label: t.e_dryer_location, selector: { select: { custom_value: true, options: locations } } },
        { name: "name", label: t.e_dryer_name, selector: { text: {} } },
        { name: "temperature_entity", label: t.e_dryer_temp, selector: { entity: { filter: { domain: "sensor", device_class: "temperature" } } } },
        { name: "humidity_entity", label: t.e_dryer_hum, selector: { entity: { filter: { domain: "sensor", device_class: "humidity" } } } },
        { name: "capacity", label: t.e_dryer_cap, selector: { number: { mode: "box", min: 1, max: 12, step: 1 } } },
        { name: "since_field", label: t.e_dryer_since, selector: { text: {} } },
      ] },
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
    put("spool_view", v.spool_view, SS_VIEWS.includes(v.spool_view) && v.spool_view !== "front");
    put("compact", true, v.compact === true);
    put("show_archived", true, v.show_archived === true);
    const url = typeof v.spoolman_url === "string" ? v.spoolman_url.trim() : "";
    put("spoolman_url", url, url !== "");
    const order = ssList(v.location_order);
    put("location_order", order, order.length > 0);
    const dimmed = ssList(v.dimmed_locations);
    put("dimmed_locations", dimmed, ssStable(dimmed) !== ssStable(SS_DEFAULT_DIMMED));
    put("tap_action", v.tap_action, SS_TAPS.includes(v.tap_action) && v.tap_action !== "menu");
    const d = v.dryer || {};
    const dry = {};
    for (const k of ["location", "name", "temperature_entity", "humidity_entity", "since_field"]) {
      if (typeof d[k] === "string" && d[k].trim()) dry[k] = d[k].trim();
    }
    const cap = ssNum(d.capacity);
    if (cap !== null && cap >= 1) dry.capacity = Math.round(cap);
    put("dryer", dry, !!dry.location);
    const pr = v.printer || {};
    const prn = {};
    for (const k of ["prefix", "name", "location_prefix", "storage_location", "previous_field", "active_entity", "connected_entity"]) {
      if (typeof pr[k] === "string" && pr[k].trim()) prn[k] = pr[k].trim();
    }
    const slotList = ssList(pr.slots);
    if (slotList.length) prn.slots = slotList;
    if (pr.layout === "canvas") prn.layout = "canvas";
    put("printer", prn, !!(prn.prefix || prn.slots));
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
