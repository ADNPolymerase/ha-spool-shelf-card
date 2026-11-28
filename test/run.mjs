/**
 * ha-spool-shelf-card, behaviour tests.  Run with:  node test/run.mjs
 *
 * They cover what a screenshot cannot tell apart: which entities count as
 * spools, which field wins when the attribute and its sibling entity disagree,
 * how the weight is read whatever unit Home Assistant converted it to, which
 * spools count towards the totals, and whether the editor really sends its
 * configuration back.
 *
 *   SS_CARD=/path/to/other.js node test/run.mjs   runs the suite on another build
 */
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadCard, markup, check, contains, report } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const registry = await loadCard(process.env.SS_CARD || join(HERE, '..', 'dist', 'ha-spool-shelf-card.js'));
const Card = registry.get('ha-spool-shelf-card');
const Editor = registry.get('ha-spool-shelf-card-editor');
check('the card is registered', typeof Card, 'function');
check('the editor is registered', typeof Editor, 'function');

// ── Fixtures ─────────────────────────────────────────────────────────────────

function spool(id, o = {}) {
  const weight = o.weight ?? 1000;
  const left = o.left ?? weight;
  const attributes = {
    id, unit_of_measurement: o.unit ?? 'g', device_class: 'weight',
    archived: o.archived ?? false, location: o.location ?? 'Atelier',
    remaining_weight: left, used_weight: weight - left,
    filament_name: o.name ?? `Spool ${id}`, filament_material: o.material ?? 'PLA',
    filament_vendor_name: o.vendor ?? 'Elegoo', filament_color_hex: o.hex ?? 'EA140E',
    filament_weight: weight,
    ...(o.attrs || {}),
  };
  for (const k of o.drop || []) delete attributes[k];
  return { entity_id: `sensor.spoolman_spool_${id}`, state: String(o.state ?? left), attributes };
}

function hassOf(list, extra = {}, lang = 'en') {
  const states = {};
  for (const s of list) states[s.entity_id] = s;
  Object.assign(states, extra);
  return { states, language: lang, locale: { language: lang } };
}

function sensor(entity_id, state, attributes = {}) {
  return { [entity_id]: { entity_id, state: String(state), attributes } };
}

function card(cfg, hass) {
  const c = new Card();
  // Lovelace freezes the configuration it hands over, so the tests do too.
  try { c.setConfig(Object.freeze({ type: 'custom:ha-spool-shelf-card', ...cfg })); }
  catch (e) { check(`setConfig on a frozen config (${e.message})`, false, true); }
  try { c.hass = hass; } catch (e) { console.log('render error:', e.message); }
  return c;
}

const html = (c) => markup(c);
const count = (h, needle) => h.split(needle).length - 1;
const norm = (s) => String(s).replace(/[  ]/g, ' ');

// ── Discovery ────────────────────────────────────────────────────────────────

{
  const h = hassOf([spool(2, { name: 'Two' }), spool(10, { name: 'Ten' }), spool(1, { name: 'One' })], {
    ...sensor('sensor.spoolman_spool_1_used_weight', 0, { unit_of_measurement: 'g' }),
    ...sensor('sensor.spoolman_spool_1_location', 'Atelier'),
    ...sensor('select.spoolman_spool_1_location', 'Atelier'),
    ...sensor('sensor.spoolman_filament_4', 900),
    ...sensor('sensor.spoolman_spool_x', 100),
  });
  const c = card({}, h);
  let mains = ''; try { mains = c._mains(h).join(','); } catch (e) { mains = e.message; }
  check('discovery keeps only sensor.spoolman_spool_<n>', mains, 'sensor.spoolman_spool_1,sensor.spoolman_spool_2,sensor.spoolman_spool_10');
  check('three tiles drawn', count(html(c), 'class="spool'), 3);
  const only = card({ entities: ['sensor.spoolman_spool_10'] }, h);
  check('a manual list replaces discovery', count(html(only), 'class="spool'), 1);
  contains('the listed spool is the one shown', html(only), '>Ten<');
}

// ── Fields and fallbacks ─────────────────────────────────────────────────────

{
  const h = hassOf([spool(1, { name: 'Noir', vendor: 'Elegoo', material: 'PLA', left: 640 })]);
  const h1 = norm(html(card({}, h)));
  contains('name shown', h1, '<div class="name">Noir</div>');
  contains('vendor and material on one line', h1, 'Elegoo · PLA');
  contains('weight and percentage', h1, '<b>640 g</b> · 64%');
}

{
  // Attributes gone, as after the integration's migration: every field comes
  // from the sibling entities.
  const s = spool(3, { drop: ['filament_name', 'filament_material', 'filament_vendor_name', 'filament_color_hex', 'filament_weight', 'location', 'used_weight', 'remaining_weight'], left: 300 });
  const h = hassOf([s], {
    ...sensor('sensor.spoolman_spool_3_filament_name', 'Bleu clair'),
    ...sensor('sensor.spoolman_spool_3_material', 'PETG'),
    ...sensor('sensor.spoolman_spool_3_vendor', 'eSun'),
    ...sensor('sensor.spoolman_spool_3_color_hex', '4D9CE1'),
    ...sensor('sensor.spoolman_spool_3_filament_weight', 1, { unit_of_measurement: 'kg' }),
    ...sensor('select.spoolman_spool_3_location', 'Garage'),
  });
  const out = norm(html(card({}, h)));
  contains('name from the sibling', out, '>Bleu clair<');
  contains('vendor and material from the siblings', out, 'eSun · PETG');
  contains('colour from the sibling', out, 'stroke="#4D9CE1"');
  contains('location from the select entity', out, '>Garage<');
  contains('initial weight from the sibling, in kg', out, '<b>300 g</b> · 30%');
}

{
  const h = hassOf([spool(1, { left: 500 })], {
    ...sensor('sensor.spoolman_spool_1_location', 'Sous-sol'),
  });
  contains('the attribute wins over the sibling', html(card({}, h)), '>Atelier<');
}

{
  // Home Assistant converts the weight to the user's unit system (#898).
  const h = hassOf([spool(1, { left: 640, state: '0.64', unit: 'kg' }), spool(2, { left: 454, state: '1', unit: 'lb', drop: ['remaining_weight'] })]);
  const out = norm(html(card({}, h)));
  contains('kg state shown in grams', out, '<b>640 g</b>');
  contains('lb state shown in grams', out, '<b>454 g</b>');
}

{
  // Spoolman tracks no weight: state 0 and remaining_weight null.
  const h = hassOf([spool(1, { state: 0, attrs: { remaining_weight: null, used_weight: null } })]);
  const out = html(card({}, h));
  check('no weight shown for an untracked spool', out.includes('<b>0'), false);
  check('an untracked spool does not count as low', out.includes('class="alert"'), false);
}

{
  const used = sensor('sensor.spoolman_spool_1_used_percentage', '25', { unit_of_measurement: '%' });
  const h = hassOf([spool(1, { left: 500 })], used);
  contains('the used percentage entity wins', norm(html(card({}, h))), '· 75%');
  const h2 = hassOf([spool(1, { left: 500, weight: 1000, attrs: { initial_weight: 800 } })]);
  contains('initial_weight wins over the filament weight', norm(html(card({}, h2))), '· 63%');
  const h3 = hassOf([spool(1, { left: 1200, weight: 1000 })]);
  contains('percentage capped at 100', norm(html(card({}, h3))), '· 100%');
}

{
  const h = hassOf([spool(1, { name: '<img src=x onerror=alert(1)>' })]);
  const out = html(card({}, h));
  check('names are escaped', out.includes('<img src=x'), false);
}

{
  const h = hassOf([spool(1)]);
  h.states['sensor.spoolman_spool_1'].state = 'unavailable';
  contains('an unavailable spool is skipped', html(card({}, h)), 'class="empty"');
}

// ── Totals, low stock, dimmed locations ──────────────────────────────────────

{
  const h = hassOf([
    spool(1, { left: 150, location: 'Atelier' }),
    spool(2, { left: 900, location: 'Atelier' }),
    spool(3, { left: 100, location: 'En commande' }),
    spool(4, { left: 1000, location: 'En commande' }),
  ]);
  const out = norm(html(card({}, h)));
  contains('header counts spools in stock only', out, '2 spools · 1.1 kg');
  contains('one spool below the default 200 g', out, '1 below 200 g');
  check('one tile marked low', count(out, 'class="spool low"'), 1);
  const dim = out.slice(out.indexOf('section dim'));
  check('the dimmed section comes last', out.indexOf('section dim') > out.indexOf('>Atelier<'), true);
  const first = norm(html(card({ dimmed_locations: ['Achats'] }, hassOf([spool(5, { location: 'Achats' }), spool(6, { location: 'Zone' })]))));
  check('a dimmed location goes last even when it sorts first', first.indexOf('>Achats<') > first.indexOf('>Zone<'), true);
  check('no percentage in the dimmed section', dim.includes('%'), false);
  check('dimmed spools are never marked low', dim.includes('spool low'), false);
  const none = norm(html(card({ dimmed_locations: [] }, h)));
  check('dimmed_locations: [] dims nothing', none.includes('section dim'), false);
  contains('then every spool counts', none, '4 spools');
  const thr = norm(html(card({ low_threshold: 1000 }, h)));
  contains('low_threshold is honoured', thr, '2 below 1,000 g');
}

{
  const h = hassOf([spool(1, { location: 'en commande' }), spool(2, { location: 'Atelier' })]);
  contains('dimmed locations match regardless of case', html(card({}, h)), 'section dim');
}

// ── Sections and sorting ─────────────────────────────────────────────────────

{
  const h = hassOf([
    spool(1, { location: 'Zeta' }), spool(2, { location: 'Alpha' }),
    spool(3, { location: '' }), spool(4, { location: 'Mid' }),
  ]);
  const order = (out) => [...out.matchAll(/class="loc">([^<]+)</g)].map((m) => m[1]).join(',');
  check('locations alphabetical, no location last', order(html(card({}, h))), 'Alpha,Mid,Zeta,No location');
  check('location_order first', order(html(card({ location_order: ['Zeta', 'Mid'] }, h))), 'Zeta,Mid,Alpha,No location');
}

{
  const h = hassOf([
    spool(1, { name: 'b', left: 900, material: 'PLA' }),
    spool(2, { name: 'a', left: 100, material: 'TPU' }),
    spool(3, { name: 'c', left: 500, material: 'ASA' }),
  ]);
  const names = (out) => [...out.matchAll(/class="name">([^<]+)</g)].map((m) => m[1]).join('');
  check('sort by name (default)', names(html(card({}, h))), 'abc');
  check('sort by remaining, least first', names(html(card({ sort: 'remaining' }, h))), 'acb');
  check('sort by material', names(html(card({ sort: 'material' }, h))), 'cba');
  check('an unknown sort falls back to name', names(html(card({ sort: 'colour' }, h))), 'abc');
}

{
  const h = hassOf([spool(1, { name: 'Old', archived: true }), spool(2, { name: 'New' })]);
  check('archived spools hidden by default', html(card({}, h)).includes('>Old<'), false);
  const shown = html(card({ show_archived: true }, h));
  contains('show_archived shows them', shown, '>Old<');
  contains('with a tag', shown, 'class="tag">Archived<');
}

// ── Grouping, colour families, filters ───────────────────────────────────────

{
  const fam = (hex) => {
    const c = card({ group_by: 'color' }, hassOf([spool(1, { hex })]));
    const m = /class="loc">([^<]+)</.exec(html(c));
    return m ? m[1] : '';
  };
  const cases = [
    ['000000', 'Black'], ['080707', 'Black'], ['FFFFFF', 'White and beige'], ['F6F6F6', 'White and beige'],
    ['E9E9E7', 'White and beige'], ['DCC7B2', 'White and beige'], ['969799', 'Grey'], ['4F4F4F', 'Grey'],
    ['63666A', 'Grey'], ['EA140E', 'Red'], ['ED646B', 'Red'], ['FFD10E', 'Yellow'], ['FEF406', 'Yellow'],
    ['2240AF', 'Blue'], ['4D9CE1', 'Blue'], ['02E601', 'Green'], ['6B7B3A', 'Green'],
    ['B19870', 'Brown and wood'], ['5C4033', 'Brown and wood'], ['7B3F3A', 'Brown and wood'], ['A0764F', 'Brown and wood'],
    ['FF8C00', 'Orange'], ['8E44AD', 'Purple'], ['FF69B4', 'Pink'],
  ];
  check('colour families', cases.filter(([h, f]) => fam(h) !== f).map(([h, f]) => `${h}:${fam(h)}≠${f}`).join(', '), '');
  const multi = card({ group_by: 'color' }, hassOf([spool(1, { attrs: { filament_multi_color_hexes: 'FF0000,0000FF' } })]));
  contains('multi-colour family', html(multi), '>Multi-colour<');
}

{
  const h = hassOf([
    spool(1, { name: 'r', material: 'PLA', vendor: 'Elegoo', hex: 'EA140E' }),
    spool(2, { name: 'w', material: 'PETG', vendor: 'Creality', hex: 'FFFFFF' }),
    spool(3, { name: 'k', material: 'PLA', vendor: 'eSun', hex: '000000' }),
    spool(4, { name: 'o', material: 'PLA', vendor: 'Elegoo', hex: 'FEF406', location: 'En commande' }),
    spool(5, { name: 'n', material: '', vendor: '', hex: '2240AF', drop: ['filament_material', 'filament_vendor_name'] }),
  ]);
  const secs = (cfg) => [...html(card(cfg, h)).matchAll(/class="loc">([^<]+)</g)].map((m) => m[1]).join(',');
  check('group by material, unknown last, dimmed kept apart', secs({ group_by: 'material' }), 'PETG,PLA,No material,En commande');
  check('group by vendor', secs({ group_by: 'vendor' }), 'Creality,Elegoo,eSun,No vendor,En commande');
  check('group by colour, in family order', secs({ group_by: 'color' }), 'White and beige,Black,Red,Blue,En commande');
  check('an unknown group_by falls back to location', secs({ group_by: 'size' }), 'Atelier,En commande');
  const names = (cfg) => [...html(card(cfg, h)).matchAll(/class="name">([^<]+)</g)].map((m) => m[1]).join('');
  check('sort by colour', names({ sort: 'color' }), 'wkrno');
  const blues = hassOf([spool(1, { name: 'x', hex: '2240AF' }), spool(2, { name: 'y', hex: '00CED1' }), spool(3, { name: 'z', hex: '4D9CE1' })]);
  check('sort by colour follows the hue within a family', [...html(card({ sort: 'color' }, blues)).matchAll(/class="name">([^<]+)</g)].map((m) => m[1]).join(''), 'yzx');
}

{
  const h = hassOf([
    spool(1, { name: 'a', material: 'PLA' }), spool(2, { name: 'b', material: 'PETG' }),
    spool(3, { name: 'c', material: 'PLA' }), spool(4, { name: 'd', material: 'ASA', location: 'En commande' }),
  ]);
  check('no filter buttons by default', html(card({}, h)).includes('class="filters"'), false);
  const c = card({ show_filters: true }, h);
  const out = html(c);
  contains('filter buttons shown', out, 'class="filters"');
  contains('a button per material with its count', out, 'data-value="pla">PLA <span>2</span>');
  check('dimmed materials get no button', out.includes('data-value="asa"'), false);
  c._onActivate({ composedPath: () => [{ getAttribute: (k) => ({ 'data-action': 'filter', 'data-value': 'petg' }[k]) }] });
  const f = norm(html(c));
  check('filtering keeps that material only', count(f, 'class="spool'), 1);
  contains('the filtered material is highlighted', f, 'class="chip on" data-action="filter" data-value="petg"');
  contains('the header follows the filter', f, '1 spool ·');
  c._setFilter('petg');
  check('the same button again clears the filter', count(html(c), 'class="spool'), 4);
  const one = card({ show_filters: true }, hassOf([spool(1), spool(2)]));
  check('no buttons for a single material', html(one).includes('class="filters"'), false);
}

// ── Drawing ──────────────────────────────────────────────────────────────────

{
  const h = hassOf([spool(1, { attrs: { filament_multi_color_hexes: 'FF0000,00FF00,0000FF', filament_multi_color_direction: 'coaxial' } })]);
  const out = html(card({}, h));
  check('coaxial multi-colour: one sector per colour', count(out, '<path d='), 3);
  contains('second colour drawn', out, 'stroke="#00FF00"');
  const h2 = hassOf([spool(1, { attrs: { filament_multi_color_hexes: 'FF0000,0000FF', filament_multi_color_direction: 'longitudinal' } })]);
  const out2 = html(card({}, h2));
  check('longitudinal multi-colour: bands, no sectors', count(out2, '<path d='), 0);
  contains('longitudinal band in the first colour', out2, 'stroke="#FF0000"');
  contains('longitudinal band in the second colour', out2, 'stroke="#0000FF"');
  const h3 = hassOf([spool(1, { attrs: { filament_multi_color_hexes: '' } })]);
  contains('an empty multi-colour list falls back on the colour', html(card({}, h3)), 'stroke="#EA140E"');
  const h4 = hassOf([spool(1, { hex: 'FF000080' })]);
  contains('an alpha channel becomes opacity', html(card({}, h4)), 'stroke-opacity="0.5"');
}

{
  const edge = (hex) => html(card({}, hassOf([spool(1, { hex })]))).includes('class="edge"');
  check('white gets an outline', edge('FFFFFF'), true);
  check('translucent gets an outline', edge('E9E9E7'), true);
  check('black gets an outline', edge('000000'), true);
  check('a mid red has none', edge('EA140E'), false);
  const thick = (left) => {
    const m = /<circle r="[\d.]+" fill="none" stroke="#EA140E" stroke-width="([\d.]+)"/.exec(html(card({}, hassOf([spool(1, { left })]))));
    return m ? parseFloat(m[1]) : 0;
  };
  check('the ring thins as the spool empties', thick(1000) > thick(500) && thick(500) > thick(100), true);
  check('an empty spool draws no filament', thick(0), 0);
}

// ── Translations ─────────────────────────────────────────────────────────────

{
  const h = hassOf([spool(1, { left: 640 }), spool(2, { left: 100 })], {}, 'fr');
  const out = norm(html(card({}, h)));
  contains('French title', out, '>Filaments<');
  contains('French count', out, '2 bobines');
  contains('French low stock', out, '1 sous 200 g');
  contains('French percentage', out, '64 %');
  contains('custom title', html(card({ title: 'Stock' }, h)), '>Stock<');
  check('an empty title hides it', html(card({ title: '' }, h)).includes('class="title"'), false);
}

// ── Re-rendering only when a Spoolman entity changes ─────────────────────────

{
  const h = hassOf([spool(1, { left: 500 })], { ...sensor('light.kitchen', 'on') });
  const c = card({}, h);
  const other = { ...h, states: { ...h.states, 'light.kitchen': { entity_id: 'light.kitchen', state: 'off', attributes: {} } } };
  check('an unrelated entity does not re-render', c.shouldUpdate(other), false);
  const changed = { ...h, states: { ...h.states, 'sensor.spoolman_spool_1': spool(1, { left: 400 }) } };
  check('a spool change re-renders', c.shouldUpdate(changed), true);
  const sib = { ...h, states: { ...h.states, ...sensor('sensor.spoolman_spool_1_used_percentage', '60') } };
  check('a sibling change re-renders', c.shouldUpdate(sib), true);
  const added = { ...h, states: { ...h.states, 'sensor.spoolman_spool_2': spool(2) } };
  check('a new spool re-renders', c.shouldUpdate(added), true);
  check('a language change re-renders', c.shouldUpdate({ ...h, language: 'fr', locale: { language: 'fr' } }), true);
  c.hass = changed;
  contains('the new value is drawn', norm(html(c)), '<b>400 g</b>');
}

// ── Click ────────────────────────────────────────────────────────────────────

{
  const h = hassOf([spool(7)]);
  let opened = null;
  globalThis.open = (url) => { opened = url; };
  const c = card({ spoolman_url: 'http://192.168.0.250:7912/' }, h);
  const tile = { getAttribute: (k) => ({ 'data-action': 'open', 'data-value': 'sensor.spoolman_spool_7' }[k]) };
  c._onActivate({ composedPath: () => [{}, tile] });
  check('click opens the spool in Spoolman', opened, 'http://192.168.0.250:7912/spool/show/7');
  const d = card({}, h);
  d._onActivate({ composedPath: () => [tile] });
  const ev = d.events.find((e) => e.type === 'hass-more-info');
  check('without URL, click opens more-info', ev && ev.detail && ev.detail.entityId, 'sensor.spoolman_spool_7');
}

// ── Layout ───────────────────────────────────────────────────────────────────

{
  const c = card({}, hassOf([spool(1)]));
  check('sections layout: full width by default', c.getGridOptions().columns, 12);
  check('sections layout: height follows the content', c.getGridOptions().rows, 'auto');
  check('getCardSize is a number', typeof c.getCardSize(), 'number');
  check('stub config', Card.getStubConfig().low_threshold, 200);
  contains('compact option', html(card({ compact: true }, hassOf([spool(1)]))), '<ha-card class="compact">');
  const empty = card({}, hassOf([]));
  contains('no spool: a message', html(empty), 'No Spoolman spool found');
}

// ── Editor ───────────────────────────────────────────────────────────────────

function editor(cfg, hass) {
  const listeners = {};
  const realCreate = document.createElement;
  document.createElement = (tag) => {
    const n = realCreate(tag);
    n.addEventListener = (type, fn) => { listeners[type] = fn; };
    return n;
  };
  const e = new Editor();
  try {
    e.setConfig(Object.freeze({ type: 'custom:ha-spool-shelf-card', ...cfg }));
    e.hass = hass;
  } finally { document.createElement = realCreate; }
  const fire = (value) => {
    e.events.length = 0;
    try { listeners['value-changed']({ detail: { value } }); } catch (err) { console.log('editor error:', err.message); }
    const ev = e.events.find((x) => x.type === 'config-changed');
    return ev && ev.detail ? ev.detail.config : null;
  };
  return { e, fire };
}

{
  const h = hassOf([spool(1, { location: 'Atelier' }), spool(2, { location: 'En commande' })]);
  const { e, fire } = editor({}, h);
  const data = e._form.data;
  check('editor shows the default threshold', data.low_threshold, 200);
  check('editor shows the default dimmed location', data.dimmed_locations.join(','), 'En commande');
  const names = e._form.schema.map((s) => s.name).join(',');
  check('editor covers every option', names, 'title,low_threshold,sort,group_by,show_filters,compact,show_archived,spoolman_url,location_order,dimmed_locations,entities');
  const locs = e._form.schema.find((s) => s.name === 'location_order').selector.select.options.map((o) => o.value).join(',');
  check('editor offers the known locations', locs, 'Atelier,En commande');

  check('untouched defaults send nothing', fire({ ...data }), null);
  const cfg = fire({ ...data, title: 'Stock', low_threshold: 150, sort: 'remaining', compact: true, spoolman_url: 'http://x:7912' });
  check('config-changed carries detail.config', cfg !== null, true);
  check('title written', cfg && cfg.title, 'Stock');
  check('threshold written', cfg && cfg.low_threshold, 150);
  check('sort written', cfg && cfg.sort, 'remaining');
  check('compact written', cfg && cfg.compact, true);
  check('url written', cfg && cfg.spoolman_url, 'http://x:7912');
  check('type kept', cfg && cfg.type, 'custom:ha-spool-shelf-card');
  const grouped = fire({ ...data, group_by: 'color', show_filters: true });
  check('group_by written', grouped && grouped.group_by, 'color');
  check('show_filters written', grouped && grouped.show_filters, true);
  check('defaults left out', cfg && ('dimmed_locations' in cfg || 'show_archived' in cfg), false);
  const cleared = fire({ ...data, title: 'Stock', low_threshold: 150, sort: 'remaining', compact: true, spoolman_url: 'http://x:7912', dimmed_locations: [] });
  check('an emptied dimmed list is kept as []', cleared && Array.isArray(cleared.dimmed_locations) && cleared.dimmed_locations.length, 0);
  const back = fire({ ...data, group_by: 'location', show_filters: false, low_threshold: 200, sort: 'name', compact: false, title: '', spoolman_url: '', dimmed_locations: ['En commande'] });
  check('back to defaults removes the keys', back && Object.keys(back).join(','), 'type');
}

{
  const h = hassOf([spool(1)], {}, 'fr');
  const { e } = editor({}, h);
  check('editor in French', e._form.schema[0].label, 'Titre');
  let renders = 0;
  const orig = e._render.bind(e);
  e._render = () => { renders++; orig(); };
  e.setConfig({ type: 'custom:ha-spool-shelf-card' });
  check('the echo of its own config does not rebuild the editor', renders, 0);
}

report();
