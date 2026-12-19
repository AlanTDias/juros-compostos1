// Blog do ExCalc: lê _fonte/blog/posts/AAAA-MM-DD-slug.html e gera, só com os artigos cuja data já chegou
// (horário de Brasília), as páginas /blog/index.html, /blog/<slug>/index.html, /blog/feed.xml, /blog/sitemap.xml e a agenda interna
// /blog/zzzzz/ (noindex, fora do menu, do sitemap e do feed, com prévia dos artigos agendados).
// É chamado pelo build.js. A pasta /blog/ é gerada e fica fora do git (o GitHub Actions gera de novo todo dia às 9h).
//
// Opções do build:  --todos (prévia local com todos os artigos)   --data=AAAA-MM-DD (simula outra data)
// Só quando roda sem essas opções ele grava _fonte/blog/publicados.txt (o Actions commita quando muda, o que mantém
// o agendamento ativo: o GitHub desliga rotinas agendadas de repositório sem atividade há 60 dias).
//
// Artigo: cabeçalho entre linhas "---" com titulo, descricao, tipo (Dica ou Curiosidade) e ferramenta (id de uma
// página do paginas.json, opcional: vira o convite "Faça a conta"). O corpo é HTML simples (h2, h3, p, ul, ol, li,
// strong, em, a, table). Sem style=, <script> ou on...= (a CSP e o build recusam).
const fs = require('fs');
const path = require('path');

const AUTOR = 'Equipe ExCalc';
const AGENDA = 'zzzzz';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const dataLonga = d => { const [a, m, dia] = d.split('-'); return `${+dia} de ${MESES[m - 1]} de ${a}`; };
const dataCurta = d => d.split('-').reverse().join('/');
const TAGS_OK = new Set(['h2', 'h3', 'p', 'ul', 'ol', 'li', 'strong', 'em', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'br', 'blockquote']);

function opcoes(argv) {
    const todos = argv.includes('--todos');
    const dataArg = (argv.find(a => a.startsWith('--data=')) || '').slice(7);
    const hoje = dataArg || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    return { todos, dataArg, hoje };
}

function lerPosts(dirPosts, paginas, problemas) {
    if (!fs.existsSync(dirPosts)) return [];
    const lista = [];
    for (const arq of fs.readdirSync(dirPosts).filter(f => f.endsWith('.html')).sort()) {
        const m = arq.match(/^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)\.html$/);
        if (!m) { problemas.push('Blog: nome fora do padrão AAAA-MM-DD-slug.html: ' + arq); continue; }
        const txt = fs.readFileSync(path.join(dirPosts, arq), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
        const cab = txt.match(/^---\n([\s\S]*?)\n---\n/);
        if (!cab) { problemas.push('Blog: cabeçalho --- ausente em ' + arq); continue; }
        const meta = {};
        cab[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
        const corpo = txt.slice(cab[0].length).trim();
        if (!meta.titulo || !meta.descricao) problemas.push('Blog: titulo/descricao ausente em ' + arq);
        if (meta.descricao && meta.descricao.length > 165) problemas.push(`Blog: descrição com ${meta.descricao.length} caracteres em ${arq}`);
        if (/style=|<script|\son[a-z]+=|javascript:/i.test(corpo)) problemas.push('Blog: corpo com style/script/evento (proibido pela CSP) em ' + arq);
        for (const t of corpo.matchAll(/<\/?([a-z0-9]+)/gi)) if (!TAGS_OK.has(t[1].toLowerCase())) problemas.push(`Blog: tag <${t[1]}> não permitida em ${arq}`);
        if (/<h1\b/i.test(corpo)) problemas.push('Blog: o corpo não pode ter <h1> (o título já é o h1) em ' + arq);
        const ferramenta = meta.ferramenta ? paginas.find(p => p.id === meta.ferramenta) : null;
        if (meta.ferramenta && !ferramenta) problemas.push(`Blog: ferramenta "${meta.ferramenta}" não existe no paginas.json (${arq})`);
        const palavras = corpo.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
        lista.push({ data: m[1], slug: m[2], titulo: meta.titulo || m[2], descricao: meta.descricao || '', tipo: meta.tipo || 'Dica',
            ferramenta, corpo, palavras, min: Math.max(1, Math.ceil(palavras / 200)) });
    }
    const vistos = new Set();
    lista.forEach(p => { if (vistos.has(p.slug)) problemas.push('Blog: slug repetido: ' + p.slug); vistos.add(p.slug); });
    return lista;
}

// Páginas dentro de /blog/ estão em subpastas: os caminhos relativos do esqueleto (favicon.png, js/core.js, ./)
// viram absolutos (/favicon.png, /js/core.js, /). Âncoras (#conteudo) e endereços completos ficam como estão.
const absolutizar = html => html.replace(/\b(href|src)="(?!https?:|\/|#|data:|mailto:)([^"]*)"/g,
    (_, attr, v) => `${attr}="/${v === './' ? '' : v.replace(/^\.\//, '')}"`);

function gerar(ctx) {
    const { raiz, dominio, esc, problemas, posts, hoje, todos, dataArg, montarPagina } = ctx;
    const pub = posts.filter(p => todos || p.data <= hoje).sort((a, b) => b.data.localeCompare(a.data) || b.slug.localeCompare(a.slug));
    const url = p => `${dominio}/blog/${p.slug}/`;
    const org = { '@type': 'Organization', '@id': dominio + '/#organizacao', name: 'ExCalc', url: dominio + '/' };

    const dirBlog = path.join(raiz, 'blog');
    fs.rmSync(dirBlog, { recursive: true, force: true });
    fs.mkdirSync(dirBlog, { recursive: true });
    const gravar = (rel, html) => {
        const arq = path.join(dirBlog, rel, 'index.html');
        fs.mkdirSync(path.dirname(arq), { recursive: true });
        fs.writeFileSync(arq, absolutizar(html).replace(/\n/g, '\r\n'), 'utf8');
    };

    const cartao = (p, nivel = 'h2', href = `/blog/${p.slug}/`) => `<a href="${href}" class="blog-cartao flex flex-col gap-2 bg-gray-800 border border-gray-700 rounded-xl p-4 shadow-lg">
                <span class="text-[11px] text-gray-400"><span class="blog-tipo">${esc(p.tipo)}</span> · <time datetime="${p.data}">${dataCurta(p.data)}</time> · ${p.min} min</span>
                <${nivel} class="font-semibold text-gray-100 leading-snug">${esc(p.titulo)}</${nivel}>
                <span class="text-xs text-gray-400">${esc(p.descricao)}</span>
            </a>`;

    const meta = ({ titulo, descricao, endereco, tipo = 'website', robots = 'index, follow, max-image-preview:large', extra = [], grafo = [] }) => [
        `<meta name="description" content="${esc(descricao)}">`,
        `<link rel="canonical" href="${endereco}">`,
        `<meta name="robots" content="${robots}">`,
        `<link rel="alternate" type="application/rss+xml" title="Blog ExCalc" href="${dominio}/blog/feed.xml">`,
        `<meta property="og:type" content="${tipo}">`,
        `<meta property="og:locale" content="pt_BR">`,
        `<meta property="og:site_name" content="ExCalc">`,
        `<meta property="og:title" content="${esc(titulo)}">`,
        `<meta property="og:description" content="${esc(descricao)}">`,
        `<meta property="og:url" content="${endereco}">`,
        `<meta property="og:image" content="${dominio}/og-image.png">`,
        ...extra,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="twitter:title" content="${esc(titulo)}">`,
        `<meta name="twitter:description" content="${esc(descricao)}">`,
        `<meta name="twitter:image" content="${dominio}/og-image.png">`,
        ...(grafo.length ? [`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': grafo }).replace(/</g, '\\u003c')}</script>`] : [])
    ].join('\n    ');

    const migalhas = itens => `<nav aria-label="Você está em" class="text-xs text-gray-400">
                ${itens.map(([n, h], i) => h ? `<a href="${h}" class="hover:text-emerald-400 hover:underline underline-offset-2">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`).join(' <span aria-hidden="true">›</span> ')}
            </nav>`;

    // ---------- índice ----------
    const tituloIndice = 'Blog: dicas financeiras e curiosidades | ExCalc';
    const descIndice = 'Dicas práticas de dinheiro e curiosidades sobre finanças, com exemplos e contas feitas. Artigo novo toda segunda, quarta e sexta.';
    montarPagina(gravar, '', {
        titulo: tituloIndice,
        meta: meta({ titulo: tituloIndice, descricao: descIndice, endereco: dominio + '/blog/', grafo: [
            { '@type': 'Blog', name: 'Blog ExCalc', url: dominio + '/blog/', description: descIndice, inLanguage: 'pt-BR', publisher: org,
                blogPost: pub.slice(0, 20).map(p => ({ '@type': 'BlogPosting', headline: p.titulo, url: url(p), datePublished: p.data + 'T09:00:00-03:00' })) },
            { '@type': 'BreadcrumbList', itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Início', item: dominio + '/' },
                { '@type': 'ListItem', position: 2, name: 'Blog', item: dominio + '/blog/' }] }] }),
        conteudo: `<section id="tab-blog" class="tab-content space-y-6">
            ${migalhas([['Início', '/'], ['Blog']])}
            <h1 class="text-xl md:text-2xl font-bold text-emerald-400">Blog do ExCalc</h1>
            <p class="text-sm text-gray-400 -mt-3 max-w-3xl">Dicas práticas para organizar o dinheiro e curiosidades sobre finanças, sempre com exemplos e contas que você pode refazer nas calculadoras do site. Artigo novo toda segunda, quarta e sexta.</p>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${pub.map(p => cartao(p)).join('\n            ')}
            </div>
        </section>`
    });

    // ---------- artigos ----------
    const paginaArtigo = (p, previa) => {
        const quando = p.data + 'T09:00:00-03:00';
        const outros = pub.filter(o => o.slug !== p.slug).slice(0, 3);
        const convite = p.ferramenta ? `
            <aside class="blog-convite bg-gray-800 border border-gray-700 rounded-xl p-4 md:p-5 shadow-lg max-w-3xl">
                <p class="text-xs font-semibold text-emerald-400 tracking-wide">FAÇA A CONTA</p>
                <p class="mt-1 font-semibold text-gray-100">${esc(p.ferramenta.titulo.replace(/ \| ExCalc$/, ''))}</p>
                <p class="mt-1 text-sm text-gray-400">${esc(p.ferramenta.resumo)}</p>
                <a href="/${p.ferramenta.arquivo === 'index.html' ? '' : p.ferramenta.arquivo}" class="blog-botao inline-block mt-3 bg-emerald-500 hover:bg-emerald-600 text-gray-950 font-bold px-4 py-2 rounded-lg text-sm">Abrir a calculadora</a>
            </aside>` : '';
        const conteudo = `<section id="tab-blog" class="tab-content space-y-6">
            ${migalhas([['Início', '/'], ['Blog', previa ? `/blog/${AGENDA}/` : '/blog/'], [p.titulo]])}
            ${previa ? `<p class="blog-previa text-xs font-semibold text-amber-400">PRÉVIA: este artigo entra no ar em ${dataCurta(p.data)} às 9h.</p>` : ''}
            <header class="max-w-3xl space-y-2">
                <h1 class="text-xl md:text-3xl font-bold text-emerald-400 leading-tight">${esc(p.titulo)}</h1>
                <p class="text-sm text-gray-300">${esc(p.descricao)}</p>
                <p class="text-xs text-gray-400"><span class="blog-tipo">${esc(p.tipo)}</span> · <time datetime="${p.data}">${dataLonga(p.data)}</time> · ${p.min} min de leitura · ${AUTOR}</p>
            </header>
            <article class="artigo bg-gray-800 p-4 md:p-7 rounded-xl shadow-lg max-w-3xl">
${p.corpo}
                <p class="artigo-aviso">Conteúdo educativo, com exemplos simplificados. Não é recomendação de investimento. Regras, taxas e impostos mudam: confira sempre a fonte oficial antes de decidir.</p>
            </article>${convite}
${outros.length ? `            <section aria-labelledby="leia-tambem" class="space-y-3">
                <h2 id="leia-tambem" class="text-lg font-bold text-emerald-400">Leia também</h2>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                ${outros.map(o => cartao(o, 'h3')).join('\n                ')}
                </div>
                <p><a href="/blog/" class="text-sm text-emerald-400 underline underline-offset-2">Ver todos os artigos</a></p>
            </section>` : ''}
        </section>`;
        const titulo = previa ? 'Prévia: ' + p.titulo : `${p.titulo} | Blog ExCalc`;
        const endereco = previa ? `${dominio}/blog/${AGENDA}/${p.slug}/` : url(p);
        return {
            titulo,
            meta: previa
                ? meta({ titulo, descricao: p.descricao, endereco, robots: 'noindex, nofollow' })
                : meta({ titulo, descricao: p.descricao, endereco, tipo: 'article',
                    extra: [`<meta property="article:published_time" content="${quando}">`, `<meta property="article:author" content="${AUTOR}">`],
                    grafo: [
                        { '@type': 'BlogPosting', headline: p.titulo, description: p.descricao, url: endereco, mainEntityOfPage: endereco,
                            datePublished: quando, dateModified: quando, inLanguage: 'pt-BR', wordCount: p.palavras, image: dominio + '/og-image.png',
                            author: { '@type': 'Organization', name: AUTOR, url: dominio + '/sobre.html' }, publisher: org,
                            isPartOf: { '@type': 'Blog', name: 'Blog ExCalc', url: dominio + '/blog/' } },
                        { '@type': 'BreadcrumbList', itemListElement: [
                            { '@type': 'ListItem', position: 1, name: 'Início', item: dominio + '/' },
                            { '@type': 'ListItem', position: 2, name: 'Blog', item: dominio + '/blog/' },
                            { '@type': 'ListItem', position: 3, name: p.titulo, item: endereco }] }] }),
            conteudo
        };
    };
    for (const p of pub) montarPagina(gravar, p.slug, paginaArtigo(p, false));

    // ---------- agenda interna (noindex; quem souber o endereço abre) ----------
    const ord = posts.slice().sort((a, b) => a.data.localeCompare(b.data) || a.slug.localeCompare(b.slug));
    const prox = ord.find(p => p.data > hoje);
    let mes = '', itens = '';
    for (const p of ord) {
        const [a, m] = p.data.split('-');
        if (a + m !== mes) {
            if (mes) itens += '            </ol>\n';
            mes = a + m;
            itens += `            <h2 class="text-lg font-bold text-emerald-400 mt-4">${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} de ${a}</h2>\n            <ol class="agenda-blog">\n`;
        }
        const noAr = p.data <= hoje;
        const dia = DIAS[new Date(p.data + 'T12:00:00Z').getUTCDay()];
        itens += `                <li class="${noAr ? 'no-ar' : ''}"><span class="agenda-data">${dia} ${dataCurta(p.data)}</span><span class="agenda-st">${noAr ? 'no ar' : 'agendado'}</span><a href="${noAr ? `/blog/${p.slug}/` : `/blog/${AGENDA}/${p.slug}/`}">${esc(p.titulo)}</a></li>\n`;
    }
    if (mes) itens += '            </ol>\n';
    montarPagina(gravar, AGENDA, {
        titulo: 'Agenda do blog | ExCalc',
        meta: meta({ titulo: 'Agenda do blog', descricao: 'Agenda interna de publicações do blog.', endereco: `${dominio}/blog/${AGENDA}/`, robots: 'noindex, nofollow' }),
        conteudo: `<section id="tab-blog" class="tab-content space-y-4">
            <h1 class="text-xl md:text-2xl font-bold text-emerald-400">Agenda do blog</h1>
            <p class="text-sm text-gray-400 -mt-2">Página interna: não aparece no menu, no sitemap nem no Google. ${ord.filter(p => p.data <= hoje).length} de ${ord.length} artigos no ar${prox ? `. Próximo: ${dataCurta(prox.data)}, ${esc(prox.titulo)}` : ''}.</p>
${itens}        </section>`
    });
    for (const p of posts.filter(p => p.data > hoje)) montarPagina(gravar, `${AGENDA}/${p.slug}`, paginaArtigo(p, true));

    // ---------- feed RSS ----------
    const rfc = d => new Date(d + 'T12:00:00Z').toUTCString().replace('12:00:00 GMT', '09:00:00 -0300');
    fs.writeFileSync(path.join(dirBlog, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Blog ExCalc</title>
  <link>${dominio}/blog/</link>
  <atom:link href="${dominio}/blog/feed.xml" rel="self" type="application/rss+xml"/>
  <description>Dicas financeiras e curiosidades sobre dinheiro.</description>
  <language>pt-BR</language>
${pub.length ? `  <lastBuildDate>${rfc(pub[0].data)}</lastBuildDate>\n` : ''}${pub.slice(0, 20).map(p => `  <item>
    <title>${esc(p.titulo)}</title>
    <link>${url(p)}</link>
    <guid isPermaLink="true">${url(p)}</guid>
    <pubDate>${rfc(p.data)}</pubDate>
    <description>${esc(p.descricao)}</description>
  </item>`).join('\n')}
</channel>
</rss>
`, 'utf8');

    // sitemap só do blog (/blog/sitemap.xml): índice + artigos no ar. O sitemap.xml principal também lista tudo.
    const urlsBlog = (pub.length ? [{ loc: dominio + '/blog/', mod: pub[0].data, pri: '0.7' }] : []).concat(pub.map(p => ({ loc: url(p), mod: p.data, pri: '0.6' })));
    fs.writeFileSync(path.join(dirBlog, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsBlog.map(u => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.mod}</lastmod>
    <priority>${u.pri}</priority>
  </url>`).join('\n')}
</urlset>
`, 'utf8');

    if (!todos && !dataArg) {
        fs.writeFileSync(path.join(__dirname, 'blog', 'publicados.txt'), pub.slice().reverse().map(p => `${p.data} ${p.slug}`).join('\n') + '\n', 'utf8');
    }
    return { pub, prox, total: posts.length,
        sitemap: urlsBlog,
        cartao };
}

module.exports = { opcoes, lerPosts, gerar };
