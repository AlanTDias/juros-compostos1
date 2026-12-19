// PAINEL DA TELA INICIAL (dez/2026): faixa de cotações (A), minigráficos dos indicadores (E), Ibovespa (B),
// juros x inflação (C) e "quanto rende seu dinheiro hoje" (D).
//
// Tudo é buscado ao abrir a página, sem intervenção manual:
//  - Banco Central (SGS) e AwesomeAPI direto do navegador (as duas liberam CORS e não pedem chave);
//  - Ibovespa em /dados/ibovespa.json, gravado pela Action "Publicar site" (_fonte/ibovespa.js) às 9h e às 18h30.
// Cada bloco é independente: se uma fonte falhar, só aquele pedaço some ou fica com "indisponível".
// Os valores grandes dos 5 indicadores clássicos (Selic, CDI, IPCA, dólar, poupança) continuam vindo do
// js/indicadores.js; aqui só entram a tendência, a variação e os 3 indicadores novos.
// Os gráficos são SVG feitos à mão (sem biblioteca) e usam as variáveis de cor do tema, então trocar
// claro/escuro não exige redesenhar.
(() => {
    const $ = id => document.getElementById(id);
    if (!$('indicadores-painel') || !$('ph-faixa')) return;

    // ---------- utilitários ----------
    const num = (v, c = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
    const brl = v => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const sinal = (v, c = 2, suf = '%') => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), c) + suf;
    const seta = v => v > 0 ? '▲' : v < 0 ? '▼' : '•';
    const classe = (v, inverter) => (inverter ? -v : v) > 0 ? 'ph-sobe' : (inverter ? -v : v) < 0 ? 'ph-desce' : '';
    const pad = n => String(n).padStart(2, '0');
    const dataBR = d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    const hoje = new Date();
    const mesesAtras = n => { const d = new Date(hoje); d.setDate(1); d.setMonth(d.getMonth() - n); return d; };
    const lerBR = s => { const [d, m, a] = s.split('/'); return new Date(+a, m - 1, +d); };
    const mesCurto = d => d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') + '/' + String(d.getFullYear()).slice(2);
    const ult = a => a[a.length - 1];

    async function json(url) {
        const r = await fetch(url);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
    }
    // Série do SGS por intervalo de datas (o "ultimos/N" do BCB aceita no máximo 20 pontos).
    // A Selic meta (432) traz datas futuras, então tudo depois de hoje é descartado.
    const sgs = (serie, meses) =>
        json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=${dataBR(mesesAtras(meses))}&dataFinal=${dataBR(hoje)}`)
            .then(a => a.map(x => ({ d: lerBR(x.data), v: parseFloat(x.valor) })).filter(x => isFinite(x.v) && x.d <= hoje))
            .then(a => { if (!a.length) throw new Error('série vazia'); return a; });

    // ---------- gráfico de linha em SVG ----------
    let dica = null;
    function caixaDica() {
        if (!dica) { dica = document.createElement('div'); dica.className = 'ph-dica'; dica.setAttribute('aria-hidden', 'true'); document.body.appendChild(dica); }
        return dica;
    }
    // Curva suave pelos pontos (Catmull-Rom convertida em Bézier), parecida com o "tension" do Chart.js do painel Mercado
    function curva(P) {
        let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
        for (let i = 0; i < P.length - 1; i++) {
            const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2, t = 0.3;
            d += `C${(p1[0] + (p2[0] - p0[0]) * t / 2).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) * t / 2).toFixed(1)} ` +
                 `${(p2[0] - (p3[0] - p1[0]) * t / 2).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) * t / 2).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
        }
        return d;
    }
    const desenhos = [];   // redesenha quando a largura muda (o texto do eixo não pode encolher no celular)
    function linha(alvo, series, o = {}) {
        if (!alvo) return;
        const desenhar = () => {
            const W = Math.max(120, alvo.clientWidth || 600), H = o.h || 200;
            const pe = o.pe ?? 46, pd = o.pd ?? 10, pt = 8, pb = o.eixoX ? 22 : 6;
            const todos = series.flatMap(s => s.v);
            let min = o.min ?? Math.min(...todos), max = Math.max(...todos);
            const folga = (max - min) * 0.08 || Math.abs(max) * 0.01 || 1;
            if (o.min == null) min -= folga; max += folga;
            const n = series[0].v.length;
            const X = i => pe + (W - pe - pd) * (n === 1 ? 0 : i / (n - 1));
            const Y = v => pt + (H - pt - pb) * (1 - (v - min) / (max - min));
            let g = '';
            if (o.grade) for (let k = 0; k <= 3; k++) {
                const v = min + (max - min) * k / 3, y = Y(v).toFixed(1);
                g += `<line x1="${pe}" x2="${W - pd}" y1="${y}" y2="${y}" class="ph-grade"/><text x="${pe - 6}" y="${+y + 4}" text-anchor="end">${o.fmtY(v)}</text>`;
            }
            if (o.eixoX) {
                const passo = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - pe) / 70))));
                for (let i = 0; i < n; i += passo) if (X(n - 1) - X(i) >= 56) g += `<text x="${X(i).toFixed(1)}" y="${H - 5}" text-anchor="middle">${o.eixoX(i)}</text>`;
                g += `<text x="${X(n - 1).toFixed(1)}" y="${H - 5}" text-anchor="end">${o.eixoX(n - 1)}</text>`;
            }
            if (o.faixa) {
                const [a, b] = o.faixa;
                const p = a.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).concat(b.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).reverse()).join(' ');
                g += `<polygon points="${p}" class="ph-area-real"/>`;
            }
            series.forEach(s => {
                const P = s.v.map((v, i) => [X(i), Y(v)]);
                const d = o.suave ? curva(P) : 'M' + P.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
                if (s.area) g += `<path d="${d}L${X(n - 1).toFixed(1)},${H - pb}L${X(0).toFixed(1)},${H - pb}Z" class="ph-area ${s.classe}"/>`;
                g += `<path d="${d}" class="ph-linha ${s.classe}" style="stroke-width:${o.esp || 2}px"/>`;
                if (!o.semPonto) g += `<circle cx="${X(n - 1).toFixed(1)}" cy="${Y(ult(s.v)).toFixed(1)}" r="${o.esp ? 2.4 : 3.5}" class="ph-ponto ${s.classe}"/>`;
            });
            alvo.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.aria || 'Gráfico'}">${g}` +
                (o.dica ? `<line class="ph-cursor" y1="${pt}" y2="${H - pb}" style="display:none"/>` : '') + '</svg>';
            if (!o.dica) return;
            const svg = alvo.firstChild, cur = svg.querySelector('.ph-cursor');
            svg.onpointermove = e => {
                const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W;
                const i = Math.max(0, Math.min(n - 1, Math.round((x - pe) / (W - pe - pd) * (n - 1))));
                cur.setAttribute('x1', X(i)); cur.setAttribute('x2', X(i)); cur.style.display = '';
                const c = caixaDica(); c.innerHTML = o.dica(i); c.style.display = 'block';
                c.style.left = Math.max(8, Math.min(e.clientX + 14, innerWidth - c.offsetWidth - 8)) + 'px';
                c.style.top = (e.clientY - c.offsetHeight - 10) + 'px';
            };
            svg.onpointerleave = () => { cur.style.display = 'none'; if (dica) dica.style.display = 'none'; };
        };
        const reg = desenhos.find(d => d.alvo === alvo);
        if (reg) reg.desenhar = desenhar; else desenhos.push({ alvo, desenhar });
        desenhar();
    }
    let larguraAntes = innerWidth, espera;
    addEventListener('resize', () => {
        if (innerWidth === larguraAntes) return;   // celular: a barra de endereço some/aparece e muda só a altura
        larguraAntes = innerWidth; clearTimeout(espera);
        espera = setTimeout(() => desenhos.forEach(d => d.desenhar()), 150);
    });
    const escreve = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
    const variacao = (v, texto, inverter, c = 2, suf = '%') => `<span class="${classe(v, inverter)}">${seta(v)} ${sinal(v, c, suf)}</span> ${texto}`;

    // ---------- buscas (todas em paralelo; cada uma pode falhar sozinha) ----------
    const B = {};
    const pedidos = {
        selic: sgs(432, 25), cdi: sgs(4389, 12), ipca: sgs(13522, 25), poup: sgs(195, 12),
        igpm: sgs(189, 13), desemp: sgs(24369, 14), ibc: sgs(24364, 14),
        usd30: json('https://economia.awesomeapi.com.br/json/daily/USD-BRL/30').then(a => a.slice().reverse()),
        moedas: json('https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL'),
        ibov: json('/dados/ibovespa.json').then(d => { if (!(d.serie && d.serie.length > 20)) throw new Error('vazio'); return d; })
    };
    const tarefas = Object.entries(pedidos).map(([k, p]) => p.then(v => { B[k] = v; }, e => console.warn(`Painel da home: ${k} indisponível (${e.message})`)));

    // ---------- E: minicartões no mesmo visual do painel "Mercado" (selo à direita, área suave embaixo) ----------
    // Cor da linha e do selo segue a direção, como no Mercado: subiu = verde, caiu = rosa.
    function selo(id, v, texto, titulo) {
        const el = $(id); if (!el) return;
        el.textContent = texto;
        el.title = titulo || '';
        el.className = 'ph-selo' + (v == null ? '' : v >= 0 ? ' ph-selo-sobe' : ' ph-selo-desce');
    }
    const seloVar = (id, v, c, suf, titulo) => selo(id, v, (v >= 0 ? '▲ +' : '▼ −') + num(Math.abs(v), c) + suf, titulo);
    const area = (id, valores, v) => valores && valores.length > 1 && linha($(id), [{ v: valores, classe: v >= 0 ? 'ph-cor-sobe' : 'ph-cor-desce', area: true }],
        { h: 56, pe: 0, pd: 0, esp: 2, suave: true, semPonto: true, aria: 'Tendência' });
    function mostrarMinis() {
        if (B.selic) {
            const s = mensal(B.selic, 13), d = ult(s).v - s[0].v;
            area('sp-selic', mensal(B.selic, 24).map(p => p.v), d); seloVar('vr-selic', d, 2, ' p.p.', 'Variação em 12 meses');
        }
        if (B.cdi) { const d = ult(B.cdi).v - B.cdi[0].v; area('sp-cdi', B.cdi.map(p => p.v), d); seloVar('vr-cdi', d, 2, ' p.p.', 'Variação em 12 meses'); }
        if (B.ipca) {
            const s = B.ipca.slice(-13), d = ult(s).v - s[s.length - 2].v;
            area('sp-ipca', s.map(p => p.v), d); seloVar('vr-ipca', d, 2, ' p.p.', 'Em relação ao mês anterior');
        }
        if (B.usd30) {
            const v = B.usd30.map(x => +x.bid), d = (ult(v) / v[0] - 1) * 100;
            area('sp-dolar', v, d); seloVar('vr-dolar', d, 2, '%', 'Variação em 30 dias');
        }
        if (B.poup) {
            const s = mensal(B.poup, 12);
            area('sp-poupanca', s.map(p => p.v), ult(s).v - s[0].v); selo('vr-poupanca', null, num(ult(B.poup).v, 2) + '% a.m.', 'Rendimento do mês');
        }
        if (B.igpm) {
            const s = B.igpm.slice(-12), ac = (s.reduce((a, p) => a * (1 + p.v / 100), 1) - 1) * 100;
            escreve('ind-igpm', num(ult(s).v) + '%'); area('sp-igpm', s.map(p => p.v), ac);
            seloVar('vr-igpm', ac, 2, '%', 'Acumulado em 12 meses');
        } else escreve('ind-igpm', 'indisponível');
        if (B.desemp) {
            const s = B.desemp, d = ult(s).v - s[Math.max(0, s.length - 13)].v;
            escreve('ind-desemprego', num(ult(s).v, 1) + '%'); area('sp-desemprego', s.map(p => p.v), d);
            seloVar('vr-desemprego', d, 1, ' p.p.', 'Variação em 12 meses');
        } else escreve('ind-desemprego', 'indisponível');
        if (B.ibc) {
            const s = B.ibc, d = (ult(s).v / s[Math.max(0, s.length - 13)].v - 1) * 100;
            escreve('ind-ibcbr', num(ult(s).v, 1)); area('sp-ibcbr', s.map(p => p.v), d);
            seloVar('vr-ibcbr', d, 2, '%', 'Variação em 12 meses');
        } else escreve('ind-ibcbr', 'indisponível');
    }
    // Uma amostra por mês (último valor de cada mês), para a Selic diária virar uma linha mensal
    function mensal(s, meses) {
        const r = [];
        for (let k = meses - 1; k >= 0; k--) {
            const ini = mesesAtras(k), fim = new Date(ini.getFullYear(), ini.getMonth() + 1, 0, 23, 59);
            const p = s.filter(x => x.d <= fim && x.d <= hoje);
            if (p.length) r.push({ d: ini, v: ult(p).v });
        }
        return r;
    }

    // ---------- A: faixa de cotações ----------
    function mostrarFaixa() {
        const itens = [];
        if (B.ibov) itens.push(['Ibovespa', num(B.ibov.ultimo, 0) + ' pts', B.ibov.variacaoDia]);
        if (B.moedas) [['USDBRL', 'Dólar'], ['EURBRL', 'Euro'], ['BTCBRL', 'Bitcoin']].forEach(([k, nome]) => {
            const m = B.moedas[k]; if (m && isFinite(+m.bid)) itens.push([nome, k === 'BTCBRL' ? 'R$ ' + num(+m.bid / 1000, 1) + ' mil' : brl(+m.bid), +m.pctChange]);
        });
        if (B.selic) itens.push(['Selic', num(ult(B.selic).v) + '% a.a.']);
        if (B.cdi) itens.push(['CDI', num(ult(B.cdi).v) + '% a.a.']);
        if (B.ipca) itens.push(['IPCA 12m', num(ult(B.ipca).v) + '%']);
        if (B.poup) itens.push(['Poupança', num(ult(B.poup).v, 4) + '% a.m.']);
        if (itens.length < 3) return;
        const html = itens.map(([n, v, d]) => `<span class="ph-faixa-item"><b>${n}</b><span>${v}</span>` +
            (d == null || !isFinite(d) ? '' : `<span class="ph-var ${classe(d)}">${seta(d)} ${num(Math.abs(d))}%</span>`) + '</span>').join('');
        // o conteúdo vai duplicado para a rolagem emendar sem salto; a cópia fica escondida dos leitores de tela
        $('ph-faixa-trilho').innerHTML = `<div class="ph-faixa-grupo">${html}</div><div class="ph-faixa-grupo" aria-hidden="true">${html}</div>`;
        $('ph-faixa').hidden = false;
    }

    // ---------- B: Ibovespa ----------
    function mostrarIbov(n) {
        const d = B.ibov;
        if (!d) {
            escreve('ph-ibov-var', 'Cotação indisponível no momento.');
            $('ph-ibov-abas').hidden = true;
            return;
        }
        const serie = n ? d.serie.slice(-n) : d.serie, v = serie.map(p => p[1]);
        const per = (ult(v) / v[0] - 1) * 100;
        const dataUlt = new Date(ult(d.serie)[0] + 'T12:00:00');
        escreve('ph-ibov-valor', num(d.ultimo, 0) + ' <small>pts</small>');
        escreve('ph-ibov-var', (d.variacaoDia == null ? '' : variacao(d.variacaoDia, 'no dia') + ' · ') +
            `<span class="ph-rot">fechamento de ${dataUlt.toLocaleDateString('pt-BR')}</span>`);
        escreve('ph-ibov-max', num(Math.max(...v), 0));
        escreve('ph-ibov-min', num(Math.min(...v), 0));
        escreve('ph-ibov-per', `<span class="${classe(per)}">${sinal(per)}</span>`);
        const datas = serie.map(p => new Date(p[0] + 'T12:00:00'));
        linha($('ph-ibov-graf'), [{ v, classe: per >= 0 ? 'ph-cor-sobe' : 'ph-cor-desce', area: true }], {
            h: 200, grade: true, fmtY: x => num(x / 1000, 0) + 'k', aria: 'Ibovespa no período',
            eixoX: i => n && n <= 30 ? datas[i].toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : mesCurto(datas[i]),
            dica: i => `${datas[i].toLocaleDateString('pt-BR')}<br><b>${num(v[i], 0)} pts</b>`
        });
    }
    $('ph-ibov-abas').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || !B.ibov) return;
        $('ph-ibov-abas').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        mostrarIbov(+b.dataset.n);
    });

    // ---------- C: juros x inflação ----------
    function mostrarJuros() {
        if (!B.selic || !B.ipca) { escreve('ph-juros-graf', '<p class="ph-rot">Dados do Banco Central indisponíveis no momento.</p>'); return; }
        const ipca = B.ipca.slice(-24);
        const selic = ipca.map(p => {
            const fim = new Date(p.d.getFullYear(), p.d.getMonth() + 1, 0, 23, 59);
            const ate = B.selic.filter(x => x.d <= fim); return (ate.length ? ult(ate) : B.selic[0]).v;
        });
        const iv = ipca.map(p => p.v);
        const real = (s, i) => ((1 + s / 100) / (1 + i / 100) - 1) * 100;
        const sHoje = ult(B.selic).v, iHoje = ult(iv);
        escreve('ph-c-selic', num(sHoje) + '%'); escreve('ph-c-ipca', num(iHoje) + '%'); escreve('ph-c-real', num(real(sHoje, iHoje)) + '%');
        linha($('ph-juros-graf'), [{ v: selic, classe: 'ph-cor-ac' }, { v: iv, classe: 'ph-cor-desce' }], {
            h: 200, grade: true, min: 0, fmtY: x => num(x, 0) + '%', faixa: [selic, iv], aria: 'Selic e IPCA em 12 meses nos últimos 24 meses',
            eixoX: i => mesCurto(ipca[i].d),
            dica: i => `${mesCurto(ipca[i].d)}<br>Selic <b>${num(selic[i])}%</b><br>IPCA 12m <b>${num(iv[i])}%</b><br>Juro real <b>${num(real(selic[i], iv[i]))}%</b>`
        });
    }

    // ---------- D: quanto rende ----------
    let taxas = null;
    const opcoesRende = [
        ['Poupança', t => t.poup, 'Isenta de IR', 'ph-bg-amb'],
        ['CDB 100% do CDI', t => t.cdi * (1 - 0.175), 'IR de 17,5%', 'ph-bg-ac'],
        ['Tesouro Selic', t => (t.selic - 0.2) * (1 - 0.175), 'IR de 17,5% e taxa B3 de 0,20%', 'ph-bg-roxo'],
        ['LCI/LCA 90% do CDI', t => t.cdi * 0.9, 'Isenta de IR', 'ph-bg-sobe']
    ];
    function mostrarRende() {
        if (!taxas) return;
        const valor = +$('ph-rende-valor').value;
        $('ph-rende-saida').textContent = brl(valor);
        const ganhos = opcoesRende.map(o => valor * o[1](taxas) / 100), maior = Math.max(...ganhos), inflacao = valor * taxas.ipca / 100;
        $('ph-rende-lista').innerHTML = opcoesRende.map((o, i) => `<div class="ph-rende-item">
            <span class="ph-rot">${o[0]}</span><b class="ph-medio">${brl(valor + ganhos[i])}</b>
            <span class="ph-var ph-sobe">+ ${brl(ganhos[i])} em 12 meses</span>
            <div class="ph-barra"><span class="${o[3]}" style="width:${Math.max(4, ganhos[i] / maior * 100).toFixed(1)}%"></span></div>
            <span class="ph-rot ph-peq">${o[2]} · ganho real ${brl(ganhos[i] - inflacao)}</span></div>`).join('');
    }
    $('ph-rende-valor').addEventListener('input', mostrarRende);

    // ---------- monta tudo ----------
    const indicadores = typeof fetchMarketIndicators === 'function' ? fetchMarketIndicators() : Promise.resolve(null);
    Promise.all([...tarefas, indicadores]).then(res => {
        const ind = res[res.length - 1];
        mostrarMinis(); mostrarFaixa(); mostrarIbov(0); mostrarJuros();
        // D usa as mesmas taxas do painel (com o valor padrão do indicadores.js se o BCB falhar)
        const i = ind || indicadoresMercado || INDICADORES_PADRAO;
        const poupAno = B.poup ? (Math.pow(1 + ult(B.poup).v / 100, 12) - 1) * 100 : i.poupanca;
        taxas = {
            selic: B.selic ? ult(B.selic).v : i.selic, cdi: B.cdi ? ult(B.cdi).v : i.cdi,
            ipca: B.ipca ? ult(B.ipca).v : i.ipca, poup: poupAno
        };
        // Se a consulta rápida do indicadores.js falhou ("⚠️ estimado") mas o histórico daqui chegou, mostra o valor real
        const pctAA = v => num(v) + '% a.a.';
        const reais = { selic: B.selic && pctAA(taxas.selic), cdi: B.cdi && pctAA(taxas.cdi), ipca: B.ipca && pctAA(taxas.ipca),
            poupanca: B.poup && pctAA(poupAno), dolar: B.usd30 && brl(+ult(B.usd30).bid) };
        Object.entries(reais).forEach(([k, texto]) => {
            if (!texto || (i.ok && i.ok[k])) return;
            const el = $('ind-' + k); if (el) { el.textContent = texto; el.title = ''; }
        });
        mostrarRende();
    });
})();
