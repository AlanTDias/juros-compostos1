// Gera as páginas do site a partir de _fonte/base.html + _fonte/conteudo/*.html + _fonte/paginas.json.
//
// Uso (na pasta do site):   node _fonte/build.js            (blog: só artigos com data até hoje, horário de Brasília)
//                           node _fonte/build.js --todos    (prévia local do blog com todos os artigos)
//                           node _fonte/build.js --data=AAAA-MM-DD   (simula o blog em outra data)
//
// O que ele faz:
//   - monta uma página HTML por ferramenta (título, descrição, canonical, Open Graph, JSON-LD, scripts só do que a página usa);
//   - gera sitemap.xml e robots.txt;
//   - carimba os arquivos de js/ com uma versão (?v=...) para o navegador buscar sempre a mais nova;
//   - confere que as listas de páginas do paginas.json e do js/core.js batem e que não sobrou {{marcador}}.
//   - minifica o style.css (comentários e espaços fora) num style.min.css, o arquivo que as páginas realmente
//     carregam (o style.css continua sendo o original, editado à mão — ver "minificarCSS" abaixo).
// O CSS e o JS (style.css, js/*.js) são editados direto; só o HTML (e o style.min.css) é gerado.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const raiz = path.resolve(__dirname, '..');
const lerArq = p => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Minificador simples e conservador: só tira comentários e espaço "decorativo" (indentação, quebras de linha, espaço
// em volta de { } : ; ,). Nunca mexe no espaço DENTRO de valores (ex.: "143 163 251" das variáveis de cor, ou os
// espaços em calc(... - ...), obrigatórios). Não usa nenhuma lib: o site não tem bundler nem node_modules.
function minificarCSS(css) {
    return css
        .replace(/\/\*[\s\S]*?\*\//g, '')   // remove comentários /* ... */
        .replace(/\s+/g, ' ')               // várias linhas/espaços em branco viram um espaço só
        .replace(/ ?([{}:;,]) ?/g, '$1')    // tira o espaço em volta de { } : ; ,
        .replace(/;}/g, '}')                // o ; antes de } é opcional
        .trim();
}

const config = JSON.parse(lerArq(path.join(__dirname, 'paginas.json')));
const base = lerArq(path.join(__dirname, 'base.html'));
const paginas = config.paginas;
const problemas = [];
// Blog (_fonte/blog.js): artigos em _fonte/blog/posts; só entram os que já chegaram na data (Brasília)
const blog = require('./blog');
const opBlog = blog.opcoes(process.argv.slice(2));
const postsBlog = blog.lerPosts(path.join(__dirname, 'blog', 'posts'), paginas, problemas);
const blogNoAr = postsBlog.filter(p => opBlog.todos || p.data <= opBlog.hoje).sort((a, b) => b.data.localeCompare(a.data) || b.slug.localeCompare(a.slug));
// o esqueleto precisa ter todos os marcadores (se um sumir, a página sai sem scripts/rodapé e ninguém percebe)
for (const m of ['{{TITLE}}', '{{META}}', '{{ABA}}', '{{SUGESTOES_KEY}}', '{{RODAPE_LINKS}}', '{{SCRIPTS}}', '{{CONTEUDO}}']) {
    if (!base.includes(m)) problemas.push('base.html perdeu o marcador ' + m);
}

// ---------- versão dos arquivos JS (muda quando qualquer um muda) ----------
const jsDir = path.join(raiz, 'js');
const hash = crypto.createHash('md5');
fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort().forEach(f => hash.update(fs.readFileSync(path.join(jsDir, f))));
const versao = hash.digest('hex').slice(0, 8);

// ---------- style.min.css: gerado a partir do style.css (fonte); versão própria, só muda quando o CSS muda ----------
const styleCssPath = path.join(raiz, 'style.css');
const cssOriginal = fs.readFileSync(styleCssPath, 'utf8');
const versaoCss = crypto.createHash('md5').update(cssOriginal).digest('hex').slice(0, 8);
fs.writeFileSync(path.join(raiz, 'style.min.css'), minificarCSS(cssOriginal), 'utf8');
if (!base.includes('<link rel="stylesheet" href="style.css">')) {
    problemas.push('base.html: não achei a tag <link> do style.css para trocar por style.min.css');
}
// ---------- tailwind.min.css: Tailwind COMPILADO (substitui o cdn.tailwindcss.com) ----------
// Precisa do Tailwind instalado em _fonte/node_modules (uma vez: "npm install" dentro de _fonte; node_modules não vai pro git).
// Procura as classes em _fonte/base.html, _fonte/conteudo/*.html, _fonte/build.js e js/*.js (ver _fonte/tailwind.config.js).
const twCli = path.join(__dirname, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
const twSaida = path.join(raiz, 'tailwind.min.css');
if (!fs.existsSync(twCli)) {
    problemas.push('Tailwind não instalado: rode "npm install" dentro da pasta _fonte (o tailwind.min.css NÃO foi atualizado)');
} else {
    const tw = require('child_process').spawnSync(process.execPath, [twCli, '-c', path.join(__dirname, 'tailwind.config.js'),
        '-i', path.join(__dirname, 'tailwind.css'), '-o', twSaida, '--minify'], { encoding: 'utf8' });
    if (tw.status !== 0) problemas.push('Tailwind falhou:\n' + (tw.stderr || tw.stdout).trim());
}
const versaoTw = fs.existsSync(twSaida) ? crypto.createHash('md5').update(fs.readFileSync(twSaida)).digest('hex').slice(0, 8) : '0';
if (!base.includes('<link rel="stylesheet" href="tailwind.css">')) {
    problemas.push('base.html: não achei a tag <link> do tailwind.css para trocar por tailwind.min.css');
}
const baseComCss = base
    .replace('<link rel="stylesheet" href="tailwind.css">', `<link rel="stylesheet" href="tailwind.min.css?v=${versaoTw}">`)
    .replace('<link rel="stylesheet" href="style.css">', `<link rel="stylesheet" href="style.min.css?v=${versaoCss}">`);

// ---------- confere o menu do core.js com o paginas.json ----------
const core = lerArq(path.join(jsDir, 'core.js'));
const doCore = {};
for (const m of core.matchAll(/\{ id: '([\w-]+)', nome: '[^']*', color: '[\w]+', pagina: '([^']+)' \}/g)) doCore[m[1]] = m[2];
for (const p of paginas) {
    if (doCore[p.id] !== p.arquivo) problemas.push(`Menu do core.js diverge do paginas.json em "${p.id}": core=${doCore[p.id]} json=${p.arquivo}`);
}
for (const id of Object.keys(doCore)) if (!paginas.some(p => p.id === id)) problemas.push(`core.js tem a aba "${id}" que não está no paginas.json`);

// ---------- ícones das ferramentas: lidos do js/core.js (ICONES_ABAS), os MESMOS do menu do topo ----------
const iconesPorId = {};
{
    const inicio = core.indexOf('const ICONES_ABAS = {');
    const fim = core.indexOf('};', inicio);
    for (const m of core.slice(inicio, fim).matchAll(/'([\w-]+)':\s*'(<[^']*)'/g)) iconesPorId[m[1]] = m[2];
}
const iconeSvg = (id, px) => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="shrink-0">${iconesPorId[id] || ''}</svg>`;
for (const p of paginas) if (p.id !== 'home' && !iconesPorId[p.id]) problemas.push(`Sem ícone no core.js (ICONES_ABAS) para "${p.id}"`);
// ---------- peças reutilizáveis ----------
const urlDa = p => `${config.dominio}/${p.arquivo === 'index.html' ? '' : p.arquivo}`;

// Páginas institucionais (Sobre, Contato, Privacidade, Termos): fora do menu de ferramentas, mas no rodapé de todas
// as páginas e no sitemap. O conteúdo fica em _fonte/conteudo/<id>.html, como as ferramentas.
const institucionais = config.institucionais || [];
const contato = config.contato || {};

const linksRodape = `<nav aria-label="Todas as ferramentas" class="mb-4">
                <ul class="flex flex-wrap justify-center gap-x-4 gap-y-1">
${paginas.filter(p => p.id !== 'home').map(p => `                    <li><a href="${p.arquivo}" class="hover:text-emerald-400 underline-offset-2 hover:underline">${esc(p.resumo.replace(/\.$/, ''))}</a></li>`).join('\n')}
                </ul>
            </nav>
            <nav aria-label="Institucional" class="mb-4">
                <ul class="rodape-institucional flex flex-wrap justify-center gap-x-1 gap-y-1 text-gray-300">
                    <li><a href="./" class="hover:text-emerald-400 underline-offset-2 hover:underline">Início</a></li>
                    <li><span aria-hidden="true" class="mx-1 text-gray-500">|</span><a href="/blog/" class="hover:text-emerald-400 underline-offset-2 hover:underline">Blog</a></li>
${institucionais.map((p, i) => `                    <li><span aria-hidden="true" class="mx-1 text-gray-500">|</span><a href="${p.arquivo}" class="hover:text-emerald-400 underline-offset-2 hover:underline">${esc(p.rotulo)}</a></li>`).join('\n')}
                </ul>
            </nav>`;

// Marcadores de contato usados nos textos institucionais (preenchidos com "contato" do paginas.json)
// Formulário de sugestões/contato (Web3Forms): sem chave ele não envia, então os trechos entre <!--FORM--> e <!--/FORM-->
// (botão do rodapé e botão da página Contato) saem do HTML em vez de ficarem quebrados. Com chave, só os comentários saem.
const temFormulario = !!(config.sugestoes && config.sugestoes.accessKey);
const tratarFormulario = html => html.replace(/[ \t]*<!--FORM-->\n?([\s\S]*?)[ \t]*<!--\/FORM-->\n?/g, (_, dentro) => temFormulario ? dentro : '');
const blocoEmail = contato.email
    ? `<p>${temFormulario ? 'Se preferir, escreva' : 'Escreva'} para <a href="mailto:${esc(contato.email)}" class="text-emerald-400 underline underline-offset-2 font-semibold">${esc(contato.email)}</a>.</p>`
    : '';
const nomeResponsavel = contato.responsavel ? esc(contato.responsavel) : 'uma equipe independente de desenvolvimento';
if (!contato.email) problemas.push('paginas.json: "contato.email" está vazio (Contato e Política de Privacidade ficam sem e-mail; o AdSense pede um contato real)');
if (!contato.responsavel) problemas.push('paginas.json: "contato.responsavel" está vazio (a página Sobre não diz quem mantém o site)');
if (!temFormulario) console.log('Aviso: "sugestoes.accessKey" vazio no paginas.json — formulário de contato/sugestões escondido (só o e-mail aparece).');

const blocoBlogHome = blogNoAr.length ? `
<section aria-labelledby="do-blog" class="mt-6">
    <h2 id="do-blog" class="text-lg font-bold text-emerald-400 mb-3">Do blog</h2>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
${blogNoAr.slice(0, 3).map(p => `        <a href="/blog/${p.slug}/" class="blog-cartao flex flex-col gap-2 bg-gray-800 border border-gray-700 rounded-xl p-4 shadow-lg">
            <span class="text-[11px] text-gray-400"><span class="blog-tipo">${esc(p.tipo)}</span> · ${p.min} min de leitura</span>
            <span class="font-semibold text-gray-100 leading-snug">${esc(p.titulo)}</span>
            <span class="text-xs text-gray-400">${esc(p.descricao)}</span>
        </a>`).join('\n')}
    </div>
    <p class="mt-3"><a href="/blog/" class="text-sm text-emerald-400 underline underline-offset-2">Ver todos os artigos do blog</a></p>
</section>
` : '';
const cartoesHome = `
<section aria-labelledby="todas-ferramentas" class="mt-2">
    <h2 id="todas-ferramentas" class="text-lg font-bold text-emerald-400 mb-3">Todas as ferramentas</h2>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
${paginas.filter(p => p.id !== 'home').map(p => `        <a href="${p.arquivo}" class="flex items-start gap-3 bg-gray-800 border border-gray-700 rounded-xl p-4 shadow-lg">
            <span class="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">${iconeSvg(p.id, 20)}</span>
            <span class="min-w-0">
                <span class="block font-semibold text-gray-100">${esc(p.titulo.replace(/ \| ExCalc$/, ''))}</span>
                <span class="block mt-1 text-xs text-gray-400">${esc(p.resumo)}</span>
            </span>
        </a>`).join('\n')}
    </div>
</section>
${blocoBlogHome}`;

function jsonLd(p) {
    const url = urlDa(p);
    const grafo = [];
    if (p.institucional) {
        grafo.push({ '@type': 'WebPage', name: p.titulo.replace(/ \| ExCalc$/, ''), url, description: p.descricao, inLanguage: 'pt-BR',
            isPartOf: { '@type': 'WebSite', name: config.nomeDoSite, url: config.dominio + '/' } });
    } else if (p.id === 'home') {
        const organizacao = { '@type': 'Organization', '@id': config.dominio + '/#organizacao', name: config.nomeDoSite, url: config.dominio + '/',
            logo: { '@type': 'ImageObject', url: config.dominio + '/icones/icone-512.png', width: 512, height: 512 },
            email: (config.contato && config.contato.email) || undefined };
        grafo.push({ '@type': 'WebSite', '@id': config.dominio + '/#site', name: config.nomeDoSite, alternateName: ['ExCalc Finanças e Ferramentas', 'excalc.com.br'],
            url: config.dominio + '/', inLanguage: 'pt-BR', description: p.descricao, publisher: { '@id': config.dominio + '/#organizacao' } });
        grafo.push(organizacao);
    } else {
        grafo.push({
            '@type': 'WebApplication', name: p.titulo.replace(/ \| ExCalc$/, ''), url, description: p.descricao,
            applicationCategory: p.categoria, operatingSystem: 'Qualquer', inLanguage: 'pt-BR',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
            isPartOf: { '@type': 'WebSite', name: config.nomeDoSite, url: config.dominio + '/' }
        });
        grafo.push({
            '@type': 'BreadcrumbList', itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Início', item: config.dominio + '/' },
                { '@type': 'ListItem', position: 2, name: p.titulo.replace(/ \| ExCalc$/, ''), item: url }
            ]
        });
    }
    return JSON.stringify({ '@context': 'https://schema.org', '@graph': grafo }).replace(/</g, '\\u003c');
}

function metaDa(p) {
    const url = urlDa(p);
    const imagem = `${config.dominio}/og-image.png`;
    return [
        `<meta name="description" content="${esc(p.descricao)}">`,
        `<link rel="canonical" href="${url}">`,
        `<meta name="robots" content="${p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">`,
        `<meta property="og:type" content="website">`,
        `<meta property="og:locale" content="pt_BR">`,
        `<meta property="og:site_name" content="${config.nomeDoSite}">`,
        `<meta property="og:title" content="${esc(p.titulo)}">`,
        `<meta property="og:description" content="${esc(p.descricao)}">`,
        `<meta property="og:url" content="${url}">`,
        `<meta property="og:image" content="${imagem}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="twitter:title" content="${esc(p.titulo)}">`,
        `<meta name="twitter:description" content="${esc(p.descricao)}">`,
        `<meta name="twitter:image" content="${imagem}">`,
        `<script type="application/ld+json">${jsonLd(p)}</script>`
    ].join('\n    ');
}

function scriptsDa(p) {
    const linhas = ['<!-- Scripts: só o que esta página usa. O núcleo (core.js) vem primeiro. -->'];
    (p.externos || []).forEach(u => {
        if (/^https?:/.test(u)) linhas.push(`    <script src="${u}" crossorigin="anonymous" referrerpolicy="no-referrer"></script>`);
        else {
            if (!fs.existsSync(path.join(raiz, u))) problemas.push(`${p.id}: ${u} não existe`);
            linhas.push(`    <script src="${u}"></script>`);
        }
    });
    ['core.js', ...(p.scripts || [])].forEach(f => {
        if (!fs.existsSync(path.join(jsDir, f))) problemas.push(`${p.id}: js/${f} não existe`);
        linhas.push(`    <script src="js/${f}?v=${versao}"></script>`);
    });
    return linhas.join('\n');
}

// ---------- gera cada página ----------
const hoje = new Date().toISOString().slice(0, 10);
const nomes = new Set();
const paginaOffline = config.offline ? { ...config.offline, institucional: true, noindex: true } : null;
const paginasDoSitemap = [...paginas, ...institucionais.map(p => ({ ...p, institucional: true }))];
const todasAsPaginas = paginaOffline ? [...paginasDoSitemap, paginaOffline] : paginasDoSitemap;
const htmlGerado = crypto.createHash('md5');
for (const p of todasAsPaginas) {
    const arqConteudo = path.join(__dirname, 'conteudo', p.id + '.html');
    if (!fs.existsSync(arqConteudo)) { problemas.push(`Falta _fonte/conteudo/${p.id}.html`); continue; }
    let conteudo = lerArq(arqConteudo).trimEnd();

    // texto de apresentação (ajuda quem chega pelo Google): vai no marcador <!--INTRO--> se o conteúdo tiver um
    // (útil quando o <h1> está dentro de uma linha flex); senão, logo abaixo do <h1>, se a página ainda não tiver
    const paragrafoIntro = p.intro ? `<p class="text-sm text-gray-400 -mt-3">${esc(p.intro)}</p>` : '';
    if (conteudo.includes('<!--INTRO-->')) {
        conteudo = conteudo.replace('<!--INTRO-->', () => paragrafoIntro);
    } else if (p.intro && !/<\/h1>\s*<p class="text-sm text-gray-400 -mt-3">/.test(conteudo)) {
        conteudo = conteudo.replace(/(<\/h1>)/, () => `</h1>\n            ${paragrafoIntro}`);
    }
    if (p.id === 'home') conteudo = conteudo.replace(/\s*<\/section>\s*$/, `\n${cartoesHome}</section>`);
    if (p.institucional) {
        conteudo = conteudo
            .replace(/\{\{CONTATO_EMAIL_BLOCO\}\}/g, () => blocoEmail)
            .replace(/\{\{RESPONSAVEL\}\}/g, () => nomeResponsavel)
            .replace(/\{\{ATUALIZADO_EM\}\}/g, () => (config.legaisAtualizadosEm || hoje).split('-').reverse().join('/'));
    }

    if (p.titulo.length > 70) problemas.push(`${p.id}: título com ${p.titulo.length} caracteres (ideal até ~60-70)`);
    if (p.descricao.length > 165) problemas.push(`${p.id}: descrição com ${p.descricao.length} caracteres (ideal até ~160)`);
    if (nomes.has(p.arquivo)) problemas.push(`arquivo repetido: ${p.arquivo}`);
    nomes.add(p.arquivo);

    const pagina = tratarFormulario(baseComCss)
        .replace('{{TITLE}}', esc(p.titulo))
        .replace('{{META}}', metaDa(p))
        .replace('{{ABA}}', p.id)
        .replace('{{SUGESTOES_KEY}}', esc((config.sugestoes && config.sugestoes.accessKey) || ''))
        .replace('{{RODAPE_LINKS}}', linksRodape)
        .replace('{{SCRIPTS}}', scriptsDa(p))
        .replace('{{CONTEUDO}}', () => tratarFormulario(conteudo));

    const sobra = pagina.match(/\{\{[A-Z_]+\}\}/);
    if (sobra) problemas.push(`${p.id}: marcador sem substituir ${sobra[0]}`);
    if ((conteudo.match(/<h1\b/g) || []).length !== 1) problemas.push(`${p.id}: deveria ter exatamente um <h1>`);

    fs.writeFileSync(path.join(raiz, p.arquivo), pagina.replace(/\n/g, '\r\n'), 'utf8');
    htmlGerado.update(pagina);
}

// ---------- blog: /blog/, artigos, agenda interna e feed (mesmo esqueleto das outras páginas) ----------
const resultadoBlog = blog.gerar({
    raiz, dominio: config.dominio, esc, problemas, posts: postsBlog, ...opBlog,
    montarPagina(gravar, rel, { titulo, meta, conteudo }) {
        const pagina = tratarFormulario(baseComCss)
            .replace('{{TITLE}}', esc(titulo))
            .replace('{{META}}', () => meta)
            .replace('{{ABA}}', 'blog')
            .replace('{{SUGESTOES_KEY}}', esc((config.sugestoes && config.sugestoes.accessKey) || ''))
            .replace('{{RODAPE_LINKS}}', linksRodape)
            .replace('{{SCRIPTS}}', scriptsDa({ id: 'blog' }))
            .replace('{{CONTEUDO}}', () => conteudo);
        const sobra = pagina.match(/\{\{[A-Z_]+\}\}/);
        if (sobra) problemas.push(`blog/${rel}: marcador sem substituir ${sobra[0]}`);
        if ((conteudo.match(/<h1\b/g) || []).length !== 1) problemas.push(`blog/${rel}: deveria ter exatamente um <h1>`);
        if (titulo.length > 80) problemas.push(`blog/${rel}: título com ${titulo.length} caracteres`);
        gravar(rel, pagina);
    }
});

// ---------- sitemap.xml e robots.txt ----------
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paginasDoSitemap.map(p => `  <url>
    <loc>${urlDa(p)}</loc>
    <lastmod>${hoje}</lastmod>
    <priority>${p.prioridade || '0.5'}</priority>
  </url>`).join('\n')}
${resultadoBlog.sitemap.map(u => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.mod}</lastmod>
    <priority>${u.pri}</priority>
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(raiz, 'sitemap.xml'), sitemap, 'utf8');
fs.writeFileSync(path.join(raiz, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${config.dominio}/sitemap.xml\n` +
    (resultadoBlog.pub.length ? `Sitemap: ${config.dominio}/blog/sitemap.xml\n` : ''), 'utf8');

// ---------- sw.js (service worker): pré-cache dos arquivos do site + versão que muda a cada build ----------
if (!fs.existsSync(path.join(raiz, 'manifest.webmanifest'))) problemas.push('Falta manifest.webmanifest na raiz');
const listar = (pasta, filtro) => fs.existsSync(path.join(raiz, pasta))
    ? fs.readdirSync(path.join(raiz, pasta)).filter(filtro).sort().map(a => `/${pasta}/${a}`) : [];
const precache = [
    '/offline.html',
    `/tailwind.min.css?v=${versaoTw}`,
    `/style.min.css?v=${versaoCss}`,
    ...fs.readdirSync(jsDir).filter(a => a.endsWith('.js')).sort().map(a => `/js/${a}?v=${versao}`),
    ...listar('js/lib', a => a.endsWith('.js')),
    ...listar('fontes', a => a.endsWith('.woff2')),
    ...listar('icones', a => a.endsWith('.png')),
    '/favicon.png?v=3',
    '/apple-touch-icon.png?v=4',
    '/manifest.webmanifest'
];
for (const u of precache) if (!fs.existsSync(path.join(raiz, u.split('?')[0]))) problemas.push(`sw.js: arquivo do pré-cache não existe: ${u}`);
const calculadoras = paginas.filter(p => p.calculadora).map(p => '/' + p.arquivo);
if (calculadoras.length !== 13) problemas.push(`sw.js: esperava 13 calculadoras marcadas no paginas.json, achei ${calculadoras.length}`);
calculadoras.unshift('/');
const hashArquivos = precache.map(u => path.join(raiz, u.split('?')[0])).filter(a => fs.existsSync(a))
    .map(a => crypto.createHash('md5').update(fs.readFileSync(a)).digest('hex')).join('');
const versaoSw = crypto.createHash('md5').update(htmlGerado.digest('hex') + hashArquivos + JSON.stringify(precache) + JSON.stringify(calculadoras))
    .digest('hex').slice(0, 10);
const swFonte = lerArq(path.join(__dirname, 'sw.js'));
for (const m of ['__VERSAO__', '__PRECACHE__', '__CALCULADORAS__']) if (!swFonte.includes(m)) problemas.push('_fonte/sw.js perdeu o marcador ' + m);
fs.writeFileSync(path.join(raiz, 'sw.js'), swFonte
    .replace('__VERSAO__', versaoSw)
    .replace('__PRECACHE__', () => JSON.stringify(precache, null, 4))
    .replace('__CALCULADORAS__', () => JSON.stringify(calculadoras, null, 4)), 'utf8');

// confere se cada página carrega os scripts das funções que usa (roda como script separado, imprime só se achar problema)
const dep = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'verificar-dependencias.js'), raiz], { encoding: 'utf8' });
if (dep.status !== 0) problemas.push('Dependências de script:\n' + dep.stdout.trim());

const tamanhoCss = fs.statSync(path.join(raiz, 'style.css')).size;
const tamanhoCssMin = fs.statSync(path.join(raiz, 'style.min.css')).size;
const economiaCss = Math.round((1 - tamanhoCssMin / tamanhoCss) * 100);
console.log(`Páginas geradas: ${todasAsPaginas.length} (${institucionais.length} institucionais + offline) | sw.js ${versaoSw} (${precache.length} no pré-cache) | versão dos scripts: ${versao} | style.min.css: ${(tamanhoCssMin / 1024).toFixed(1)} KB (${economiaCss}% menor que o style.css) | sitemap.xml e robots.txt atualizados`);
console.log(`Blog (hoje ${opBlog.hoje}${opBlog.todos ? ', prévia com todos' : ''}): ${resultadoBlog.pub.length} de ${resultadoBlog.total} artigos no ar` +
    (resultadoBlog.prox && !opBlog.todos ? ` | próximo: ${resultadoBlog.prox.data} ${resultadoBlog.prox.slug}` : '') + ' | agenda interna: /blog/zzzzz/');
if (problemas.length) {
    console.log('\nATENÇÃO:\n - ' + problemas.join('\n - '));
    process.exitCode = 1;
}
