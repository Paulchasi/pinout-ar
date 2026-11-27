// pinout.js — lógica compartida del visor de pines (3D, 2D y AR sobre el libro)
// Libro «Arquitectura de hardware programable» (UPS). Datos: JSON de pines por plataforma (ver loadData)

export const COLORS = {
  power: '#D55E00', ground: '#7F7F7F', reset_prog: '#CC79A7', oscillator: '#F0E442',
  analog: '#009E73', serial: '#0072B2', pwm_timer: '#E69F00', gpio: '#56B4E9',
  interrupt: '#56B4E9', other: '#9AA0A6', reserved: '#3C4043'
};
export const CAT_LABEL = {
  power: 'Alimentación', ground: 'Tierra', reset_prog: 'Reset y programación', oscillator: 'Oscilador',
  analog: 'Analógica', serial: 'Comunicación serie', pwm_timer: 'PWM, CCP y timers', gpio: 'E/S digital',
  interrupt: 'Interrupción', other: 'Otros', reserved: 'Reservado (no usar)'
};
const GROUP_CAT = {
  'Alimentacion': 'power', 'Alimentación': 'power', 'ADC': 'analog', 'Comparadores/DAC/VREF': 'analog',
  'EUSART1': 'serial', 'EUSART2': 'serial', 'MSSP1': 'serial', 'MSSP2': 'serial', 'CCP/PWM': 'pwm_timer',
  'Timers': 'pwm_timer', 'Interrupciones': 'gpio', 'Oscilador': 'oscillator', 'ICSP/Reset': 'reset_prog',
  'Otros': 'other', 'E/S digital': 'gpio', 'ECAN': 'serial', 'MSSP': 'serial',
  'ADC1': 'analog', 'ADC2': 'analog', 'DAC': 'analog', 'Táctil': 'other', 'RTC': 'other', 'Reloj': 'oscillator',
  'JTAG': 'reset_prog', 'UART0': 'serial', 'UART1': 'serial', 'UART2': 'serial', 'SPI': 'serial', 'SD/SDIO': 'serial',
  'Ethernet': 'serial', 'Reset/Arranque': 'reset_prog', 'Flash interna': 'reserved'
};
const FILTER_ORDER = ['Alimentación', 'ADC', 'ADC1', 'ADC2', 'DAC', 'Comparadores/DAC/VREF', 'Táctil', 'EUSART1', 'EUSART2',
  'UART0', 'UART1', 'UART2', 'MSSP', 'MSSP1', 'MSSP2', 'SPI', 'SD/SDIO', 'ECAN', 'Ethernet', 'CCP/PWM', 'Timers', 'Interrupciones',
  'Oscilador', 'Reloj', 'RTC', 'ICSP/Reset', 'JTAG', 'Reset/Arranque', 'Flash interna', 'Otros'];
export const filtersOf = data => {
  const present = new Set(data.pins.flatMap(p => p.functions.map(f => normGroup(f.filter_group))));
  return [...FILTER_ORDER.filter(f => present.has(f)), ...[...present].filter(f => !FILTER_ORDER.includes(f) && f !== 'E/S digital')];
};
const DIR = { io: 'E/S', in: 'Entrada', out: 'Salida', power: 'Alimentación' };
const LEVEL = { critical: 'Crítico', caution: 'Atención', info: 'Info' };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const normGroup = g => g === 'Alimentacion' ? 'Alimentación' : g;

export async function loadData(cfg) {
  const [data, anc] = await Promise.all([
    fetch(cfg.data).then(r => r.json()),
    fetch(cfg.anchors).then(r => r.json())]);
  const pins = {};
  data.pins.forEach(p => { pins[p.package_pin] = p; });
  const config = {};
  data.config_options.forEach(c => { if (c.id === 'PBADEN' || Object.values(c.values).some(v => (v.pins || []).length)) config[c.id] = c.unprogrammed_value; });
  return { data, anchors: anc.anchors, pins, state: { config, filter: '', practice: '', selected: null } };
}

export const isActive = (fn, cfg) => !fn.condition || cfg[fn.condition.config] === fn.condition.value;

export function pinState(pin, st) {
  // devuelve {match, color} según filtro / práctica activos
  const active = pin.functions.filter(f => isActive(f, st.config));
  let match = true, color = COLORS[pin.color_category];
  if (st.filter) {
    match = active.some(f => normGroup(f.filter_group) === st.filter);
    color = COLORS[GROUP_CAT[st.filter]] || color;
  }
  if (st.practice) match = match && pin.practices.some(u => u.id === st.practice);
  return { match, color: match ? color : '#3a3a3c' };
}

function resetText(pin, cfg) {
  const r = pin.reset_state || {};
  if (pin.package_pin === 1) return cfg.MCLRE === 1 ? 'MCLR (reset externo activo en bajo); RE3 deshabilitado (MCLRE = 1).' : 'RE3, solo entrada digital (MCLRE = 0).';
  if (r.strapping) return `Pin de arranque (strapping): ${r.strapping.toLowerCase()} interno durante el reset; después queda libre como E/S.`;
  if (!r.mode) return '—';
  let mode = r.mode;
  const pb = 'PBADEN' in cfg && /^RB[0-5]$/.test(pin.primary_name);
  if (pb) mode = cfg.PBADEN === 1 ? 'analog' : 'digital';
  const m = mode === 'analog' ? 'entrada analógica' : 'digital';
  const dir = r.direction === 'input' ? 'entrada' : '';
  const why = pb ? ` (PBADEN = ${cfg.PBADEN})` : (r.controlled_by ? ` (${r.controlled_by})` : '');
  return `${dir ? dir + ', ' : ''}${m}${why}${r.note && !pb ? '. ' + r.note : ''}`;
}

function srcList(pin) {
  const pages = {};
  pin.sources.forEach(s => { (pages[s.ref] ||= new Set()).add(s.page); });
  return Object.entries(pages).map(([k, v]) => k === 'DFP-EDC' ? 'pack PIC18F-K_DFP (EDC)' : `${k} pág. ${[...v].join(', ')}`).join(' · ');
}

export function fichaHTML(pin, st, data) {
  const cfg = st.config;
  const fx = pin.functions.map(f => {
    const on = isActive(f, cfg);
    const cond = f.condition ? ` <span class="cond">${on ? '' : 'solo '}con ${f.condition.config} = ${f.condition.value}</span>` : '';
    return `<li class="fn ${on ? '' : 'off'}"><span class="dot" style="background:${COLORS[f.category]}"></span>
      <b>${esc(f.name)}</b> <span class="per">${esc(f.peripheral)} · ${DIR[f.direction] || ''}${f.buffer ? ' · ' + esc(f.buffer) : ''}</span>${cond}
      <div class="en" lang="en">${esc(f.description_en)}</div></li>`;
  }).join('');
  const e = pin.electrical || {};
  const lim = [
    e.vdd_range_V ? `VDD de ${e.vdd_range_V[0]} a ${e.vdd_range_V[1]} V` : '',
    e.max_current_into_VDD_mA ? `máx. ${e.max_current_into_VDD_mA} mA hacia VDD (−40 a +85 °C)` : '',
    e.max_current_out_of_VSS_mA ? `máx. ${e.max_current_out_of_VSS_mA} mA desde VSS (−40 a +85 °C)` : '',
    e.max_current_mA ? `máx. ${e.max_current_mA} mA por pin` : '',
    e.source_current_mA_typ ? `entrega típ. ${e.source_current_mA_typ} mA, absorbe típ. ${e.sink_current_mA_typ} mA` : '',
    e.voltage_domain && !e.max_current_mA && !e.vdd_range_V ? `lógica ${esc(e.voltage_domain)}` : '',
    e.pin_voltage_range ? `tensión en el pin: ${esc(e.pin_voltage_range)}` : '',
    e.input_only ? 'solo entrada' : '',
    pin.pull_up ? 'pull-up interno disponible' : ''].filter(Boolean).join(' · ') || '—';
  const order = { critical: 0, caution: 1, info: 2 };
  const warns = [...pin.warnings].sort((a, b) => order[a.level] - order[b.level]).map(w =>
    `<li class="w ${w.level}"><span class="lvl">${LEVEL[w.level]}</span> ${esc(w.text_es)}</li>`).join('');
  const prac = pin.practices.length ? pin.practices.map(u =>
    `<li class="${st.practice === u.id ? 'sel' : ''}"><b>${esc(u.id.toUpperCase())}</b> · ${esc(u.function)} — ${esc(u.note)}</li>`).join('')
    : `<li>${Object.keys(data.practices_index || {}).some(k => k !== 'notas') ? 'No se usa en las prácticas.' : 'Uso por práctica pendiente: la guía se está adaptando a este chip.'}</li>`;
  const status = pin.status === 'verified' ? 'Verificado (prueba física y revisión)'
    : pin.status === 'datasheet_consistent' ? 'Coherente con la hoja de datos y el pack de Microchip; verificación física pendiente'
    : 'Pendiente de revisión';
  const isBoard = pin.connector && pin.connector.id !== 'PDIP40';
  const title = isBoard ? `${esc(pin.connector.id)}-${pin.connector.position} · «${esc(pin.silkscreen)}» · ${esc(pin.primary_name)}` : `Pin ${pin.package_pin} · ${esc(pin.primary_name)}`;
  const sub = isBoard ? `<p class="sub">Cabezal ${esc(pin.connector.id)}, posición ${pin.connector.position}${pin.module_pin ? ` · pin ${pin.module_pin} del módulo` : ''}${pin.net ? ` · red ${esc(pin.net)}` : ''}</p>` : '';
  return `<header><h2>${title}</h2>
    <span class="cat" style="--c:${COLORS[pin.color_category]}">${CAT_LABEL[pin.color_category]}</span></header>${sub}
    <section><h3>Funciones</h3><ul class="fns">${fx}</ul></section>
    <section><h3>Estado al reset</h3><p>${esc(resetText(pin, cfg))}</p></section>
    <section><h3>Límites</h3><p>${lim}</p></section>
    <section><h3>Advertencias</h3><ul class="warns">${warns || '<li>—</li>'}</ul></section>
    <section><h3>En el libro</h3><ul class="prac">${prac}</ul></section>
    <footer><p class="src">Fuente: ${esc(srcList(pin))}</p><p class="st">${status}</p></footer>`;
}

export function buildControls(el, ctx, onChange) {
  const { data, state } = ctx;
  const prac = Object.entries(data.practices_index || {}).filter(([k]) => k !== 'notas');
  el.innerHTML = `
    <label>Periférico <select id="f-filter"><option value="">Todos</option>${filtersOf(data).map(f => `<option>${f}</option>`).join('')}</select></label>
    <label ${prac.length ? '' : 'hidden'}>Práctica <select id="f-prac"><option value="">Ninguna</option>${prac.map(([k, v]) => `<option value="${k}">${k.toUpperCase()} — ${esc(v.split(' (')[0])}</option>`).join('')}</select></label>
    <details class="cfg" ${Object.keys(state.config).length ? '' : 'hidden'}><summary>Configuración (bits CONFIG3H)</summary>
      ${Object.keys(state.config).map(id => {
        const c = data.config_options.find(x => x.id === id);
        return `<label class="sw"><input type="checkbox" data-cfg="${id}" ${state.config[id] ? 'checked' : ''}> <b>${id}</b> = <span>${state.config[id]}</span>
          <small>${esc(id === 'PBADEN' ? 'PORTB<5:0> analógico al reset (la guía usa 0)' : id === 'MCLRE' ? 'pin 1 como MCLR (reset externo)' : `1: ${(c.values['1'].pins || []).join(', ')} · 0: ${(c.values['0'].pins || []).join(', ')}`)}</small></label>`;
      }).join('')}
      <p class="hint">Valores de fábrica: todos en 1.</p></details>`;
  el.querySelector('#f-filter').onchange = e => { state.filter = e.target.value; onChange(); };
  el.querySelector('#f-prac').onchange = e => { state.practice = e.target.value; onChange(); };
  el.querySelectorAll('[data-cfg]').forEach(i => i.onchange = e => {
    state.config[e.target.dataset.cfg] = e.target.checked ? 1 : 0;
    e.target.parentElement.querySelector('span').textContent = state.config[e.target.dataset.cfg];
    onChange();
  });
}

export function legendHTML(data) {
  const used = data ? new Set(data.pins.map(p => p.color_category)) : null;
  return ['power', 'ground', 'reset_prog', 'oscillator', 'analog', 'serial', 'pwm_timer', 'gpio', 'reserved']
    .filter(k => !used || used.has(k)).map(k => `<span><i style="background:${COLORS[k]}"></i>${CAT_LABEL[k]}</span>`).join('');
}

export function practiceListHTML(ctx) {
  const { data, state } = ctx;
  if (!state.practice) return '';
  const rows = data.pins.flatMap(p => p.practices.filter(u => u.id === state.practice).map(u => ({ p, u })))
    .sort((a, b) => a.p.package_pin - b.p.package_pin);
  return `<h3>${esc(state.practice.toUpperCase())}: ${esc(data.practices_index[state.practice])}</h3>
    <ul class="plist">${rows.map(({ p, u }) => `<li><button data-pin="${p.package_pin}">${p.package_pin} · ${esc(p.primary_name)}</button> ${esc(u.function)} — ${esc(u.note)}</li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------- vista 2D (respaldo)
export function render2D(svgHost, ctx, onSelect) {
  const { data, state } = ctx;
  const half = data.pins.length / 2, W = 360, H = 640, bx = 120, bw = 120, by = 30, bh = 580, pitch = (bh - 20) / half;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Diagrama del ${esc(data.device.name)}, vista superior">
    <rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#1c1c1e"/>
    <path d="M ${bx + bw / 2 - 14} ${by} A 14 14 0 0 0 ${bx + bw / 2 + 14} ${by}" fill="#fff"/>
    <text x="${bx + bw / 2}" y="${by + bh / 2}" fill="#ddd" font-size="14" text-anchor="middle" transform="rotate(-90 ${bx + bw / 2} ${by + bh / 2})">${esc(data.device.name)}</text>`;
  data.pins.forEach(p => {
    const N = data.pins.length, half = N / 2, n = p.package_pin, left = n <= half;
    const i = left ? n - 1 : (p.connector && p.connector.id !== 'PDIP40' ? n - half - 1 : N - n);
    const y = by + 10 + pitch * (i + 0.5), { match, color } = pinState(p, state);
    const x = left ? bx - 22 : bx + bw;
    const sel = state.selected === n ? ' stroke="#000" stroke-width="2.5"' : '';
    s += `<g class="pin2d" data-pin="${n}" tabindex="0" role="button" aria-label="Pin ${n} ${esc(p.primary_name)}" style="cursor:pointer;opacity:${match ? 1 : .35}">
      <rect x="${x}" y="${y - 7}" width="22" height="14" fill="${color}"${sel}/>
      <text x="${left ? x - 4 : x + 26}" y="${y + 4}" font-size="12" text-anchor="${left ? 'end' : 'start'}">${p.connector && p.connector.id !== 'PDIP40' ? esc(p.silkscreen) + ' · ' + esc(p.primary_name) : n + ' ' + esc(p.primary_name)}</text></g>`;
  });
  svgHost.innerHTML = s + '</svg>';
  svgHost.querySelectorAll('.pin2d').forEach(g => {
    g.onclick = () => onSelect(+g.dataset.pin);
    g.onkeydown = e => { if (e.key === 'Enter') onSelect(+g.dataset.pin); };
  });
}
