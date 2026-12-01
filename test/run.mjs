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
  const calls = [];
  return {
    states, language: lang, locale: { language: lang }, calls,
    callService: async (domain, service, data) => {
      calls.push({ domain, service, data });
      if (globalThis.__failNext) { globalThis.__failNext = false; throw new Error('boom'); }
    },
  };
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

{
  const tq = (o, cfg = {}) => html(card({ spool_view: 'three_quarter', ...cfg }, hassOf([spool(1, o)])));
  const out = tq({});
  check('front view by default', html(card({}, hassOf([spool(1)]))).includes('scale('), false);
  contains('three-quarter: flanges squeezed into ellipses', out, 'scale(0.52 1)');
  contains('three-quarter: the filament seen from the side in its colour', out, 'fill="#EA140E" class="side"');
  const width = (o) => { const m = /<path d="M-15 (-?[\d.]+)L/.exec(tq(o)); return m ? -parseFloat(m[1]) : 0; };
  check('three-quarter: the side shrinks as the spool empties', width({ left: 1000 }) > width({ left: 300 }), true);
  contains('three-quarter: an empty spool shows its barrel', tq({ left: 0 }), 'class="barrel"/>');
  check('three-quarter: an empty spool has no filament side', tq({ left: 0 }).includes('class="side"'), false);
  const coax = tq({ attrs: { filament_multi_color_hexes: 'FF0000,0000FF', filament_multi_color_direction: 'coaxial' } });
  contains('three-quarter coaxial: colours side by side', coax, 'stop-color="#0000FF"');
  contains('three-quarter longitudinal: the outer colour on the side', tq({ attrs: { filament_multi_color_hexes: 'FF0000,0000FF', filament_multi_color_direction: 'longitudinal' } }), 'fill="#0000FF" class="side"');
  check('three-quarter: white keeps its outline on the side', /<path d="[^"]+" class="edge"\/>/.test(tq({ hex: 'FFFFFF' })), true);
  check('an unknown view falls back to front', html(card({ spool_view: 'top' }, hassOf([spool(1)]))).includes('scale('), false);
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
  const c = card({ spoolman_url: 'http://192.168.0.250:7912/', tap_action: 'spoolman' }, h);
  const tile = { getAttribute: (k) => ({ 'data-action': 'open', 'data-value': 'sensor.spoolman_spool_7' }[k]) };
  c._onActivate({ composedPath: () => [{}, tile] });
  check('click opens the spool in Spoolman', opened, 'http://192.168.0.250:7912/spool/show/7');
  const d = card({ tap_action: 'spoolman' }, h);
  d._onActivate({ composedPath: () => [tile] });
  const ev = d.events.find((e) => e.type === 'hass-more-info');
  check('without URL, click opens more-info', ev && ev.detail && ev.detail.entityId, 'sensor.spoolman_spool_7');
  const m = card({ spoolman_url: 'http://x:7912', tap_action: 'more-info' }, h);
  m._onActivate({ composedPath: () => [tile] });
  check('tap_action more-info ignores the URL', !!m.events.find((e) => e.type === 'hass-more-info'), true);
  const menu = card({}, h);
  menu._onActivate({ composedPath: () => [tile] });
  check('by default a tap opens the menu', menu._menu, 'sensor.spoolman_spool_7');
  contains('the menu is drawn', html(menu), '<dialog');
}

// ── Menu: move, weight, archive ──────────────────────────────────────────────

const act = (c, action, value = '') => c._onActivate({
  type: 'click', composedPath: () => [{ getAttribute: (k) => ({ 'data-action': action, 'data-value': value }[k]) }],
});
const settle = () => new Promise((r) => setTimeout(r, 0));

{
  const h = hassOf([spool(7, { location: 'Atelier', left: 640 }), spool(8, { location: 'Garage' }), spool(9, { location: 'En commande' })]);
  const c = card({ location_order: ['Garage'] }, h);
  c._openMenu('sensor.spoolman_spool_7');
  const out = html(c);
  contains('menu offers the other locations', out, 'data-action="move" data-value="Garage"');
  contains('including dimmed ones', out, 'data-value="En commande"');
  check('but not the current one', out.includes('data-action="move" data-value="Atelier"'), false);
  contains('weight prefilled', out, 'class="weight" type="number" min="0" step="1" inputmode="decimal" value="640"');
  // An entity update while the menu is open must not wipe what is typed.
  c.hass = { ...h, states: { ...h.states, 'sensor.spoolman_spool_8': spool(8, { location: 'Garage', left: 10 }) } };
  check('no render while the menu is open', html(c) === out, true);
  act(c, 'move', 'Garage');
  await settle();
  const call = h.calls[0];
  check('move calls spoolman.patch_spool', call && `${call.domain}.${call.service}`, 'spoolman.patch_spool');
  check('with the numeric id and the location', call && JSON.stringify(call.data), '{"id":7,"location":"Garage"}');
  check('the menu closes after success', c._menu, null);
  contains('and the pending update is drawn', norm(html(c)), '<b>10 g</b>');
}

{
  const h = hassOf([spool(7, { left: 640 })]);
  const c = card({}, h);
  c._openMenu('sensor.spoolman_spool_7');
  await c._saveWeight(c._menuSpool(), '512.34');
  check('weight saved as remaining_weight', JSON.stringify(h.calls[0] && h.calls[0].data), '{"id":7,"remaining_weight":512.3}');
  c._openMenu('sensor.spoolman_spool_7');
  await c._saveWeight(c._menuSpool(), '-3');
  await c._saveWeight(c._menuSpool(), '');
  check('a negative or empty weight is not sent', h.calls.length, 1);
  await c._move(c._menuSpool(), '  ');
  await c._move(c._menuSpool(), 'atelier');
  check('an empty or unchanged location is not sent', h.calls.length, 1);
  await c._archive(c._menuSpool(), null);
  check('the first archive press only arms', h.calls.length, 1);
  await c._archive(c._menuSpool(), null);
  check('the second archives', JSON.stringify(h.calls[1] && h.calls[1].data), '{"id":7,"archived":true}');
  c._openMenu('sensor.spoolman_spool_7');
  globalThis.__failNext = true;
  await c._move(c._menuSpool(), 'Garage');
  check('a refused change keeps the menu open', c._menu, 'sensor.spoolman_spool_7');
  contains('and shows the error', html(c), 'Spoolman refused the change: boom');
  act(c, 'close');
  check('close button closes the menu', c._menu, null);
}

{
  const s = spool(4, { drop: [] });
  const h = hassOf([s]);
  h.states['sensor.spoolman_spool_4'] = { ...s, entity_id: 'sensor.renamed_spool' };
  const h2 = { ...h, states: { 'sensor.renamed_spool': { ...s, attributes: { ...s.attributes, id: undefined } } } };
  const c = card({ entities: ['sensor.renamed_spool'] }, h2);
  c._openMenu('sensor.renamed_spool');
  contains('a spool without id can only be opened', html(c), 'no Spoolman ID');
}

{
  const h = hassOf([spool(7, { left: 640 })]);
  const c = card({}, h);
  c._openMenu('sensor.spoolman_spool_7');
  const input = { tagName: 'INPUT', getAttribute: (k) => ({ 'data-action': 'save-weight' }[k]) };
  let prevented = false;
  c._onKey({ key: ' ', preventDefault: () => { prevented = true; }, composedPath: () => [input] });
  check('a space typed in a field stays a space', prevented, false);
  c.shadowRoot.querySelector = (sel) => (sel === '.weight' ? { value: '300' } : null);
  c._onActivate({ type: 'click', composedPath: () => [input] });
  await settle();
  check('a click in a field triggers nothing', h.calls.length, 0);
  c._onKey({ key: 'Enter', preventDefault: () => {}, composedPath: () => [input] });
  await settle();
  check('Enter in the weight field saves it', h.calls[0] && h.calls[0].data.remaining_weight, 300);
}

// ── Dryer ────────────────────────────────────────────────────────────────────

{
  const h = hassOf([
    spool(1, { name: 'In', location: 'Séchoir', left: 150, attrs: { extra_dried_at: '2026-11-28T09:00:00Z', extra_lot: 'A1' } }),
    spool(2, { name: 'Out', location: 'Atelier' }),
    spool(3, { name: 'Ordered', location: 'En commande' }),
  ], {
    ...sensor('sensor.dryer_t', '45.4', { unit_of_measurement: '°C' }),
    ...sensor('sensor.dryer_h', '18', { unit_of_measurement: '%' }),
  });
  Date.now = () => new Date('2026-11-28T12:30:00Z').getTime();
  const cfg = { dryer: { location: 'Séchoir', name: 'Sunlu S2', temperature_entity: 'sensor.dryer_t', humidity_entity: 'sensor.dryer_h', capacity: 2, since_field: 'dried_at' } };
  const c = card(cfg, h);
  const out = norm(html(c));
  check('the dryer comes before the sections', out.indexOf('class="dryer') < out.indexOf('class="section'), true);
  contains('dryer named', out, 'class="dname">Sunlu S2<');
  contains('temperature and humidity on its screen', out, 'class="screen">45 °C · 18 %<');
  contains('shown as heating above 30 °C', out, 'class="dryer warm"');
  const dry = out.slice(out.indexOf('class="dryer'), out.indexOf('class="section'));
  contains('its spool is inside', dry, '>In<');
  check('one free slot left of two', count(dry, 'data-action="dryer-pick"'), 1);
  contains('drying time from the extra field', dry, 'for 3 hr');
  check('the dryer spool is not repeated below', count(out, '>In<'), 1);
  contains('it counts in the stock', out, '2 spools');
  contains('and in the low stock alert', out, '1 below 200 g');
  const cool = norm(html(card(cfg, { ...h, states: { ...h.states, ...sensor('sensor.dryer_t', '22', { unit_of_measurement: '°C' }) } })));
  check('not heating at room temperature', cool.includes('dryer warm'), false);

  c._openMenu('sensor.spoolman_spool_2');
  contains('the dryer is offered first', html(c), 'class="btn dry" data-action="move" data-value="Séchoir">Sunlu S2<');
  await c._move(c._menuSpool(), 'Séchoir');
  const data = h.calls[0] && h.calls[0].data;
  check('entering the dryer stamps the start', data && data.extra && data.extra.dried_at, '2026-11-28T12:30:00.000Z');
  check('and keeps the other extra fields', data && data.extra && Object.keys(data.extra).join(','), 'dried_at');
  c._openMenu('sensor.spoolman_spool_1');
  await c._move(c._menuSpool(), 'Atelier');
  check('leaving the dryer does not touch the extra fields', JSON.stringify(h.calls[1] && h.calls[1].data), '{"id":1,"location":"Atelier"}');

  act(c, 'dryer-pick');
  const pick = html(c);
  contains('a free slot lists the spools to dry', pick, 'data-action="dry" data-value="sensor.spoolman_spool_2"');
  check('without the ones on order', pick.includes('data-action="dry" data-value="sensor.spoolman_spool_3"'), false);
  check('nor the one already inside', pick.includes('data-action="dry" data-value="sensor.spoolman_spool_1"'), false);
  act(c, 'dry', 'sensor.spoolman_spool_2');
  await settle();
  check('picking one moves it to the dryer', h.calls[2] && h.calls[2].data.location, 'Séchoir');
}

{
  const s1 = spool(1, { location: 'Séchoir', attrs: { extra_dried_at: 'x', extra_lot: 'A1' } });
  const h = hassOf([s1, spool(2, { location: 'Atelier', attrs: { extra_lot: 'B7' } })]);
  const c = card({ dryer: { location: 'Séchoir', since_field: 'dried_at' } }, h);
  c._openMenu('sensor.spoolman_spool_2');
  await c._move(c._menuSpool(), 'Séchoir');
  check('other extra fields are not sent back (Spoolman keeps them, resending would encode them twice)', JSON.stringify(Object.keys(h.calls[0].data.extra)), '["dried_at"]');
  const empty = norm(html(card({ dryer: { location: 'Box' } }, hassOf([spool(1)]))));
  check('an empty dryer without capacity shows one free slot', count(empty, 'data-action="dryer-pick"'), 1);
  check('no screen without sensors', empty.includes('class="screen"'), false);
  check('a dryer without location is ignored', html(card({ dryer: { name: 'x' } }, hassOf([spool(1)]))).includes('class="dryer'), false);
}

// ── Printer (Elegoo CANVAS) ──────────────────────────────────────────────────

const P = 'atelier_elegoo_cc2';
function canvas(slots, extra = {}) {
  const out = {};
  slots.forEach((sl, i) => {
    const n = i + 1;
    Object.assign(out,
      sensor(`sensor.${P}_a${n}_color`, sl ? sl.color : 'unavailable'),
      sensor(`sensor.${P}_a${n}_name`, sl ? sl.name : 'unavailable'),
      sensor(`sensor.${P}_a${n}_attributes`, sl ? sl.type : 'unavailable', sl && sl.brand ? { brand: sl.brand } : {}));
  });
  Object.assign(out, sensor(`binary_sensor.${P}_canvas_connected`, extra.canvas ?? 'on'), sensor(`sensor.${P}_active_tray_id`, extra.tray ?? '00'));
  return out;
}

{
  const h = hassOf([
    spool(1, { name: 'Noir', hex: '000000', material: 'PLA', location: 'CANVAS A1' }),
    spool(2, { name: 'Bleu clair', hex: '4D9CE1', material: 'PLA', location: 'Atelier' }),
    spool(3, { name: 'PETG Blanc', hex: 'FFFFFF', material: 'PETG', location: 'CANVAS A3' }),
    spool(4, { name: 'Jaune', hex: 'FEF406', material: 'PLA', location: 'En commande' }),
    spool(5, { name: 'Bleu PETG', hex: '4D9CE1', material: 'PETG', location: 'Atelier' }),
    spool(6, { name: 'Anthracite', hex: '303030', material: 'PLA', location: 'Atelier' }),
  ], canvas([
    { color: '#000000', type: 'PLA', name: 'Elegoo PLA', brand: 'Elegoo' },
    { color: '#4A99DE', type: 'PLA', name: 'Elegoo PLA', brand: 'Elegoo' },
    { color: '#E0201A', type: 'PLA', name: 'Elegoo PLA' },
    null,
  ], { tray: '01' }));
  const cfg = { printer: { prefix: `sensor.${P}_`, name: 'Centauri Carbon 2' } };
  const c = card(cfg, h);
  const out = norm(html(c));
  const box = out.slice(out.indexOf('class="printer'), out.indexOf('class="section'));
  contains('printer box named', box, 'class="dname">Centauri Carbon 2<');
  check('four slots', (box.match(/class="pslot( active)?"/g) || []).length, 4);
  contains('the spool Spoolman puts in A1 is drawn there', box, '>Noir<');
  check('and not repeated below', count(out, '>Noir<'), 1);
  contains('A2: filament the printer reports but Spoolman does not place', box, 'Not assigned in Spoolman');
  contains('with the closest spool suggested', box, 'class="suggest">Bleu clair<');
  const list = out.slice(out.indexOf('class="section'));
  contains('the guessed spool is marked in the list with its slot', list, 'data-action="assign-slot" data-value="2|sensor.spoolman_spool_2"');
  contains('a close match gets a plain badge', list, 'title="Probably in A2: tap to assign it">A2<');
  check('only that spool is marked', count(list, 'class="slottag'), 1);
  contains('A3: a spool whose type and colour differ is flagged', box, 'The printer reports another filament');
  contains('A4: empty slot', box, '>Empty<');
  contains('the slot printing is highlighted', box, 'class="pslot active"><div class="plabel">A2 · Printing<');
  contains('slot spools count in the stock', out, '5 spools');

  act(c, 'slot', '2');
  const pick = html(c);
  contains('a slot without spool asks which one', pick, 'Which spool is in A2?');
  contains('with what the printer reports', pick, 'Printer: Elegoo PLA');
  const order = [...pick.matchAll(/data-action="assign" data-value="sensor\.spoolman_spool_(\d)"/g)].map((m) => m[1]).join(',');
  check('closest first: same type and colour, then same type, then same colour', order, '2,6,5');
  contains('the matching spool is marked', pick, 'data-value="sensor.spoolman_spool_2" data-match="matches"');
  check('a spool of another type is not marked as matching', pick.includes('data-value="sensor.spoolman_spool_5" data-match'), false);
  check('spools already in a slot are not offered', pick.includes('data-action="assign" data-value="sensor.spoolman_spool_1"'), false);
  check('nor spools on order', pick.includes('data-action="assign" data-value="sensor.spoolman_spool_4"'), false);
  act(c, 'assign', 'sensor.spoolman_spool_2');
  await settle();
  check('assigning moves the spool to CANVAS A2', JSON.stringify(h.calls[0] && h.calls[0].data), '{"id":2,"location":"CANVAS A2"}');

  act(c, 'slot', '1');
  check('a slot with a spool opens its menu', c._menu, 'sensor.spoolman_spool_1');
  const menu = html(c);
  contains('the menu offers the other slots', menu, 'data-action="assign-here" data-value="2">A2<');
  check('but not its own slot', menu.includes('data-action="assign-here" data-value="1"'), false);
  check('slot locations are not listed twice', menu.includes('data-action="move" data-value="CANVAS A3"'), false);
}

{
  const h = hassOf([
    spool(1, { name: 'Old', location: 'CANVAS A1' }),
    spool(2, { name: 'New', location: 'Atelier' }),
  ], canvas([{ color: '#EA140E', type: 'PLA' }, null, null, null]));
  const c = card({ printer: { prefix: P, storage_location: 'Atelier' } }, h);
  c._openMenu('sensor.spoolman_spool_2');
  await c._assign(c._menuSpool(), 1);
  check('the spool already in the slot goes to storage first', JSON.stringify(h.calls.map((x) => x.data)), '[{"id":1,"location":"Atelier"},{"id":2,"location":"CANVAS A1"}]');
  const h2 = hassOf([spool(1, { location: 'CANVAS A1' }), spool(2, { location: 'Atelier' })], canvas([null, null, null, null]));
  const c2 = card({ printer: { prefix: P } }, h2);
  c2._openMenu('sensor.spoolman_spool_2');
  await c2._assign(c2._menuSpool(), 1);
  check('without storage_location the old spool loses the slot location', JSON.stringify(h2.calls.map((x) => x.data)), '[{"id":1,"location":""},{"id":2,"location":"CANVAS A1"}]');
  const h3 = hassOf([spool(1, { location: 'CANVAS A1' }), spool(3, { location: 'CANVAS A1' }), spool(2, { location: 'Atelier' })], canvas([null, null, null, null]));
  const c3 = card({ printer: { prefix: P, storage_location: 'Atelier' } }, h3);
  c3._openMenu('sensor.spoolman_spool_2');
  await c3._assign(c3._menuSpool(), 1);
  check('every spool already in the slot leaves it', JSON.stringify(h3.calls.map((x) => x.data)), '[{"id":1,"location":"Atelier"},{"id":3,"location":"Atelier"},{"id":2,"location":"CANVAS A1"}]');
  const h4 = hassOf([spool(1, { location: 'CANVAS A1' }), spool(2, { location: 'Atelier' })], canvas([null, null, null, null]));
  const c4 = card({ printer: { prefix: P } }, h4);
  c4._openMenu('sensor.spoolman_spool_1');
  await c4._assign(c4._menuSpool(), 1);
  check('the spool put back in its own slot is not moved out', JSON.stringify(h4.calls.map((x) => x.data)), '[]');
}

{
  // previous_field notes where a spool came from and puts it back there.
  const pf = { prefix: P, previous_field: 'previous_location' };
  const h = hassOf([
    spool(1, { location: 'CANVAS A1', attrs: { extra_previous_location: '"Étagère"' } }),
    spool(2, { location: 'Tiroir' }),
    spool(3, { location: 'CANVAS A2' }),
    spool(4, { location: '' , drop: ['location'] }),
  ], canvas([null, null, null, null]));
  const c = card({ printer: pf }, h);
  c._openMenu('sensor.spoolman_spool_2');
  await c._assign(c._menuSpool(), 1);
  check('the spool leaving the slot goes back where it was, note cleared',
    JSON.stringify(h.calls[0].data), '{"id":1,"location":"Étagère","extra":{"previous_location":""}}');
  check('the spool entering the slot notes where it comes from',
    JSON.stringify(h.calls[1].data), '{"id":2,"location":"CANVAS A1","extra":{"previous_location":"Tiroir"}}');
  h.calls.length = 0;
  c._openMenu('sensor.spoolman_spool_3');
  await c._assign(c._menuSpool(), 3);
  check('a spool only changing slot keeps its note', JSON.stringify(h.calls[0].data), '{"id":3,"location":"CANVAS A3"}');
  h.calls.length = 0;
  c._openMenu('sensor.spoolman_spool_4');
  await c._assign(c._menuSpool(), 4);
  check('a spool without location notes an empty one', JSON.stringify(h.calls[0].data), '{"id":4,"location":"CANVAS A4","extra":{"previous_location":""}}');

  const h2 = hassOf([spool(1, { location: 'CANVAS A1', attrs: { extra_previous_location: '"Étagère"' } }), spool(2, { location: 'Tiroir' })], canvas([null, null, null, null]));
  const c2 = card({ printer: { ...pf, storage_location: 'Bac' } }, h2);
  c2._openMenu('sensor.spoolman_spool_2');
  await c2._assign(c2._menuSpool(), 1);
  check('storage_location wins over the note', h2.calls[0].data.location, 'Bac');

  const h3 = hassOf([spool(1, { location: 'CANVAS A1', attrs: { extra_previous_location: '""' } }), spool(5, { location: 'CANVAS A2' })], canvas([null, null, null, null]));
  const c3 = card({ printer: pf }, h3);
  c3._openMenu('sensor.spoolman_spool_1');
  const m = html(c3);
  contains('a spool in a slot with a note offers to put it back', m, 'data-action="put-back"');
  contains('an empty note reads as no location', m, '>Back to No location<');
  act(c3, 'put-back');
  await settle();
  check('putting back moves it and clears the note', JSON.stringify(h3.calls[0].data), '{"id":1,"location":"","extra":{"previous_location":""}}');
  c3._openMenu('sensor.spoolman_spool_5');
  check('no put back without a note', html(c3).includes('data-action="put-back"'), false);
  const c4 = card({ printer: { prefix: P } }, h3);
  c4._openMenu('sensor.spoolman_spool_1');
  check('no put back without previous_field', html(c4).includes('data-action="put-back"'), false);
}

{
  // A spool can leave its location without going anywhere, and a slot spool can be swapped.
  const pf = { prefix: P, previous_field: 'previous_location', storage_location: 'Atelier' };
  const h = hassOf([
    spool(1, { name: 'Noir', location: 'CANVAS A1', attrs: { extra_previous_location: '"Étagère"' } }),
    spool(2, { name: 'Blanc', location: 'CANVAS A2' }),
    spool(3, { name: 'Rouge', location: 'Tiroir' }),
    spool(4, { name: 'Vert', location: '', drop: ['location'] }),
  ], canvas([null, null, null, null]));
  const c = card({ printer: pf }, h);
  c._openMenu('sensor.spoolman_spool_3');
  contains('a placed spool offers No location', html(c), 'data-action="clear-location">No location<');
  check('a spool outside a slot has no swap button', html(c).includes('data-action="swap"'), false);
  act(c, 'clear-location');
  await settle();
  check('No location empties the location only', JSON.stringify(h.calls[0].data), '{"id":3,"location":""}');
  check('and closes the menu', c._menu, null);
  h.calls.length = 0;
  c._openMenu('sensor.spoolman_spool_4');
  check('a spool without location has no such button', html(c).includes('data-action="clear-location"'), false);
  c._openMenu('sensor.spoolman_spool_1');
  act(c, 'clear-location');
  await settle();
  check('taking a spool out of a slot clears its note', JSON.stringify(h.calls[0].data), '{"id":1,"location":"","extra":{"previous_location":""}}');
  h.calls.length = 0;
  c._openMenu('sensor.spoolman_spool_2');
  check('no note to clear when there is none', await c._clearLocation(c._menuSpool()) && JSON.stringify(h.calls[0].data), '{"id":2,"location":""}');
  h.calls.length = 0;

  c._openMenu('sensor.spoolman_spool_1');
  contains('a slot spool offers to put another one there', html(c), 'data-action="swap" data-value="1">Put another spool in A1<');
  act(c, 'swap', '1');
  check('swap opens the slot picker', c._menu, '@slot:1');
  const pick = html(c);
  contains('which lists the spools outside the slots', pick, 'data-action="assign" data-value="sensor.spoolman_spool_3"');
  check('not the one already there', pick.includes('data-action="assign" data-value="sensor.spoolman_spool_1"'), false);
  act(c, 'assign', 'sensor.spoolman_spool_3');
  await settle();
  check('the old spool goes to storage and the new one in A1', JSON.stringify(h.calls.map((x) => x.data)),
    '[{"id":1,"location":"Atelier","extra":{"previous_location":""}},{"id":3,"location":"CANVAS A1","extra":{"previous_location":"Tiroir"}}]');

  const hf = hassOf([spool(1, { location: 'CANVAS A2' })], canvas([null, null, null, null]), 'fr');
  const cf = card({ printer: { prefix: P } }, hf);
  cf._openMenu('sensor.spoolman_spool_1');
  const mf = html(cf);
  contains('French swap label', mf, '>Mettre une autre bobine en A2<');
  contains('French no location button', mf, 'data-action="clear-location">Sans emplacement<');
}

{
  // Two spools in Spoolman for the same slot: the one the printer reports wins.
  const h = hassOf([
    spool(5, { name: 'CR-PETG Blanc', material: 'PETG', hex: 'FFFFFF', location: 'CANVAS A1' }),
    spool(11, { name: 'Rouge franc', material: 'PLA', hex: 'EA140E', location: 'CANVAS A1' }),
  ], canvas([{ color: '#F72221', type: 'PLA' }, null, null, null]));
  const c = card({ printer: { prefix: P } }, h);
  check('the spool closest to the slot is shown in it', String(c._spoolInSlot(1, c._all).id), '11');
  const h2 = hassOf([
    spool(5, { name: 'CR-PETG Blanc', material: 'PETG', hex: 'FFFFFF', location: 'CANVAS A1' }),
    spool(11, { name: 'Rouge franc', material: 'PLA', hex: 'EA140E', location: 'CANVAS A1' }),
  ], canvas([{ color: '#FFFFFF', type: 'PETG' }, null, null, null]));
  const c2 = card({ printer: { prefix: P } }, h2);
  check('whatever the order in Spoolman', String(c2._spoolInSlot(1, c2._all).id), '5');
}

{
  const off = {};
  [1, 2, 3, 4].forEach((n) => Object.assign(off, sensor(`sensor.${P}_a${n}_color`, 'unavailable'), sensor(`sensor.${P}_a${n}_attributes`, 'unavailable')));
  Object.assign(off, sensor(`binary_sensor.${P}_canvas_connected`, 'unavailable'), sensor(`sensor.${P}_active_tray_id`, 'unavailable'));
  const out = norm(html(card({ printer: { prefix: P } }, hassOf([spool(1, { name: 'Kept', location: 'CANVAS A2' })], off))));
  contains('an offline printer says so', out, 'Printer offline');
  contains('and is drawn faded', out, 'class="printer off"');
  contains('Spoolman still shows what is in its slots', out, '>Kept<');
  check('no slot is marked printing', out.includes('pslot active'), false);
  const canvasOff = norm(html(card({ printer: { prefix: P } }, hassOf([], canvas([null, null, null, null], { canvas: 'off', tray: 'unavailable' })))));
  contains('a disconnected CANVAS says so', canvasOff, 'CANVAS not connected');
  check('custom location prefix', html(card({ printer: { prefix: P, location_prefix: 'Imprimante' } }, hassOf([spool(1, { name: 'Z', location: 'Imprimante A4' })], canvas([null, null, null, null])))).includes('class="pslot'), true);
  check('a printer without prefix is ignored', html(card({ printer: { name: 'x' } }, hassOf([spool(1)]))).includes('class="printer'), false);
}

{
  const h = hassOf([spool(1, { name: 'Bleu', hex: '2240AF', material: 'PLA', location: 'Atelier' })],
    canvas([{ color: '#EA140E', type: 'PLA' }, { color: '#FFFFFF', type: 'PLA+' }, null, null]));
  const out = html(card({ printer: { prefix: P } }, h));
  const a1 = out.slice(out.indexOf('<div class="plabel">A1'), out.indexOf('<div class="plabel">A2'));
  contains('the closest spool is suggested even when far, with a question mark', a1, 'class="suggest">Bleu ?<');
  check('and its badge in the list says so', /class="slottag weak"[^>]*>A1 \?</.test(out), true);
  const h2 = hassOf([spool(1, { name: 'Blanc', hex: 'FFFFFF', material: 'PLA', location: 'Atelier' })],
    canvas([{ color: '#EA140E', type: 'PLA' }, { color: '#FFFFFF', type: 'PLA+' }, null, null]));
  const out2 = html(card({ printer: { prefix: P } }, h2));
  contains('PLA+ reported matches a PLA spool', out2, 'class="suggest">Blanc<');
}

{
  // Two white slots, one white spool: it goes to one slot, the other gets the next closest.
  const h = hassOf([
    spool(1, { name: 'Blanc', hex: 'FFFFFF', material: 'PLA', location: 'Atelier' }),
    spool(2, { name: 'Blanc mat', hex: 'F6F6F6', material: 'PLA', location: 'Atelier' }),
    spool(3, { name: 'Jaune', hex: 'FEF406', material: 'PLA', location: 'En commande' }),
  ], canvas([{ color: '#FFFFFF', type: 'PLA' }, { color: '#F7F7F7', type: 'PLA' }, { color: '#FEF406', type: 'PLA' }, null]));
  const c = card({ printer: { prefix: P } }, h);
  const out = html(c);
  contains('A1 gets the exact white', out, 'data-value="1|sensor.spoolman_spool_1"');
  contains('A2 gets the other white', out, 'data-value="2|sensor.spoolman_spool_2"');
  check('a spool on order is never guessed', out.includes('|sensor.spoolman_spool_3"'), false);
  check('one badge per spool', count(out, 'class="slottag'), 2);
  act(c, 'assign-slot', '2|sensor.spoolman_spool_2');
  await settle();
  check('tapping the badge assigns the spool to that slot', JSON.stringify(h.calls[0] && h.calls[0].data), '{"id":2,"location":"CANVAS A2"}');
  const none = html(card({ printer: { prefix: P } }, hassOf([spool(1, { location: 'CANVAS A1' })], canvas([{ color: '#FF0000', type: 'PLA' }, null, null, null]))));
  check('a slot Spoolman fills gives no badge', none.includes('class="slottag'), false);
  check('no printer, no badge', html(card({}, h)).includes('class="slottag'), false);
}

// ── Bambu Lab AMS ────────────────────────────────────────────────────────────

function tray(id, o = {}) {
  return sensor(id, o.empty ? 'Empty' : (o.name ?? 'Bambu PLA Basic'), {
    color: o.empty ? '#00000000' : (o.color ?? '#FF0000FF'), cols: o.cols ?? [o.color ?? '#FF0000FF'],
    type: o.empty ? '' : (o.type ?? 'PLA'), empty: !!o.empty, active: !!o.active, remain: o.remain ?? -1, name: o.empty ? '' : (o.name ?? 'Bambu PLA Basic'),
  });
}

{
  const T = (u, n) => `sensor.x1c_ams_${u}_tray_${n}`;
  const h = hassOf([
    spool(1, { name: 'Rouge', hex: 'FF0000', material: 'PLA', location: 'AMS A1' }),
    spool(2, { name: 'Vert', hex: '00AE42', material: 'PETG', location: 'Atelier' }),
    spool(3, { name: 'Gris', hex: '8E9089', material: 'PLA', location: 'AMS B4' }),
  ], {
    ...tray(T(1, 1), { active: true, remain: 80 }),
    ...tray(T(1, 2), { color: '#00AE42FF', type: 'PETG', name: 'Bambu PETG HF', remain: 55 }),
    ...tray(T(1, 3), { empty: true }),
    ...tray(T(1, 4), { cols: ['#FF0000FF', '#0000FFFF'], color: '#FF0000FF', name: 'Bambu PLA Silk Multi' }),
    ...tray(T(2, 1), { empty: true }), ...tray(T(2, 2), { empty: true }), ...tray(T(2, 3), { empty: true }),
    ...tray(T(2, 4), { color: '#8E9089FF' }),
    ...tray('sensor.x1c_externalspool_external_spool', { color: '#FFFFFFFF', name: 'Generic PLA' }),
  });
  const slots = [1, 2, 3, 4].map((n) => T(1, n)).concat([1, 2, 3, 4].map((n) => T(2, n)), ['sensor.x1c_externalspool_external_spool']);
  const c = card({ printer: { name: 'X1C', slots } }, h);
  const out = norm(html(c));
  const box = out.slice(out.indexOf('class="printer'), out.indexOf('class="section'));
  check('two AMS and the external spool: three units', (box.match(/class="punit[ "]/g) || []).length, 3);
  const labels = [...box.matchAll(/class="plabel">([^<·]+)/g)].map((m) => m[1].trim()).join(',');
  check('slots labelled A1 to B4, then Ext', labels, 'A1,A2,A3,A4,B1,B2,B3,B4,Ext');
  contains('the AMS location prefix by default', box, '>Rouge<');
  contains('a spool in AMS B4 is drawn there', box, '>Gris<');
  contains('the active tray from its attribute', box, 'class="pslot active"><div class="plabel">A1 · Printing<');
  contains('a tray Spoolman does not know shows the filament name', box, '>Bambu PETG HF<');
  contains('with the closest spool suggested', box, 'class="suggest">Vert<');
  check('an empty tray shows as empty', count(box, '>Empty<'), 4);
  contains('a multi-colour tray draws each colour', box, 'stroke="#0000FF"');
  contains('the remain percentage goes into what the printer reports', box, 'title="Printer: Bambu PETG HF · 55%"');
  contains('the spool feeding the printer turns', box, 'class="reel turn"');
  check('only that one', count(box, 'reel turn'), 1);
  c._openMenu('sensor.spoolman_spool_2');
  contains('the menu offers AMS slots by their label', html(c), 'data-action="assign-here" data-value="5">B1<');
  await c._assign(c._menuSpool(), 5);
  check('assigning to B1 moves it to AMS B1', JSON.stringify(h.calls[0] && h.calls[0].data), '{"id":2,"location":"AMS B1"}');
}

{
  const T = (n) => `sensor.p1s_ams_tray_${n}`;
  const h = hassOf([spool(1, { name: 'R', location: 'AMS A1' })], {
    ...tray(T(1)), ...tray(T(2), { empty: true }), ...tray(T(3), { empty: true }), ...tray(T(4), { empty: true }),
  });
  const out = norm(html(card({ printer: { prefix: 'p1s_ams' } }, h)));
  contains('a Bambu prefix finds its trays', out, '>R<');
  contains('and is named AMS by default', out, 'class="dname">AMS<');
}

{
  const h = hassOf([], {
    ...sensor('sensor.u_tray_1', 'Bambu PLA Basic', { color: '#FF0000FF', type: 'PLA', empty: true }),
    ...sensor('sensor.u_tray_2', '', { color: '#00000000', type: '' }),
  });
  const out = html(card({ printer: { slots: ['sensor.u_tray_1', 'sensor.u_tray_2'] } }, h));
  check('a tray flagged empty is empty even with a colour left', count(out, '>Empty<'), 2);
  check('a fully transparent colour is no filament', out.includes('stroke="#000000"'), false);
}

// ── CANVAS layout, unplugged CANVAS ─────────────────────────────────────────

{
  const h = hassOf([spool(1, { name: 'One', location: 'CANVAS A1' }), spool(2, { name: 'Four', location: 'CANVAS A4' })],
    canvas([{ color: '#000000', type: 'PLA' }, { color: '#FFFFFF', type: 'PLA' }, { color: '#EA140E', type: 'PLA' }, { color: '#2240AF', type: 'PLA' }], { tray: '1' }));
  const row = norm(html(card({ printer: { prefix: P } }, h)));
  const order = (out) => [...out.matchAll(/class="plabel">(A\d)/g)].map((m) => m[1]).join('');
  check('in a row by default', order(row), 'A1A2A3A4');
  check('no 2 x 2 grid by default', row.includes('punit canvas'), false);
  const grid = norm(html(card({ printer: { prefix: P, layout: 'canvas' } }, h)));
  check('canvas layout: A1 A4 over A2 A3', order(grid), 'A1A4A2A3');
  contains('canvas layout: two columns', grid, 'class="punit canvas" style="--n:2"');
  contains('canvas layout: a left spool turns the other way', grid, 'class="reel turn ccw"');
  const off = norm(html(card({ printer: { prefix: P } }, hassOf([spool(1, { location: 'CANVAS A1' })],
    canvas([{ color: '#000000', type: 'PLA' }, null, null, null], { canvas: 'off', tray: '0' })))));
  contains('an unplugged CANVAS is faded', off, 'class="printer unlinked"');
  check('and nothing turns', off.includes('reel turn'), false);
  check('nor is marked printing', off.includes('pslot active'), false);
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
  check('editor covers every option', names, 'title,low_threshold,sort,group_by,show_filters,spool_view,compact,show_archived,spoolman_url,tap_action,printer,dryer,location_order,dimmed_locations,entities');
  const locs = e._form.schema.find((s) => s.name === 'location_order').selector.select.options.map((o) => o.value).join(',');
  const ep = editor({}, { ...h, states: { ...h.states, ...canvas([null, null, null, null]) } }).e;
  const prefixes = ep._form.schema.find((s) => s.name === 'printer').schema[0].selector.select.options.map((o) => o.value).join(',');
  check('editor detects the Elegoo prefix', prefixes, P);
  const eb = editor({}, { ...h, states: { ...h.states, ...sensor('sensor.x1c_ams_1_tray_1', 'Bambu PLA Basic', { color: '#FF0000FF', type: 'PLA', empty: false }) } }).e;
  const bp = eb._form.schema.find((s) => s.name === 'printer').schema[0].selector.select.options.map((o) => o.label).join(',');
  check('editor detects a Bambu Lab AMS', bp, 'Bambu Lab AMS · x1c_ams_1');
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
  const view = fire({ ...data, spool_view: 'three_quarter' });
  check('spool_view written', view && view.spool_view, 'three_quarter');
  const pr = fire({ ...data, printer: { prefix: ' atelier_elegoo_cc2 ', location_prefix: '', name: '', layout: 'row', slots: [] } });
  check('printer written, defaults left out', pr && JSON.stringify(pr.printer), '{"prefix":"atelier_elegoo_cc2"}');
  const nopr = fire({ ...data, printer: { name: 'CC2' } });
  check('a printer without prefix is dropped', nopr && 'printer' in nopr, false);
  const ams = fire({ ...data, printer: { slots: ['sensor.x1c_ams_1_tray_1', 'sensor.x1c_ams_1_tray_2'], layout: 'canvas', storage_location: 'Shelf' } });
  check('slot list, layout and storage written', ams && JSON.stringify(ams.printer), '{"storage_location":"Shelf","slots":["sensor.x1c_ams_1_tray_1","sensor.x1c_ams_1_tray_2"],"layout":"canvas"}');
  const pv = fire({ ...data, printer: { prefix: P, previous_field: ' previous_location ' } });
  check('the previous field is written trimmed', pv && pv.printer.previous_field, 'previous_location');
  const dried = fire({ ...data, tap_action: 'spoolman', dryer: { location: ' Séchoir ', name: '', capacity: '2', temperature_entity: 'sensor.t' } });
  check('tap_action written', dried && dried.tap_action, 'spoolman');
  check('dryer written without empty fields', dried && JSON.stringify(dried.dryer), '{"location":"Séchoir","temperature_entity":"sensor.t","capacity":2}');
  const nodry = fire({ ...data, dryer: { name: 'Sunlu' } });
  check('a dryer without location is dropped', nodry && 'dryer' in nodry, false);
  check('defaults left out', cfg && ('dimmed_locations' in cfg || 'show_archived' in cfg), false);
  const cleared = fire({ ...data, title: 'Stock', low_threshold: 150, sort: 'remaining', compact: true, spoolman_url: 'http://x:7912', dimmed_locations: [] });
  check('an emptied dimmed list is kept as []', cleared && Array.isArray(cleared.dimmed_locations) && cleared.dimmed_locations.length, 0);
  const back = fire({ ...data, printer: {}, spool_view: 'front', tap_action: 'menu', dryer: {}, group_by: 'location', show_filters: false, low_threshold: 200, sort: 'name', compact: false, title: '', spoolman_url: '', dimmed_locations: ['En commande'] });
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
