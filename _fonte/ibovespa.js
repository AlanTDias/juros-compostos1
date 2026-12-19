// IBOVESPA para a tela inicial: busca o último ano de fechamentos no Yahoo Finance (do lado do servidor,
// porque o navegador é bloqueado lá) e grava dados/ibovespa.json, que o js/painel-home.js lê.
// Roda na Action "Publicar site" (9h e 18h30 de Brasília). Localmente: node _fonte/ibovespa.js
// Sai com código 1 se algo falhar; a Action então reaproveita o arquivo que já está no ar.
const fs = require('fs');
const path = require('path');

const URL_YAHOO = 'https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?range=1y&interval=1d';
const destino = path.join(__dirname, '..', 'dados', 'ibovespa.json');

(async () => {
    const resposta = await fetch(URL_YAHOO, { headers: { 'User-Agent': 'Mozilla/5.0 (ExCalc)' } });
    if (!resposta.ok) throw new Error('Yahoo respondeu HTTP ' + resposta.status);
    const r = (await resposta.json()).chart.result[0];
    const fech = r.indicators.quote[0].close;
    const serie = r.timestamp
        .map((t, i) => [new Date((t + r.meta.gmtoffset) * 1000).toISOString().slice(0, 10), fech[i]])
        .filter(([, v]) => typeof v === 'number' && isFinite(v) && v > 1000)
        .map(([d, v]) => [d, Math.round(v)]);
    if (serie.length < 100) throw new Error('série curta demais: ' + serie.length + ' pregões');

    const ultimo = Math.round(r.meta.regularMarketPrice);
    const anterior = r.meta.chartPreviousClose && serie.length > 1 ? serie[serie.length - 2][1] : null;
    if (!(ultimo > 1000)) throw new Error('cotação inválida: ' + r.meta.regularMarketPrice);
    // O último ponto da série é o pregão de hoje (ou o último); garante que bate com a cotação atual
    serie[serie.length - 1][1] = ultimo;

    const dados = {
        fonte: 'Yahoo Finance (^BVSP)',
        atualizadoEm: new Date().toISOString(),
        ultimo,
        variacaoDia: anterior ? +((ultimo / anterior - 1) * 100).toFixed(2) : null,
        max52: Math.round(r.meta.fiftyTwoWeekHigh || Math.max(...serie.map(p => p[1]))),
        min52: Math.round(r.meta.fiftyTwoWeekLow || Math.min(...serie.map(p => p[1]))),
        serie
    };
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, JSON.stringify(dados));
    console.log(`Ibovespa: ${ultimo} pts em ${serie[serie.length - 1][0]} (${serie.length} pregões) -> dados/ibovespa.json`);
})().catch(erro => {
    console.error('Ibovespa: falhou -', erro.message);
    process.exit(1);
});
