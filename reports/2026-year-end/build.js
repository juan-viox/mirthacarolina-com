// Builds the 2026 year-end Monmouth County report (EN + ES PDFs) from data.json.
// data.json = figures copied from the New Jersey REALTORS "Local Market Update" PDFs:
//   https://njar-public.stats.10kresearch.com/docs/lmu/<YYYY-MM>/x/MonmouthCounty?src=page
// Each row is [month last year, month this year, change, YTD last year, YTD this year, change].
// Run: node reports/2026-year-end/build.js   (needs Playwright + Chromium)
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..'), D = JSON.parse(fs.readFileSync(path.join(__dirname, 'data.json'), 'utf8'));
const num = s => +s.replace(/[$,%]/g, '');
const SF = 'Single Family', TC = 'Townhouse-Condo', AC = 'Adult Community';
const M = { nl: 'New Listings', cs: 'Closed Sales', dom: 'Days on Market Until Sale', med: 'Median Sales Price*', pct: 'Percent of List Price Received*', inv: 'Inventory of Homes for Sale', mos: 'Months Supply of Inventory' };
const months = Array.from({ length: 11 }, (_, i) => '2026-' + String(i + 1).padStart(2, '0'));
const last = D['2026-11'];
const C25 = '#A8852F', C26 = '#2A5A9B', INK = '#162B4A', MUT = '#5F6470', GRID = '#E4E1D8';
const img = f => 'data:image/' + (f.endsWith('png') ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(path.join(ROOT, 'site/assets/images', f)).toString('base64');

function render(es) {
  const t = (a, b) => es ? b : a;
  const mn = es ? ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const lab = { nl: t('New listings', 'Propiedades nuevas'), cs: t('Closed sales', 'Ventas cerradas'), dom: t('Average days on market', 'Días promedio en el mercado'), med: t('Median sale price', 'Precio mediano de venta'), pct: t('Percent of list price received', 'Porcentaje del precio de lista recibido'), inv: t('Homes for sale (end of November)', 'Casas en venta (fin de noviembre)'), mos: t('Months of supply (November)', 'Meses de inventario (noviembre)') };
  const chg = s => s.replace('-', '−');

  const W = 690;
  function lines() {
    const H = 250, L = 52, R = 56, T = 14, B = 26, lo = 650, hi = 900;
    const x = i => L + i * (W - L - R) / 10, y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    const ser = k => months.map(m => num(D[m][SF][M.med][k]) / 1000);
    const draw = (s, c, n) => `<path d="M${s.map((v, i) => x(i) + ',' + y(v)).join('L')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>` + s.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${c}" stroke="#fff" stroke-width="2"/>`).join('') + `<text x="${x(10) + 11}" y="${y(s[10]) + 4}" class="sl">${n}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}">${[650, 700, 750, 800, 850, 900].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${GRID}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">$${v}K</text>`).join('')}${mn.map((m, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="ax">${m}</text>`).join('')}${draw(ser(0), C25, '2025')}${draw(ser(1), C26, '2026')}${ser(1).map((v, i) => `<text x="${x(i)}" y="${y(v) - 10}" text-anchor="middle" class="vl">$${Math.round(v)}K</text>`).join('')}</svg>`;
  }
  function bars(key, hi, step) {
    const H = 210, L = 40, R = 6, T = 12, B = 26, bw = 17, y = v => T + (hi - v) / hi * (H - T - B), g = (W - L - R) / 11;
    const bar = (x, v, c) => { const y0 = y(0), y1 = y(v); return `<path d="M${x},${y0}V${y1 + 4}q0,-4 4,-4h${bw - 8}q4,0 4,4V${y0}z" fill="${c}"/>`; };
    let s = '';
    for (let v = 0; v <= hi; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${GRID}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" class="ax">${v}</text>`;
    months.forEach((m, i) => { const r = D[m][SF][M[key]], cx = L + g * (i + .5); s += bar(cx - bw - 1, num(r[0]), C25) + bar(cx + 1, num(r[1]), C26) + `<text x="${cx + 4 + bw / 2}" y="${y(num(r[1])) - 5}" text-anchor="middle" class="vl">${r[1]}</text>` + `<text x="${cx}" y="${H - 6}" text-anchor="middle" class="ax">${mn[i]}</text>`; });
    return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
  }
  function years() {
    // Each full year as most recently restated by NJ REALTORS in the following year's December report
    const v = [['2021', D['2022-12'][SF][M.med][3]], ['2022', D['2023-12'][SF][M.med][3]], ['2023', D['2024-12'][SF][M.med][3]], ['2024', D['2025-12'][SF][M.med][3]], ['2025', D['2025-12'][SF][M.med][4]], [t('2026 (Jan–Nov)', '2026 (ene–nov)'), last[SF][M.med][4]]];
    const H = 200, y0 = 172, g = W / 6, h = n => n / 815000 * 140;
    return `<svg viewBox="0 0 ${W} ${H}"><line x1="0" x2="${W}" y1="${y0}" y2="${y0}" stroke="#B9B5AA"/>${v.map(([n, p], i) => { const a = num(p), cx = g * (i + .5), w = 24, top = y0 - h(a); return `<path d="M${cx - w / 2},${y0}V${top + 4}q0,-4 4,-4h${w - 8}q4,0 4,4V${y0}z" fill="${C26}"/><text x="${cx}" y="${top - 8}" text-anchor="middle" class="dl">${p}</text><text x="${cx}" y="${y0 + 18}" text-anchor="middle" class="ax">${n}</text>`; }).join('')}</svg>`;
  }
  const legend = `<div class="legend"><span><i style="background:${C26}"></i>2026</span><span><i style="background:${C25}"></i>2025</span></div>`;
  const tile = (l, v, s) => `<div class="tile"><p>${l}</p><b>${v}</b><span>${s}</span></div>`;
  const vs = (r, per) => t(`${chg(r[per + 2])} from ${r[per]}`, `${chg(r[per + 2])} frente a ${r[per]}`);
  function table(type) {
    const d = last[type];
    const ro = (k, a, b, c) => `<tr><td>${lab[k]}</td><td class="now">${b}</td><td>${a}</td><td>${chg(c)}</td></tr>`;
    return `<table><thead><tr><th></th><th>2026</th><th>2025</th><th>${t('Change', 'Cambio')}</th></tr></thead><tbody>${['med', 'cs', 'nl', 'dom', 'pct'].map(k => ro(k, ...d[M[k]].slice(3))).join('')}${['inv', 'mos'].map(k => ro(k, ...d[M[k]].slice(0, 3))).join('')}</tbody></table>`;
  }
  const mtable = `<table class="sm"><thead><tr><th>${t('Single-family homes', 'Casas unifamiliares')}</th>${mn.map(m => `<th>${m}</th>`).join('')}</tr></thead><tbody>${[['med', 1, '2026'], ['cs', 1, '2026'], ['dom', 1, '2026'], ['mos', 1, '2026'], ['med', 0, '2025'], ['cs', 0, '2025']].map(([k, j, y]) => `<tr${j ? ' class="now"' : ''}><td>${{ med: t('Median, $K', 'Mediana, $ miles'), cs: t('Sales', 'Ventas'), dom: t('Days on market', 'Días en mercado'), mos: t('Months of supply', 'Meses de inventario') }[k]} ${y}</td>${months.map(m => { const v = D[m][SF][M[k]][j]; return `<td>${k === 'med' ? Math.round(num(v) / 1000) : v}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
  const t26 = `<table class="sm"><thead><tr><th>${t('2026 by month', '2026 por mes')}</th>${mn.map(m => `<th>${m}</th>`).join('')}</tr></thead><tbody>${[['med', t('Median sale price', 'Precio mediano')], ['cs', t('Homes sold', 'Casas vendidas')]].map(([k, l]) => `<tr><td>${l}</td>${months.map(m => { const v = D[m][SF][M[k]][1]; return `<td>${k === 'med' ? '$' + Math.round(num(v) / 1000) + 'K' : v}</td>`; }).join('')}</tr>`).join('')}</tbody></table><p class="src" style="margin-top:6px">${t(`Single-family homes. January to November total: ${last[SF][M.cs][4]} sold. The months add up to slightly less because sales recorded late are added to the total.`, `Casas unifamiliares. Total de enero a noviembre: ${last[SF][M.cs][4]} vendidas. Los meses suman un poco menos porque las ventas registradas tarde se agregan al total.`)}</p>`;
  const s = last[SF], c = last[TC], a = last[AC];
  let n = 1;
  const page = (h, body) => `<section class="page"><header><span>Mirtha Carolina Solorzano</span><span>Christie’s International Real Estate New Jersey</span></header><h2>${h}</h2>${body}<footer><span>${t('Source: New Jersey REALTORS® Local Market Update, Monmouth County. Current as of December 9, 2026.', 'Fuente: New Jersey REALTORS® Local Market Update, condado de Monmouth. Datos al 9 de diciembre de 2026.')}</span><span>${++n}</span></footer></section>`;

  return `<!doctype html><html lang="${es ? 'es' : 'en'}"><head><meta charset="utf-8"><title>${t('2026 Year-End Market Report: Monmouth County, NJ', 'Informe de Fin de Año 2026: Condado de Monmouth, NJ')}</title>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,400;0,500;1,400&family=Inter:wght@400;500;600&display=swap" rel="stylesheet"><style>
@page{size:8.5in 11in;margin:0}*{box-sizing:border-box;margin:0}body{font:400 11pt/1.55 Inter,sans-serif;color:#1C1C1C;-webkit-print-color-adjust:exact}
.page{width:8.5in;height:11in;padding:.62in .65in .7in;position:relative;break-after:page;overflow:hidden}.page:last-child{break-after:auto}
header{display:flex;justify-content:space-between;font-size:8.5pt;color:${MUT};border-bottom:1px solid #C4A962;padding-bottom:9px;margin-bottom:26px}header span:last-child{font-weight:600;color:${INK}}
footer{position:absolute;left:.65in;right:.65in;bottom:.38in;display:flex;justify-content:space-between;font-size:7.5pt;color:${MUT}}
h2{font:400 25pt/1.16 Fraunces,serif;color:${INK};margin-bottom:12px}h3{font:600 11pt/1.4 Inter;color:${INK};margin:20px 0 6px}p+p{margin-top:9px}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);margin:20px 0 22px;border-top:1px solid ${GRID};border-left:1px solid ${GRID}}.tile{padding:14px 15px;border-right:1px solid ${GRID};border-bottom:1px solid ${GRID}}.tile p{font-size:8.8pt;color:${MUT};line-height:1.35;min-height:2.7em}.tile b{display:block;font:400 23pt/1.25 Fraunces,serif;color:${INK}}.tile span{font-size:8.8pt}
table{width:100%;border-collapse:collapse;font-size:9.6pt;font-variant-numeric:tabular-nums;margin-top:10px}th{font-weight:600;color:${INK};border-bottom:1px solid ${INK}}td{border-bottom:1px solid ${GRID}}th,td{padding:6px 4px;text-align:right}th:first-child,td:first-child{text-align:left}.now,.now td{font-weight:600;color:${INK}}.sm{font-size:7.9pt}.sm th,.sm td{padding:5px 2px;white-space:nowrap}
svg{display:block;width:100%;margin-top:4px}svg text{font-family:Inter}.ax{font-size:10px;fill:${MUT}}.sl{font-size:12px;font-weight:600;fill:${INK}}.vl{font-size:10px;font-weight:600;fill:${INK}}.dl{font-size:12px;font-weight:600;fill:${INK}}
.legend{display:flex;gap:18px;font-size:9pt}.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}
.cover{background:#0B1F3A;color:#F5F1E8;padding:.8in}.cover .b{font:400 21pt/1.25 Fraunces,serif}.cover h1{font:400 50pt/1.06 Fraunces,serif;margin:1.5in 0 20px}.cover .s{font-size:13pt;color:#E8DFCE;max-width:5.6in}.cover .p{position:absolute;left:.8in;right:.8in;bottom:.8in;display:flex;gap:24px;align-items:flex-end;border-top:1px solid #C4A962;padding-top:26px;font-size:10pt}.cover .p img{width:1.35in;height:1.7in;object-fit:cover;object-position:top}.cover .p b{font:400 16pt/1.3 Fraunces,serif;display:block}
.two{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:6px}.two p{font-size:10.2pt}.src{font-size:8.6pt;line-height:1.5;color:#3b3f48}.src a{color:${C26}}.box{background:#F5F1E8;padding:18px 20px;margin-top:20px;font-size:10.2pt}.box b{font:400 16pt/1.3 Fraunces,serif;color:${INK};display:block;margin-bottom:4px}
</style></head><body>
<section class="page cover"><p class="b">Christie’s International Real Estate New Jersey</p>
<h1>${t('2026 Year-End Market Report', 'Informe de Fin de Año 2026')}</h1>
<p class="s">${t('Monmouth County, New Jersey. What homes sold for, how quickly, and how many were available, January through November 2026.', 'Condado de Monmouth, Nueva Jersey. A cuánto se vendieron las casas, con qué rapidez y cuántas hubo disponibles, de enero a noviembre de 2026.')}</p>
<div class="p"><img src="${img('mirtha-portrait.jpg')}"><div><b>Mirtha Carolina Solorzano</b>${'REALTOR®'}<br>${t('Office', 'Oficina')} 201-975-3225 &nbsp;·&nbsp; ${t('Cell', 'Celular')} 201-554-7166<br>175 Park Ave, Madison, NJ 07940<br>mirthacarolinarealtor@gmail.com<br>mirthacarolina.com</div></div></section>

${page(t('2026 prices rose 5.8%; sales dipped 2.1%', 'En 2026, los precios subieron 5.8% y las ventas bajaron 2.1%'), `
<p>${t(`The median single-family home in Monmouth County sold for ${s[M.med][4]} in the first eleven months of 2026, up from ${s[M.med][3]} in the same months of 2025. Sales through November were just 2.1% behind 2025, and the average sale closed slightly above its asking price.`, `La casa unifamiliar mediana del condado de Monmouth se vendió por ${s[M.med][4]} en los primeros once meses de 2026, frente a ${s[M.med][3]} en los mismos meses de 2025. Las ventas hasta noviembre quedaron solo 2.1% por debajo de 2025, y la venta promedio cerró ligeramente por encima del precio de lista.`)}</p>
<div class="tiles">${tile(lab.med, s[M.med][4], vs(s[M.med], 3))}${tile(lab.cs, s[M.cs][4], vs(s[M.cs], 3))}${tile(lab.dom, s[M.dom][4], vs(s[M.dom], 3))}${tile(lab.pct, s[M.pct][4], vs(s[M.pct], 3))}${tile(lab.inv, s[M.inv][1], vs(s[M.inv], 0))}${tile(lab.mos, s[M.mos][1], vs(s[M.mos], 0))}</div>
<h3>${t('Single-family homes, January to November', 'Casas unifamiliares, enero a noviembre')}</h3>${table(SF)}
<p class="src" style="margin-top:12px">${t('Homes for sale and months of supply compare the end of November in each year. December figures had not been published when this report was prepared.', 'Las casas en venta y los meses de inventario comparan el fin de noviembre de cada año. Las cifras de diciembre no se habían publicado al preparar este informe.')}</p>`)}

${page(t('2026 prices beat 2025 every month', 'Precios de 2026: más altos cada mes'), `
<p>${t('In every month from January through November 2026, the median price was higher than in the same month of 2025. It reached $850,000 in June, eased through the summer, and reached the year’s high of $855,000 in November.', 'De enero a noviembre de 2026, la mediana de cada mes fue más alta que en el mismo mes de 2025. Llegó a $850,000 en junio, bajó durante el verano y alcanzó el máximo del año, $855,000, en noviembre.')}</p>
<h3>${t('Median single-family sale price by month', 'Precio mediano de casas unifamiliares por mes')}</h3>${legend}${lines()}${t26}
<h3>${t('Median single-family sale price by year', 'Precio mediano de casas unifamiliares por año')}</h3>${years()}
<p style="margin-top:10px">${t('Since 2021 the county’s median has gone from $590,000 to $815,000. A median describes the mix of homes sold, so it does not measure how much any one house gained in value.', 'Desde 2021, la mediana del condado pasó de $590,000 a $815,000. La mediana refleja la mezcla de casas vendidas, así que no mide cuánto aumentó de valor una casa en particular.')}</p>`)}

${page(t('4,534 single-family homes sold through November 2026', '4,534 casas unifamiliares vendidas hasta noviembre de 2026'), `
<p>${t('The year started slowly: through May 2026, single-family sales were 13.5% behind 2025. Sales then beat 2025 in June, July, August and October, which narrowed the gap to 2.1% by the end of November.', 'El año comenzó lento: hasta mayo de 2026, las ventas de casas unifamiliares iban 13.5% por debajo de 2025. Después superaron a 2025 en junio, julio, agosto y octubre, lo que redujo la diferencia a 2.1% a fines de noviembre.')}</p>
<h3>${t('Single-family closed sales by month', 'Ventas cerradas de casas unifamiliares por mes')}</h3>${legend}${bars('cs', 600, 200)}
<h3>${t('More homes to choose from by fall', 'Más casas para elegir en el otoño')}</h3>
<p>${t('2026 opened with fewer homes for sale than 2025 and had more by fall: 1,209 at the end of November 2026, against 1,055 in November 2025. That is 2.9 months of supply, meaning it would take about three months to sell every listed home at the current pace.', '2026 comenzó con menos casas en venta que 2025 y en otoño ya tenía más: 1,209 a fines de noviembre de 2026, frente a 1,055 en noviembre de 2025. Eso equivale a 2.9 meses de inventario, es decir, tomaría unos tres meses vender todas las casas en venta al ritmo actual.')}</p>
<h3>${t('Month by month', 'Mes a mes')}</h3>${mtable}`)}

${page(t('Townhouses and condos sold faster; 55+ homes took longer', 'Townhouses y condominios, más rápido; casas 55+, más lento'), `
<p>${t(`In 2026, townhouses and condos had fewer sales than in 2025, but the ones that sold moved quickly: ${c[M.dom][4]} days on average, down from ${c[M.dom][3]}. In adult communities the median rose 3.0%, while homes took about five days longer to sell.`, `En 2026 hubo menos ventas de townhouses y condominios que en 2025, pero los que se vendieron lo hicieron rápido: ${c[M.dom][4]} días en promedio, frente a ${c[M.dom][3]}. En las comunidades para adultos la mediana subió 3.0%, mientras que las casas tardaron unos cinco días más en venderse.`)}</p>
<h3>${t('Townhouses and condos, January to November', 'Townhouses y condominios, enero a noviembre')}</h3>${table(TC)}
<h3 style="margin-top:30px">${t('Adult communities, January to November', 'Comunidades para adultos, enero a noviembre')}</h3>${table(AC)}
<p class="src" style="margin-top:12px">${t('Adult communities see about 50 sales a month, so single months can swing sharply. The eleven-month figures are steadier.', 'Las comunidades para adultos registran unas 50 ventas al mes, por lo que un solo mes puede variar mucho. Las cifras de once meses son más estables.')}</p>`)}

${page(t('What this means for you in 2027', 'Qué significa esto para usted en 2027'), `
<div class="two"><div><h3>${t('If you are buying', 'Si va a comprar')}</h3><p>${t('There were 14.6% more single-family homes to choose from in November 2026 than in November 2025. Homes still sold for slightly above asking on average, so have your financing approved before you visit.', 'En noviembre de 2026 había 14.6% más casas unifamiliares para elegir que en noviembre de 2025. En promedio, las casas aún se vendieron ligeramente por encima del precio de lista, así que tenga su financiamiento aprobado antes de visitar.')}</p><p>${t('The average 30-year mortgage rate was 7.25% on December 31, 2026, against 6.15% a year earlier. Ask a lender what that means for your monthly payment.', 'La tasa hipotecaria promedio a 30 años era de 7.25% el 31 de diciembre de 2026, frente a 6.15% un año antes. Pregunte a un prestamista qué significa para su pago mensual.')}</p></div>
<div><h3>${t('If you are selling', 'Si va a vender')}</h3><p>${t('In 2026, sellers of single-family homes received 101.6% of list price on average, and the average home sold in 34 days. Buyers have more choices than a year ago, so the right price from the first day matters.', 'En 2026, los vendedores de casas unifamiliares recibieron en promedio 101.6% del precio de lista, y la casa promedio se vendió en 34 días. Los compradores tienen más opciones que hace un año, así que el precio correcto desde el primer día importa.')}</p><p>${t('County figures are a starting point. Rumson, Holmdel and Red Bank each move differently, and your own street matters most.', 'Las cifras del condado son un punto de partida. Rumson, Holmdel y Red Bank se mueven de manera distinta, y su propia calle es lo que más importa.')}</p></div></div>
<div class="box"><b>${t('Ask me what your home is worth today', 'Pregúnteme cuánto vale su casa hoy')}</b>${t('I can prepare a comparison of recent sales in your neighborhood, in English or Spanish. Call or text 201-554-7166, or email mirthacarolinarealtor@gmail.com.', 'Puedo preparar una comparación de ventas recientes en su vecindario, en inglés o español. Llame o envíe un texto al 201-554-7166, o escriba a mirthacarolinarealtor@gmail.com.')}</div>
<h3>${t('Sources and method', 'Fuentes y método')}</h3><div class="src">
<p>${t('Housing figures: New Jersey REALTORS® Local Market Update for Monmouth County, monthly reports January to November 2026 and December 2022 to December 2025, from New Jersey’s multiple listing services. Reports © ShowingTime Plus, LLC. Prices do not account for sale concessions. Year-to-date figures run from January 1 to November 30 in both years.', 'Cifras de vivienda: New Jersey REALTORS® Local Market Update del condado de Monmouth, informes mensuales de enero a noviembre de 2026 y de diciembre de 2022 a diciembre de 2025, con datos de los servicios de listado múltiple de Nueva Jersey. Informes © ShowingTime Plus, LLC. Los precios no incluyen concesiones de venta. Las cifras acumuladas van del 1 de enero al 30 de noviembre en ambos años.')} <a href="https://www.njrealtor.com/research/market-data/">njrealtor.com/research/market-data</a></p>
<p>${t('Annual medians use each year’s most recently revised figure. Past months are revised as late sales are recorded, so small differences from earlier reports are normal.', 'Las medianas anuales usan la cifra revisada más reciente de cada año. Los meses anteriores se revisan al registrarse ventas tardías, por lo que es normal ver pequeñas diferencias con informes previos.')}</p>
<p>${t('Mortgage rates: Freddie Mac Primary Mortgage Market Survey®, December 31, 2026.', 'Tasas hipotecarias: Freddie Mac Primary Mortgage Market Survey®, 31 de diciembre de 2026.')} <a href="https://www.freddiemac.com/pmms">freddiemac.com/pmms</a></p>
<p>${t('This report is general information, not financial, tax or legal advice, and not an appraisal. If your home is already listed with another broker, this is not a solicitation of that listing. Equal Housing Opportunity.', 'Este informe es información general, no asesoría financiera, fiscal ni legal, ni un avalúo. Si su casa ya está listada con otro corredor, esto no es una solicitud de ese listado. Igualdad de Oportunidades en la Vivienda.')}</p></div>`)}
</body></html>`;
}

(async () => {
  const out = path.join(ROOT, 'site/reports'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  for (const l of ['en', 'es']) {
    const p = await b.newPage(); await p.setContent(render(l === 'es'), { waitUntil: 'networkidle', timeout: 30000 }); await p.evaluate(() => document.fonts.ready);
    // Fail loudly rather than ship a page whose content runs into its footer
    const bad = await p.evaluate(() => [...document.querySelectorAll('.page')].map((s, i) => { const f = s.querySelector('footer'); if (!f) return null; const e = f.previousElementSibling.getBoundingClientRect().bottom, t = f.getBoundingClientRect().top; return e > t - 6 ? `page ${i + 1} over by ${Math.round(e - t)}` : null; }).filter(Boolean));
    console.log(l, bad.length ? bad : 'fits', await p.evaluate(() => document.fonts.check('20px Fraunces') && document.fonts.check('12px Inter')));
    await p.pdf({ path: path.join(out, `monmouth-county-2026-year-end-${l}.pdf`), preferCSSPageSize: true, printBackground: true });
  }
  await b.close();
})();
