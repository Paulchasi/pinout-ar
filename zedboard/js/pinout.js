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
  'Ethernet': 'serial', 'Reset/Arranque': 'reset_prog', 'Flash interna': 'reserved',
  'CAN': 'serial', 'I2C': 'serial', 'I2S': 'serial', 'JTAG/SWD': 'reset_prog', 'USB OTG': 'serial',
  'USART1': 'serial', 'USART2': 'serial', 'USART3': 'serial', 'USART6': 'serial', 'UART4': 'serial', 'UART5': 'serial',
  'UART3': 'serial', 'UART6': 'serial', 'I2C1': 'serial', 'I2C2': 'serial', 'I2C3': 'serial', 'I2C4': 'serial', 'I2C5': 'serial',
  'SPI1': 'serial', 'SPI2': 'serial', 'SPI3': 'serial', 'SPI4': 'serial', 'CAN1': 'serial', 'CAN2': 'serial', 'USB': 'serial',
  'Output Compare/PWM': 'pwm_timer', 'Comparadores/VREF': 'analog', 'PMP': 'other', 'Trace': 'reset_prog', 'ICSP': 'reset_prog',
  'Reset': 'reset_prog', 'chipKIT (MPIDE)': 'gpio',
  'Interruptores': 'gpio', 'LEDs': 'gpio', 'Botones': 'gpio', 'LED RGB': 'pwm_timer', 'Display 7 segmentos': 'gpio', 'UART (USB)': 'serial',
  'Pmod JA': 'gpio', 'Pmod JB': 'gpio', 'Pmod JC': 'gpio', 'Pmod JD': 'gpio', 'Pmod JXADC': 'analog', 'XADC (analógico)': 'analog',
  'Entrada de reloj (MRCC/SRCC)': 'oscillator', 'Pmod JE': 'gpio', 'PS (MIO)': 'serial', 'OLED': 'serial'
};
const FILTER_ORDER = ['Interruptores', 'LEDs', 'Botones', 'LED RGB', 'Display 7 segmentos', 'UART (USB)', 'OLED', 'Pmod JA', 'Pmod JB', 'Pmod JC', 'Pmod JD', 'Pmod JE', 'PS (MIO)', 'Pmod JXADC',
  'XADC (analógico)', 'Entrada de reloj (MRCC/SRCC)', 'chipKIT (MPIDE)', 'Alimentación', 'ADC', 'ADC1', 'ADC2', 'DAC', 'Comparadores/DAC/VREF', 'Táctil', 'EUSART1', 'EUSART2',
  'UART0', 'UART1', 'UART2', 'UART3', 'UART4', 'UART5', 'UART6', 'USART1', 'USART2', 'USART3', 'USART6', 'MSSP', 'MSSP1', 'MSSP2', 'SPI', 'SPI1', 'SPI2', 'SPI3', 'SPI4', 'I2C', 'I2C1', 'I2C2', 'I2C3', 'I2C4', 'I2C5', 'I2S', 'SD/SDIO', 'ECAN', 'CAN', 'CAN1', 'CAN2', 'USB OTG', 'USB', 'Ethernet', 'CCP/PWM', 'Output Compare/PWM', 'Timers', 'Interrupciones',
  'Oscilador', 'Reloj', 'RTC', 'ICSP/Reset', 'ICSP', 'Reset', 'JTAG', 'JTAG/SWD', 'Trace', 'Reset/Arranque', 'PMP', 'Flash interna', 'Otros'];
export const filtersOf = data => {
  const present = new Set(data.pins.flatMap(p => p.functions.map(f => normGroup(f.filter_group))));
  return [...FILTER_ORDER.filter(f => present.has(f)), ...[...present].filter(f => !FILTER_ORDER.includes(f) && f !== 'E/S digital' && f !== 'Pata de la FPGA')];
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
  (data.config_options || []).forEach(c => { if (c.id === 'PBADEN' || Object.values(c.values).some(v => (v.pins || []).length)) config[c.id] = c.unprogrammed_value; });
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
  if (pin.package_pin === 1 && 'MCLRE' in cfg) return cfg.MCLRE === 1 ? 'MCLR (reset externo activo en bajo); RE3 deshabilitado (MCLRE = 1).' : 'RE3, solo entrada digital (MCLRE = 0).';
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
  return Object.entries(pages).map(([k, v]) => { const pg = [...v].filter(x => x); return k === 'DFP-EDC' ? 'pack PIC18F-K_DFP (EDC)' : pg.length ? `${k} pág. ${pg.join(', ')}` : k; }).join(' · ');
}

export const xdcLine = pin => `set_property -dict { PACKAGE_PIN ${pin.fpga_ball}   IOSTANDARD ${pin.electrical?.io_standard || 'LVCMOS33'} } [get_ports { ${pin.primary_name} }];`;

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
    e.io_structure === 'FT' ? 'tolerante a 5 V en modo digital (FT)' : '',
    e.io_structure === 'TTa' ? 'NO tolera 5 V: máx. 3,3 V (TTa, va directo al ADC/DAC)' : '',
    e.io_structure === 'protegido' ? 'el chip no tolera 5 V; la placa lo protege (resistencia en serie y diodo)' : '',
    e.io_structure === 'no_5V' ? 'NO tolera 5 V' : '',
    e.recommended_note ? esc(e.recommended_note) : e.iio_recommended_mA ? `recomendado ±${e.iio_recommended_mA} mA por pin${e.iio_relaxed_mA ? ` (±${e.iio_relaxed_mA} mA con niveles relajados)` : ''}` : '',
    e.iio_max_abs_mA && !e.recommended_note ? `máximo absoluto ${e.iio_max_abs_mA} mA` : '',
    e.io_structure && e.note ? esc(e.note) : '',
    e.input_only ? 'solo entrada' : '',
    pin.pull_up ? 'pull-up interno disponible' : ''].filter(Boolean).join(' · ') || '—';
  const order = { critical: 0, caution: 1, info: 2 };
  const warns = [...pin.warnings].sort((a, b) => order[a.level] - order[b.level]).map(w =>
    `<li class="w ${w.level}"><span class="lvl">${LEVEL[w.level]}</span> ${esc(w.text_es)}</li>`).join('');
  const prac = pin.practices.length ? pin.practices.map(u =>
    `<li class="${st.practice === u.id ? 'sel' : ''}"><b>${esc(u.id.toUpperCase())}</b> · ${esc(u.function)}${u.note && u.note !== u.function ? ' — ' + esc(u.note) : ''}${u.source ? ` <small class="src">(${esc(u.source)})</small>` : ''}</li>`).join('')
    : `<li>${Object.keys(data.practices_index || {}).some(k => k !== 'notas') ? 'No se usa en las prácticas.' : 'Uso por práctica pendiente: la guía se está adaptando a este chip.'}</li>`;
  const status = pin.status === 'verified' ? 'Verificado (prueba física y revisión)'
    : pin.status === 'datasheet_consistent' ? (data.status_text || 'Coherente con las fuentes oficiales citadas; verificación física pendiente')
    : 'Pendiente de revisión';
  const isBoard = pin.connector && pin.connector.id !== 'PDIP40';
  const ctype = ((data.connectors || []).find(c => c.id === pin.connector?.id) || {}).type || '';
  const periph = /periférico/.test(ctype);
  const title = !isBoard ? `Pin ${pin.package_pin} · ${esc(pin.primary_name)}` : periph ? `«${esc(pin.silkscreen)}» · ${esc(pin.primary_name)}`
    : `${esc(pin.connector.id)}-${pin.connector.position} · «${esc(pin.silkscreen)}» · ${esc(pin.primary_name)}`;
  const sub = isBoard ? `<p class="sub">${pin.chipkit_pin != null ? `<b>Pin ${pin.chipkit_pin}</b> en MPIDE · ` : ''}${periph ? `Grupo ${esc(pin.connector.id)}` : `${/pmod/.test(ctype) ? 'Conector Pmod' : 'Cabezal'} ${esc(pin.connector.id)}, posición ${pin.connector.position}`}${pin.module_pin ? ` · pin ${pin.module_pin} ${esc(data.device.module_pin_label || 'del módulo')}` : ''}${pin.fpga_ball ? ` · <b>pata ${esc(pin.fpga_ball)}</b> ${esc(data.device.module_pin_label || 'de la FPGA')}, banco ${esc(pin.electrical?.bank ?? '—')}` : ''}${pin.net ? ` · red ${esc(pin.net)}` : ''}</p>` : '';
  return `<header><h2>${title}</h2>
    <span class="cat" style="--c:${COLORS[pin.color_category]}">${CAT_LABEL[pin.color_category]}</span></header>${sub}
    <section><h3>Funciones</h3><ul class="fns">${fx}</ul></section>
    ${pin.fpga_ball && pin.xdc !== false ? `<section><h3>Restricción (.xdc)</h3><pre class="xdc"><code>${esc(xdcLine(pin))}</code></pre>
      <button class="copy" type="button" data-copy="${esc(xdcLine(pin))}" onclick="navigator.clipboard?.writeText(this.dataset.copy).then(() => { this.textContent = 'Copiado'; setTimeout(() => this.textContent = 'Copiar línea', 1500); })">Copiar línea</button></section>` : ''}
    ${pin.fpga_ball && !(pin.reset_state && pin.reset_state.mode) ? '' : `<section><h3>Estado al reset</h3><p>${esc(resetText(pin, cfg))}</p></section>`}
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
    <ul class="plist">${rows.map(({ p, u }) => `<li><button data-pin="${p.package_pin}">${p.connector && p.connector.id !== 'PDIP40' ? esc(p.connector.id) + '-' + p.connector.position : p.package_pin} · ${esc(p.primary_name)}</button> ${esc(u.function)}${u.note && u.note !== u.function ? ' — ' + esc(u.note) : ''}</li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------- vista 2D (respaldo)
export function render2D(svgHost, ctx, onSelect) {
  const { data, state } = ctx;
  if (ctx.layout2d === 'anchors') return render2DAnchors(svgHost, ctx, onSelect);
  if ((data.connectors || []).some(c => /^header 2x/.test(c.type))) return render2DDual(svgHost, ctx, onSelect);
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

// vista 2D para placas con dos cabezales dobles (p. ej., P1 y P2 de 2 x 25)
function render2DDual(svgHost, ctx, onSelect) {
  const { data, state } = ctx;
  const ids = [...new Set(data.pins.map(p => p.connector.id))];
  const rows = Math.max(...data.pins.map(p => Math.ceil(p.connector.position / 2)));
  const pitch = 22, W = 420, top = 40, H = top + rows * pitch + 20;
  const colX = { [ids[0]]: [118, 140], [ids[1]]: [262, 284] };
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Diagrama de ${esc(data.device.name)}, vista superior">
    <rect x="100" y="${top - 26}" width="220" height="${rows * pitch + 36}" rx="8" fill="#ecebe6" stroke="#bbb"/>
    <text x="${W / 2}" y="${top - 8}" font-size="12" text-anchor="middle" fill="#555">${esc(ids[0])} · vista superior · ${esc(ids[1])}</text>`;
  data.pins.forEach(p => {
    const c = p.connector, n = p.package_pin, k = c.position, odd = k % 2 === 1;
    const x = colX[c.id][odd ? 0 : 1], y = top + pitch * ((k - 1) >> 1) + pitch / 2;
    const { match, color } = pinState(p, state);
    const outerLeft = c.id === ids[0] && odd, outerRight = c.id === ids[1] && !odd;
    const sel = state.selected === n ? ' stroke="#000" stroke-width="2.5"' : '';
    const label = esc(p.silkscreen), lx = outerLeft ? x - 14 : x + 14;
    s += `<g class="pin2d" data-pin="${n}" tabindex="0" role="button" aria-label="${esc(c.id)}-${k} ${esc(p.silkscreen)}" style="cursor:pointer;opacity:${match ? 1 : .35}">
      <rect x="${x - 9}" y="${y - 9}" width="18" height="18" rx="${k === 1 ? 0 : 9}" fill="${color}"${sel}/>
      ${outerLeft || outerRight ? `<text x="${lx}" y="${y + 4}" font-size="12" text-anchor="${outerLeft ? 'end' : 'start'}">${label}</text>`
        : `<text x="${c.id === ids[0] ? x + 14 : x - 14}" y="${y + 4}" font-size="11" fill="#333" text-anchor="${c.id === ids[0] ? 'start' : 'end'}">${label}</text>`}</g>`;
  });
  svgHost.innerHTML = s + '</svg>';
  svgHost.querySelectorAll('.pin2d').forEach(g => {
    g.onclick = () => onSelect(+g.dataset.pin);
    g.onkeydown = e => { if (e.key === 'Enter') onSelect(+g.dataset.pin); };
  });
}

// vista 2D con la posición real de cada pin (anclajes del modelo 3D, vista superior)
function render2DAnchors(svgHost, ctx, onSelect) {
  const { data, state, anchors, pins } = ctx;
  const xs = anchors.map(a => a.position_m[0] * 1000), zs = anchors.map(a => a.position_m[2] * 1000);
  const x0 = Math.min(...xs) - 14, x1 = Math.max(...xs) + 14, z0 = Math.min(...zs) - 16, z1 = Math.max(...zs) + 16;
  const k = 9, W = (x1 - x0) * k, H = (z1 - z0) * k, X = x => (x * 1000 - x0) * k, Y = z => (z * 1000 - z0) * k;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Diagrama de ${esc(data.device.name)}, vista superior" style="max-height:none;width:100%;height:auto">
    <rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="14" fill="${ctx.boardColor || '#b2182b'}" opacity=".9"/>
    <text x="${W / 2}" y="${H / 2}" fill="#fff" font-size="22" text-anchor="middle" opacity=".8">${esc(data.device.name)} · vista superior</text>`;
  anchors.forEach(a => {
    const p = pins[a.pin], n = a.pin, x = X(a.position_m[0]), y = Y(a.position_m[2]), [nx, , nz] = a.normal;
    const { match, color } = pinState(p, state), sel = state.selected === n ? ' stroke="#000" stroke-width="3"' : ' stroke="#fff" stroke-width="1.5"';
    const lab = esc(p.silkscreen);
    const t = nz ? `<text transform="translate(${x + 4} ${y + nz * 13}) rotate(-90)" font-size="12" fill="#fff" text-anchor="${nz < 0 ? 'start' : 'end'}">${lab}</text>`
                 : `<text x="${x + nx * 13}" y="${y + 4}" font-size="12" fill="#fff" text-anchor="${nx < 0 ? 'end' : 'start'}">${lab}</text>`;
    s += `<g class="pin2d" data-pin="${n}" tabindex="0" role="button" aria-label="${esc(p.connector.id)}-${p.connector.position} ${lab}" style="cursor:pointer;opacity:${match ? 1 : .35}">
      <rect x="${x - 9}" y="${y - 9}" width="18" height="18" rx="3" fill="${color}"${sel}/>${t}</g>`;
  });
  svgHost.innerHTML = s + '</svg>';
  svgHost.querySelectorAll('.pin2d').forEach(g => {
    g.onclick = () => onSelect(+g.dataset.pin);
    g.onkeydown = e => { if (e.key === 'Enter') onSelect(+g.dataset.pin); };
  });
}
