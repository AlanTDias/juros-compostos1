// Unix passeando pela página Sobre (ideia de "pet de área de trabalho", com arte própria do ExCalc).
// "Chãos": a borda de cima do cartão "Sobre o ExCalc", os títulos e negritos do cartão (degraus) e o rodapé.
// Cenas: sentado, parado, andando, correndo, pulo, espreguiçar, olhar para cima, carinho, virar, deitar/deitado/
// brincar deitado/levantar e patada/bote na bolinha (essas duas só baixam quando alguém mexe na bolinha).
// Ele vira para o mouse, segue o cursor pelo chão e brinca com a bolinha (arraste e jogue). Clique/toque nele = carinho. Nunca passa por cima de anúncio. Decorativo: aria-hidden e não lê nada do que o
// usuário digita. As animações rodam mesmo com "reduzir movimento" ligado (pedido do dono).
(function () {
    'use strict';
    const cartao = document.querySelector('#tab-sobre > div.bg-gray-800');
    const titulo = document.querySelector('#tab-sobre > h1');
    const rodape = document.querySelector('footer');
    if (!cartao || !rodape || window.innerWidth < 360 || !window.fetch || !window.URL) return;

    // ---------- cenas (todos os arquivos na mesma escala; na tela ficam a 80/130 do tamanho) ----------
    // ox: quanto o centro da imagem fica à direita do centro do gato (px do arquivo, gato olhando para a direita),
    // para ele não mudar de lugar ao trocar de cena. desce: px que passam da linha das patas (ponta do rabo).
    // vezes: 1 = toca uma vez (ms = duração); sem "vezes" = repete.
    const K = 80 / 130;
    const CENAS = {
        sentado: { src: 'unix/sentado.webp', w: 178, h: 130, ox: -15.7, desce: 6 },
        parado: { src: 'unix/parado.webp', w: 175, h: 116, ox: -12.8, desce: 1 },
        andando: { src: 'unix/andando.webp', w: 176, h: 117, ox: -11.9, desce: 1 },
        pulo: { src: 'unix/pulo.webp', w: 176, h: 117, ox: -11.9, desce: 1 },
        rapido: { src: 'unix/andando_rapido.webp', w: 176, h: 117, ox: -11.9, desce: 1 },
        arrancar: { src: 'unix/arrancar.webp', w: 199, h: 118, ox: -19.0, desce: 1, vezes: 1, ms: 1250, vel: [100, 118, 212, 236] },
        // subir: o vídeo do pulo INTEIRO numa cena só (video4/salto3.py, câmera fixa, base = chão do vídeo).
        // fases (ms): sai do chão, fica em pé no ar (patas para cima), 2º salto, pousa. pata: px do arquivo do chão do vídeo
        // até o alto das patas da frente nessa fase. pes/cxs: ver abaixo.
        subir: { src: 'unix/subir.webp', w: 223, h: 165, ox: 4.1, desce: 15.7, vezes: 1, ms: 3250, avanco: 4.0,   // 2x (pedido do dono)
                 fases: [750, 1417, 2667, 3083], pata: 97.8, noAr: 1,
                 pesDe: 64, pes: [10.8, 18.7, 27.1, 35.6, 43.1, 48.9, 46.3, 33.2, 17.3, 4.7, 0.5, 0.7],   // pés acima do chão do vídeo (px do arquivo) a partir do quadro pesDe (2º salto)
                 cxs: [0.0, 0.5, 1.1, 1.4, 1.4, 0.9, 0.2, -0.5, -0.8, -0.8, -0.5, 0.0, 0.9, 2.4, 4.6, 7.5, 10.4, 13.0, 14.7, 16.1, 17.6, 19.2, 21.0, 23.1, 26.0, 30.1, 35.3, 40.8, 45.4, 49.2, 52.0, 54.3, 56.2, 57.7, 58.4, 58.6, 58.7, 58.9, 58.8, 58.7, 58.4, 58.3, 58.0, 57.6, 56.9, 56.0, 55.4, 54.8, 54.2, 53.2, 51.9, 50.9, 50.2, 50.1, 50.9, 52.0, 53.0, 53.1, 52.7, 52.3, 52.0, 52.1, 52.3, 52.7, 53.4, 54.1, 54.5, 54.3, 53.1, 44.3, 33.7, 21.7, 15.2, 9.7, 6.4, 5.1, 5.0, 4.9] },   // centro do corpo em cada quadro (rel. ao 1º, px do arquivo), suavizado   // noAr: escala no ar (1 = natural; o +15% pedido foi sobre a imagem travada em 0,854 → dá ≈ o natural)   // pata calibrada na tela (a medida do script pega o queixo). MENOR = gato pendurado MAIS ALTO
        // descer: vídeo d402e164 (video4/descer3.py v2): agachado olhando para baixo, estica a pata, CAI com gravidade entre
        // as fases (ms), pousa com as patas da frente e traz as de trás. Base da imagem = chão de BAIXO do vídeo; degrau: px do
        // arquivo do degrau do vídeo. esc: escala da cena toda (encaixe no parado). centro/centroParado: o CORPO fica parado (centro de massa sem rabo e patas).
        descer: { src: 'unix/descer.webp', w: 199, h: 135, ox: -19.7, desce: 0.7, vezes: 1, ms: 2375, degrau: 38.8,
                  pousa: 1667, gravidade: 2000, esc: 0.98, avanca: 500,
                  centroParado: 5.6, centro: [-10.4, -10.1, -9.6, -9.2, -8.9, -8.4, -7.7, -6.9, -6.6, -6.5, -6.4, -6.2, -6.0, -5.8, -5.5, -5.2, -4.9, -4.7, -4.0, -3.2, -2.6, -2.4, -2.4, -2.5, -2.6, -2.7, -2.0, -1.2, -0.5, -0.4, -0.4, -0.5, -0.6, -0.6, -0.1, 1.5, 3.2, 5.0, 6.3, 7.6, 8.1, 8.0, 7.6, 7.2, 6.8, 6.4, 6.0, 5.4, 4.9, 4.3, 3.7, 3.2, 2.5, 1.3, 0.0, -0.8, -0.9] },   // frente: ponta da frente em cada quadro (px do arquivo, rel. à referência); frenteParado: a do parado   // pousa no quadro 40 (pedido do dono); a queda dura o tempo de cair a altura com essa gravidade (px/s², 0,25–0,5 s) e termina no pouso; avanca: ms em que começa a ir para a frente
        correr: { src: 'unix/correr.webp', w: 201, h: 119, ox: -19.0, desce: 1, vel: 254 },
        espreguicar: { src: 'unix/espreguicar.webp', w: 185, h: 131, ox: -9.0, desce: 1, vezes: 1, ms: 4750 },
        carinho: { src: 'unix/carinho.webp', w: 188, h: 122, ox: -18.4, desce: 1, vezes: 1, ms: 2500 },
        olharCima: { src: 'unix/olhar_cima.webp', w: 193, h: 124, ox: -19.1, desce: 1, vezes: 1, ms: 2750 },
        // cenas novas (video4/cenas_unix.py). toque: ms até a pata encostar na bolinha. avanco: px do arquivo que o corpo anda.
        virar: { src: 'unix/virar.webp', w: 234.8, h: 130.4, ox: 11.4, desce: 3.3, vezes: 1, ms: 1583, avanco: -16.3 },   // ≈145 px na tela: o que o dono via (117, travado) × 1,07 × 1,05 × 1,10
        patada: { src: 'unix/patada.webp', w: 192, h: 133, ox: -9.5, desce: 15, vezes: 1, ms: 5250, toque: 1750 },
        bote: { src: 'unix/bote.webp', w: 236.0, h: 145.2, ox: -8.0, desce: 2.1, vezes: 1, ms: 6333, toque: 3420 },   // ≈145 px na tela: o que o dono via (117, travado) × 1,13 × 1,10
        deitar: { src: 'unix/deitar.webp', w: 160, h: 128, ox: -18.4, desce: 14, vezes: 1, ms: 3167 },
        deitado: { src: 'unix/deitado.webp', w: 128, h: 79, ox: -7.6, desce: 1 },
        brincarDeitado: { src: 'unix/brincar_deitado.webp', w: 159, h: 89, ox: 4.8, desce: 2, vezes: 1, ms: 5083 },
        levantar: { src: 'unix/levantar.webp', w: 160, h: 128, ox: -18.4, desce: 14, vezes: 1, ms: 1583 }
    };
    const DEITADO = ['deitar', 'deitado', 'brincarDeitado', 'levantar'];
    const PRIMEIRAS = ['sentado', 'parado', 'andando', 'pulo', 'deitado', 'levantar'];   // o resto carrega depois, sem pressa
    const BOLA = ['patada', 'bote'];   // as mais pesadas: só quando alguém pega a bolinha
    const VEL = 66.1 * K;          // px/s: o mesmo passo do vídeo, para as patas não patinarem
    const VEL_RAPIDO = VEL * 2;    // reserva: o andar tocado no dobro da velocidade (se a corrida de verdade não carregou)
    // arrancar/correr: px/s do ARQUIVO medidos no vídeo (pé apoiado no chão); vel do arrancar = curva em 4 pontos (0, 1/3, 2/3, 1)
    function velArranque(t) {
        const v = CENAS.arrancar.vel, p = Math.min(2.999, Math.max(0, t) * 3), i = Math.floor(p);
        return (v[i] + (v[i + 1] - v[i]) * (p - i)) * K;
    }
    // troca de passo: anda; se o alvo está longe, arranca (vídeo anda -> corre) e corre; perto do alvo volta a andar
    function criarMarcha(podeCorrer) {
        const m = { fase: 'andando', t0: performance.now(), meu: ticket };
        cena('andando');
        return (agora, falta) => {
            const longe = Math.abs(falta), corre = podeCorrer && tem('arrancar') && tem('correr');
            if (!corre) {      // reserva antiga: andar acelerado
                const v = podeCorrer && longe > 25 && tem('rapido') ? VEL_RAPIDO : VEL;
                cena(v === VEL ? 'andando' : 'rapido'); return v;
            }
            if (m.fase !== 'andando' && longe < 45) { m.fase = 'andando'; m.t0 = agora; cena('andando'); }
            if (m.fase === 'andando') {
                if (longe > 140 && agora - m.t0 > 350) {
                    m.fase = 'preparando';
                    reiniciar('arrancar').then(() => {
                        if (m.meu !== ticket || m.fase !== 'preparando') return;
                        m.fase = 'arrancar'; m.t0 = performance.now(); cena('arrancar');
                    });
                }
                return VEL;
            }
            if (m.fase === 'preparando') return VEL;
            if (m.fase === 'arrancar') {
                const t = (agora - m.t0) / CENAS.arrancar.ms;
                if (t < 1) return velArranque(t);
                m.fase = 'correr'; cena('correr');
            }
            return CENAS.correr.vel * K;
        };
    }
    const LARG = 190 * K, ALT = 132 * K, MEIA = 110 * K / 2;      // MEIA: meia largura do corpo (limite das bordas)

    const css = document.createElement('style');
    css.textContent = `
footer{position:relative;margin-top:96px!important}
.unix-p{position:absolute;left:0;top:0;width:${LARG}px;height:${ALT}px;z-index:30;pointer-events:none;opacity:0;transition:opacity .4s;will-change:transform}
.unix-p.unix-p--visivel{opacity:1}
.unix-p-corpo{position:absolute;inset:0;transform-origin:50% 100%}
.unix-p-corpo img{position:absolute;bottom:0;max-width:none;opacity:0;transition:opacity .14s;pointer-events:none;cursor:pointer;-webkit-user-drag:none;user-select:none}
.unix-p-corpo img.unix-p--on{opacity:1;pointer-events:auto;transition:none}
.unix-p-sombra{position:absolute;left:50%;bottom:-3px;width:58%;height:7px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.35),transparent);transition:opacity .2s}
.unix-p--no-ar .unix-p-sombra{opacity:0}
.unix-p-coracao{position:absolute;bottom:62%;font-size:16px;color:#f472b6;pointer-events:none;animation:unix-p-sobe 1.4s ease-out forwards}
.unix-p-balao{position:absolute;bottom:100%;left:50%;transform:translateX(-50%);padding:2px 8px;border-radius:10px;font:600 12px/1.4 Inter,system-ui,sans-serif;white-space:nowrap;background:rgb(var(--gray-800));color:rgb(var(--gray-100));border:1px solid var(--border-card);pointer-events:none;animation:unix-p-balao 2s ease-out forwards}
.unix-bola{position:absolute;left:0;top:0;width:20px;height:20px;z-index:31;cursor:grab;touch-action:none;will-change:transform;opacity:0;transition:opacity .4s}
.unix-bola.unix-p--visivel{opacity:1}
.unix-bola:active{cursor:grabbing}
.unix-bola svg{display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))}
@keyframes unix-p-sobe{from{transform:translate(0,0) scale(.6);opacity:0}15%{opacity:1}to{transform:translate(var(--dx),-70px) scale(1.1);opacity:0}}
@keyframes unix-p-balao{from{opacity:0;margin-bottom:0}15%,75%{opacity:1;margin-bottom:6px}to{opacity:0;margin-bottom:12px}}`;
    document.head.appendChild(css);

    const el = document.createElement('div');
    el.className = 'unix-p';
    el.setAttribute('aria-hidden', 'true');
    const corpo = document.createElement('div');
    corpo.className = 'unix-p-corpo';
    const sombra = document.createElement('div');
    sombra.className = 'unix-p-sombra';
    corpo.appendChild(sombra);
    el.appendChild(corpo);

    // Cada cena vira um <img>. O arquivo é baixado UMA vez (blob); as cenas que tocam uma vez ganham um endereço
    // novo em memória a cada vez (URL.createObjectURL), senão o navegador continuaria a animação de onde parou.
    const img = {}, blobs = {};
    function criarImg(nome) {
        const c = CENAS[nome], i = new Image(Math.round(c.w * K), Math.round(c.h * K));
        i.alt = ''; i.decoding = 'async'; i.draggable = false;
        i.style.left = `calc(50% - ${(c.w * K / 2 - c.ox * K).toFixed(1)}px)`;
        i.style.marginBottom = -c.desce * K + 'px';
        i.addEventListener('click', carinho);
        img[nome] = i; corpo.appendChild(i);
    }
    const baixando = {};
    function carregar(nome) {                 // cada cena baixa uma vez só, mesmo se pedida de novo
        return baixando[nome] || (baixando[nome] = baixar(nome));
    }
    async function baixar(nome) {
        const r = await fetch(CENAS[nome].src);
        if (!r.ok) throw new Error(nome);
        blobs[nome] = await r.blob();
        criarImg(nome);
        img[nome].src = URL.createObjectURL(blobs[nome]);
        await img[nome].decode().catch(() => { });
    }
    async function reiniciar(nome) {          // recomeça uma cena de "uma vez" do primeiro quadro
        const i = img[nome], antigo = i.src;
        i.src = URL.createObjectURL(blobs[nome]);
        await i.decode().catch(() => { });
        URL.revokeObjectURL(antigo);
    }

    // ---------- estado ----------
    const g = { chao: 'cartao', x: 0, y: 0, dir: -1, sx: 1, sy: 1, rot: 0, modo: 'sentado', cena: '' };
    let animando = null, timer = null, ticket = 0;
    const depois = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
    const sorteio = (a, b) => a + Math.random() * (b - a);
    const tem = nome => !!img[nome];

    function desenhar() {
        el.style.transform = `translate(${(g.x - LARG / 2).toFixed(1)}px, ${(g.y - ALT).toFixed(1)}px)`;
        corpo.style.transform = `scale(${(g.dir * g.sx).toFixed(3)}, ${g.sy.toFixed(3)}) rotate(${g.rot.toFixed(1)}deg)`;
    }
    function cena(nome) {
        g.cena = nome;
        for (const [n, i] of Object.entries(img)) i.classList.toggle('unix-p--on', n === nome);
        el.classList.toggle('unix-p--no-ar', nome === 'pulo');
    }
    function parar() { if (animando) cancelAnimationFrame(animando); animando = null; ticket++; clearTimeout(timer); }
    // animação genérica por tempo (t de 0 a 1); para sozinha se outra ação começar
    function animar(ms, aCada, fim) {
        const meu = ticket; let t0 = null;
        const passo = agora => {
            if (meu !== ticket) return;
            if (t0 === null) t0 = agora;
            const t = Math.min(1, (agora - t0) / ms);
            aCada(t); desenhar();
            if (t >= 1) { animando = null; fim && fim(); return; }
            animando = requestAnimationFrame(passo);
        };
        animando = requestAnimationFrame(passo);
    }
    const esperar = (ms, fn) => { const meu = ticket; setTimeout(() => { if (meu === ticket) fn(); }, ms); };

    // ---------- chão ----------
    // "degraus": títulos e textos em negrito do cartão (ele desce por eles até o rodapé)
    function textos() {
        // só os títulos (pedido do dono: negritos do texto não servem de apoio)
        return [...cartao.querySelectorAll('h2')].filter(e => e.getClientRects().length && e.textContent.trim().length > 3);
    }
    // "rodapé" do cartão: a borda de baixo dele, por dentro (também é degrau)
    const ehDegrau = n => n[0] === 't' || n === 'linha';
    // todos os degraus que existem agora (textos em negrito/títulos + a linha do fim do cartão)
    function degraus() {
        const d = textos().map((e, i) => ({ nome: 't' + i, c: chao('t' + i) }));
        d.push({ nome: 'linha', c: chao('linha') });
        return d;
    }
    function chao(nome) {
        const sx = scrollX, sy = scrollY;
        if (nome === 'linha') {
            const r = cartao.getBoundingClientRect();
            return livre({ y: r.bottom + sy - 2, a: r.left + 12 + MEIA + sx, b: r.right - 12 - MEIA + sx });
        }
        if (nome[0] === 't') {
            const e = textos()[+nome.slice(1)];
            if (!e) return chao('rodape');
            const f = document.createRange(); f.selectNodeContents(e);
            const r = f.getClientRects()[0];                       // 1ª linha do texto
            let a = r.left + sx + MEIA * 0.5, b = r.right + sx - MEIA * 0.5;
            if (b < a) a = b = (r.left + r.right) / 2 + sx;        // texto curto: fica no meio dele
            return livre({ y: r.top + sy + r.height * 0.2, a, b, min: 0 });   // pisa no alto das letras
        }
        if (nome === 'cartao') {
            const r = cartao.getBoundingClientRect();
            return livre({ y: r.top + sy, a: inicioCartao(r) + MEIA + sx, b: r.right - 12 - MEIA + sx });
        }
        const f = rodape.getBoundingClientRect();
        return livre({ y: f.top + sy, a: f.left + 16 + MEIA + sx, b: f.right - 16 - MEIA + sx });
    }
    // onde começa o chão do alto do cartão (tela): depois do fim do TEXTO do título (o h1 ocupa a linha toda)
    function inicioCartao(r) {
        let ini = r.left + 12;
        if (titulo) { const faixa = document.createRange(); faixa.selectNodeContents(titulo); ini = Math.max(ini, faixa.getBoundingClientRect().right + 16); }
        return ini;
    }
    function livre(c) {
        // corta os trechos em que o gato encostaria num anúncio do AdSense
        const anuncios = [...document.querySelectorAll('ins.adsbygoogle, iframe[id^="aswift"], iframe[src*="googlesyndication"], div[id^="google_ads"]')]
            .map(a => a.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
        c.cortes = anuncios.filter(r => r.bottom + scrollY > c.y - ALT - 20 && r.top + scrollY < c.y + 20)
            .map(r => [r.left + scrollX - MEIA - 20, r.right + scrollX + MEIA + 20]);
        return c;
    }
    function trecho(c, x) {
        let a = c.a, b = c.b;
        for (const [ca, cb] of c.cortes) {
            if (x <= ca) b = Math.min(b, ca);
            else if (x >= cb) a = Math.max(a, cb);
            else return null;
        }
        return b - a >= (c.min ?? 20) ? [a, b] : null;
    }

    // ---------- ações ----------
    function sentar(ms) {
        parar(); tentativas = 0; g.modo = 'sentado'; g.sx = g.sy = 1; g.rot = 0; cena('sentado'); desenhar();
        depois(decidir, ms ?? sorteio(5000, 11000));
    }
    function ficarEmPe(ms, depoisDisso) {
        parar(); g.modo = 'parado'; g.sx = g.sy = 1; g.rot = 0; cena('parado'); desenhar();
        esperar(ms, depoisDisso);
    }
    // toca uma cena de "uma vez" (espreguiçar, carinho) e continua
    async function tocar(nome, depoisDisso, aoTocar) {
        if (!tem(nome)) return depoisDisso();
        parar(); const meu = ticket;
        g.modo = nome; g.sx = g.sy = 1; g.rot = 0;
        await reiniciar(nome);
        if (meu !== ticket) return;
        cena(nome); desenhar();
        if (aoTocar && CENAS[nome].toque) esperar(CENAS[nome].toque, aoTocar);
        esperar(CENAS[nome].ms - 60, depoisDisso);
    }
    // vira de lado "achatando" o corpo (em vez de espelhar de repente)
    function virar(novaDir, depoisDisso) {
        if (novaDir === g.dir) return depoisDisso();
        if (tem('virar')) {      // giro de verdade (vídeo): direita -> de frente -> esquerda; espelhado faz o contrário
            parar(); const meu = ticket;
            g.modo = 'virando'; g.sx = g.sy = 1; g.rot = 0;
            reiniciar('virar').then(() => {
                if (meu !== ticket) return;
                cena('virar'); desenhar();
                esperar(CENAS.virar.ms - 40, () => {
                    g.x += CENAS.virar.avanco * K * g.dir; g.dir = novaDir;
                    cena('parado'); desenhar(); depoisDisso();
                });
            });
            return;
        }
        parar(); g.modo = 'virando';
        if (g.cena === 'sentado') cena('parado');
        const de = g.dir;
        animar(260, t => {
            const s = Math.cos(t * Math.PI);          // 1 -> 0 -> -1
            g.dir = s >= 0 ? de : novaDir; g.sx = Math.max(0.04, Math.abs(s)); g.sy = 1 + 0.05 * Math.sin(t * Math.PI);
        }, () => { g.dir = novaDir; g.sx = 1; g.sy = 1; depoisDisso(); });
    }
    function andarAte(alvo, aoChegar, correndo) {
        if (Math.abs(alvo - g.x) < 0.5) return aoChegar();      // já está lá (não vira à toa)
        const dir = alvo >= g.x ? 1 : -1;
        virar(dir, () => {
            parar(); g.modo = 'andando';
            const meu = ticket, marcha = criarMarcha(correndo); let antes = performance.now();
            const passo = agora => {
                if (meu !== ticket) return;
                const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
                const falta = alvo - g.x;
                g.x += Math.sign(falta) * Math.min(Math.abs(falta), marcha(agora, falta) * dt);
                g.y = chao(g.chao).y; desenhar();
                if (Math.abs(alvo - g.x) < 0.5) { animando = null; aoChegar(); return; }
                animando = requestAnimationFrame(passo);
            };
            animando = requestAnimationFrame(passo);
        });
    }
    // pulo: agacha, sai com o corpo esticado, cai com gravidade e amortece na chegada
    function pularPara(x1, chaoNovo, aoChegar) {
        virar(Math.abs(x1 - g.x) < 2 ? g.dir : x1 >= g.x ? 1 : -1, () => {   // reto (sem andar para o lado): não vira
            parar(); g.modo = 'pulando';
            const meu = ticket, yFim = () => chao(chaoNovo).y;
            const pousar = () => {
                g.chao = chaoNovo; g.y = yFim(); g.rot = 0; cena('parado');
                animar(220, t => { g.sy = 1 - 0.16 * Math.sin(t * Math.PI); g.sx = 1 + 0.08 * Math.sin(t * Math.PI); },
                    () => { g.sx = g.sy = 1; aoChegar(); });
            };
            // voo com gravidade até yAlvo() (para cima: impulso para passar um pouco da altura)
            const voo = (cenaVoo, gira, yAlvo, aoFim) => {
                cena(cenaVoo);
                const x0 = g.x, y0 = g.y, gravidade = 2600, v0 = Math.max(420, Math.sqrt(2 * gravidade * Math.max(0, y0 - yAlvo() + 22)));
                const T = (v0 + Math.sqrt(v0 * v0 + 2 * gravidade * (yAlvo() - y0))) / gravidade;
                animar(T * 1000, u => {
                    const t = u * T, vy = -v0 + gravidade * t;
                    g.x = x0 + (x1 - x0) * u;
                    g.y = y0 - v0 * t + gravidade * t * t / 2;
                    g.rot = gira ? Math.max(-22, Math.min(32, vy / 40)) : 0;
                    g.sy = gira ? 1.07 - 0.07 * u : 1; g.sx = gira ? 0.96 + 0.04 * u : 1;
                }, aoFim);
            };
            // para cima: o vídeo inteiro (olha, agacha, salta, fica pendurado pelas patas da frente na borda, se puxa e pousa).
            // O script só move o chão da imagem: sobe até "pendurado" durante o salto, fica ali na fase das patas para cima
            // e vai para o degrau no 2º salto. Degrau baixo (as patas já passam da borda): fica no chão de baixo e só pula.
            const altura = g.y - yFim();
            if (altura > 30 && tem('subir')) {
                const S = CENAS.subir, [tSai, tPendura, tSolta, tPousa] = S.fases, x0 = g.x, y0 = g.y, d = g.dir;
                const suave = u => u * u * (3 - 2 * u), fase = (t, a, b) => suave(Math.min(1, Math.max(0, (t - a) / (b - a))));
                g.sx = g.sy = 1; g.rot = 0;
                reiniciar('subir').then(() => {
                    if (meu !== ticket) return;
                    cena('subir'); desenhar();
                    animar(S.ms - 40, u => {
                        const t = u * S.ms, yF = yFim();
                        // tamanho: cresce até noAr durante o 1º salto e volta ao normal no 2º (no chão = tamanho do parado, sem pulo na troca)
                        const esc = 1 + (S.noAr - 1) * (t < tSolta ? fase(t, tSai, tPendura) : 1 - fase(t, tSolta, tPousa));
                        g.sx = g.sy = esc;
                        const yP = Math.min(y0, yF + S.pata * K * S.noAr + AJUSTE_GARRA);
                        // 2º salto: os PÉS sobem num caminho suave do pendurado até o degrau; a imagem é posta para isso descontando
                        // o pulinho do vídeo (senão os pés passavam ~12 px por cima do degrau e caíam = "salto" no fim)
                        const pes = q => { const i = Math.floor(q / (1000 / 24)) - S.pesDe; return (S.pes[i] || 0) * K; };
                        if (t < tPendura) g.y = y0 + (yP - y0) * fase(t, tSai, tPendura);
                        else if (t < tSolta) g.y = yP;
                        else { const f0 = yP - pes(tSolta); g.y = f0 + (yF - f0) * fase(t, tSolta, tPousa) + pes(t); }
                        // o CORPO anda num caminho suave de x0 até x1; a imagem desconta o vaivém do gato no vídeo (cxs), senão no
                        // pouso ele ia ~20 px para a frente e voltava de repente
                        const cx = S.cxs[Math.min(S.cxs.length - 1, Math.floor(t / (1000 / 24)))] * K * d;
                        // lado: 80% no salto, parado enquanto está pendurado, 20% ao se puxar (antes andava o tempo todo = "escorregava")
                        g.x = x0 + (x1 - x0) * (0.8 * fase(t, tSai, tPendura) + 0.2 * fase(t, tSolta, tPousa)) - cx;
                        el.classList.toggle('unix-p--no-ar', t > tSai + 100 && t < tPousa);
                    }, () => {
                        el.classList.remove('unix-p--no-ar');
                        // o vídeo termina com o rabo erguido; esmaece mais devagar para o rabo do parado não "pular"
                        img.subir.style.transition = 'opacity .35s'; setTimeout(() => { img.subir.style.transition = ''; }, 400);
                        g.x = x1; g.chao = chaoNovo; g.y = yFim(); g.rot = 0; g.sx = g.sy = 1; cena('parado'); desenhar(); aoChegar();
                    });
                });
                return;
            }
            // para baixo (vídeo, qualquer altura): agachado olhando para baixo, estica a pata e CAI (gravidade) até o chão de baixo;
            // pousa com as patas da frente e traz as de trás. Antes da queda o degrau de cima do vídeo fica no chão atual.
            if (altura < -30 && tem('descer')) {
                const S = CENAS.descer, x0 = g.x, y0 = g.y, d = g.dir, tPousa = S.pousa;
                const queda = Math.min(0.5, Math.max(0.25, Math.sqrt(2 * Math.max(0, yFim() - y0) / S.gravidade))) * 1000, tCai = tPousa - queda;
                g.sx = g.sy = S.esc; g.rot = 0;
                reiniciar('descer').then(() => {
                    if (meu !== ticket) return;
                    cena('descer'); el.classList.add('unix-p--no-ar'); desenhar();
                    animar(S.ms - 40, u => {
                        const t = u * S.ms, gIni = y0 + S.degrau * K * S.esc, q = Math.min(1, Math.max(0, (t - tCai) / (tPousa - tCai)));
                        // fica no degrau de cima enquanto estica as patas e se inclina para a beirada (indo para a frente);
                        // cai do quadro 38 ao 40 (quando as patas de trás descem no vídeo) e pousa
                        g.y = gIni + (yFim() - gIni) * q * q;
                        const a = Math.min(1, Math.max(0, (t - S.avanca) / (tPousa - S.avanca)));
                        // a FRENTE do gato fica parada (pedido do dono: ao descer não vai para a frente): desconta o quanto a ponta da
                        // frente anda no vídeo; no fim coincide com a frente do parado em x1
                        const cc = S.centro[Math.min(S.centro.length - 1, Math.floor(t / (1000 / 24)))] * S.esc;
                        g.x = x0 + (x1 - x0) * a * a * (3 - 2 * a) + (S.centroParado - cc) * K * d;
                    }, () => {
                        el.classList.remove('unix-p--no-ar');
                        img.descer.style.transition = 'opacity .35s'; setTimeout(() => { img.descer.style.transition = ''; }, 400);
                        g.x = x1; g.chao = chaoNovo; g.y = yFim(); g.rot = 0; g.sx = g.sy = 1; cena('parado'); desenhar(); aoChegar();
                    });
                });
                return;
            }
            cena('parado');
            animar(170, t => { g.sy = 1 - 0.14 * Math.sin(t * Math.PI / 2); g.sx = 1 + 0.06 * t; }, () => voo('pulo', true, yFim, pousar));
        });
    }
    // deita, fica deitado (às vezes brinca com a pata) e levanta
    function deitarSe() {
        tocar('deitar', () => ficarDeitado(sorteio(6000, 12000), true));
    }
    // espreguicaSempre: na chegada à página ele SEMPRE se espreguiça ao levantar (espera o arquivo baixar, se preciso)
    function ficarDeitado(ms, podeBrincar, espreguicaSempre) {
        parar(); g.modo = 'deitado'; g.sx = g.sy = 1; g.rot = 0; cena('deitado'); desenhar();
        const espreguicar = () => tocar('espreguicar', () => ficarEmPe(sorteio(600, 1200), decidir));
        esperar(ms, () => podeBrincar && Math.random() < 0.5 && tem('brincarDeitado')
            ? tocar('brincarDeitado', () => ficarDeitado(sorteio(2500, 5000), false))
            : levantarSe(() => {
                if (espreguicaSempre) return carregar('espreguicar').then(() => { if (g.modo === 'levantar') espreguicar(); }, sentar);   // só se nada o interrompeu
                return Math.random() < 0.6 && tem('espreguicar') ? espreguicar() : sentar();   // depois de deitar, quase sempre se espreguiça
            }));
    }
    function levantarSe(depoisDisso) { tocar('levantar', depoisDisso); }
    // desce um "degrau" (o próximo texto em negrito abaixo dele) ou, se não houver, pula para o rodapé.
    // direto = vai descendo até o rodapé sem parar.
    function descer(aoTerminar, direto) {
        g.subindo = false;
        const t = trecho(chao(g.chao), g.x); if (!t) return reposicionar();
        const abaixo = degraus()
            .filter(d => d.c.y > g.y + 40 && trecho(d.c, (d.c.a + d.c.b) / 2)).sort((p, q) => p.c.y - q.c.y);
        const prox = abaixo[0];
        let nome, x1;
        // desce RETO (pedido do dono: ao descer não pode ir para a frente): chega bem embaixo de onde está; se embaixo não há
        // chão, primeiro anda até ficar em cima do ponto mais perto que tem e desce reto dali
        if (prox) { nome = prox.nome; x1 = clamp(g.x, prox.c.a, prox.c.b); }
        else {
            const cr = chao('rodape'), tr = trecho(cr, clamp(g.x, cr.a, cr.b)) || trecho(cr, cr.b);
            if (!tr) return aoTerminar();
            nome = 'rodape'; x1 = clamp(g.x, tr[0], tr[1]);
        }
        const x0 = clamp(x1, t[0], t[1]);
        andarAte(x0, () => ficarEmPe(sorteio(250, 600), () => pularPara(x1, nome, () => {
            if (nome === 'rodape' || !direto) return aoTerminar();
            ficarEmPe(sorteio(200, 450), () => descer(aoTerminar, true));
        })), Math.abs(x0 - g.x) > 250);      // longe: vai correndo até a beirada
    }
    // sobe um degrau (o mais perto acima, até SUBIDA px) ou, do degrau mais alto, o alto do cartão.
    // direto = vai subindo até o alto do cartão sem parar.
    const SUBIDA = 360;   // subida máxima de um degrau (pula, se agarra na borda e se puxa)
    const AJUSTE_GARRA = 0;   // px de tela: negativo = gato pendurado mais alto
    function alvoSubida() {
        const acima = degraus().filter(d => d.c.y < g.y - 30 && g.y - d.c.y <= SUBIDA && trecho(d.c, (d.c.a + d.c.b) / 2))
            .sort((p, q) => q.c.y - p.c.y);
        if (acima.length) return acima[0];
        const cc = chao('cartao');
        if (g.chao !== 'cartao' && cc.y < g.y - 20 && g.y - cc.y <= SUBIDA && trecho(cc, cc.b)) return { nome: 'cartao', c: cc };
        return null;
    }
    function podeSubir() { return !!alvoSubida(); }
    function subir(aoTerminar, direto) {
        const t = trecho(chao(g.chao), g.x), prox = alvoSubida();
        if (!t || !prox) { g.subindo = false; return aoTerminar(); }
        g.subindo = prox.nome !== 'cartao';
        const tp = trecho(prox.c, (prox.c.a + prox.c.b) / 2) || [prox.c.a, prox.c.b];
        // chegada: um pouco à frente de onde ele olha (sem dar meia-volta à toa); se o degrau está perto, pula daqui mesmo
        // salta quase reto (pedido do dono: ia muito para a frente): chega ~20 px à frente; mais longe que 30 px, anda antes
        let x1 = prox.c.a === prox.c.b ? prox.c.a : clamp(g.x + g.dir * 20, tp[0] + 4, tp[1] - 4);
        if (prox.c.a !== prox.c.b && Math.abs(x1 - g.x) < 8) x1 = clamp(g.x - g.dir * 20, tp[0] + 4, tp[1] - 4);
        const x0 = Math.abs(x1 - g.x) <= 30 ? g.x : clamp(x1 + (x1 >= g.x ? -20 : 20), t[0], t[1]);
        andarAte(x0, () => ficarEmPe(sorteio(350, 700), () => pularPara(x1, prox.nome, () => {
            if (prox.nome === 'cartao' || !direto) { g.subindo = prox.nome !== 'cartao' && g.subindo; return aoTerminar(); }
            ficarEmPe(sorteio(250, 500), () => subir(aoTerminar, true));
        })), Math.abs(x0 - g.x) > 250);
    }
    function sumir(aoSumir) { el.classList.remove('unix-p--visivel'); esperar(450, aoSumir); }
    function aparecer() { el.classList.add('unix-p--visivel'); }

    // ---------- o que fazer agora ----------
    function decidir() {
        const c = chao(g.chao), t = trecho(c, g.x);
        if (!t) return reposicionar();
        // se está sentado, primeiro levanta (às vezes se espreguiçando)
        if (g.modo === 'sentado') {
            const r = Math.random();     // 45% espreguiça, 25% deita, 30% só levanta
            if (r >= 0.45 && r < 0.7 && DEITADO.every(tem)) return deitarSe();
            if (r < 0.45 && tem('espreguicar')) return tocar('espreguicar', () => ficarEmPe(sorteio(500, 1200), decidir));
            return ficarEmPe(sorteio(600, 1400), decidir);
        }
        if (b.chao === g.chao && Math.random() < 0.25) { tentativas = 1 + Math.round(Math.random()); return perseguir(); }
        const r = Math.random();
        if (ehDegrau(g.chao)) {     // num degrau: segue para onde estava indo (subindo ou descendo); às vezes senta ali um pouco
            const depois = () => ficarEmPe(sorteio(500, 1200), () => Math.random() < 0.5 ? sentar() : decidir());
            if (r < 0.75) return g.subindo ? subir(depois) : descer(depois);
            return sentar(sorteio(3000, 6000));
        }
        if (g.chao === 'cartao' && r < 0.25 && textos().length)
            return descer(() => ficarEmPe(sorteio(500, 1200), () => Math.random() < 0.5 ? sentar() : decidir()));
        if (g.chao === 'cartao' && r < 0.35) {
            // anda até a ponta direita do cartão (ou até onde há rodapé embaixo) e pula RETO para baixo
            // (pedido do dono: ao pular para baixo não vai para a frente)
            const cr = chao('rodape'), f = trecho(cr, clamp(t[1], cr.a, cr.b)) || trecho(cr, cr.b);
            const destino = f ? clamp(t[1], f[0], f[1]) : t[1], beira = clamp(destino, t[0], t[1]);
            return andarAte(beira, () => ficarEmPe(sorteio(400, 900), () =>
                pularPara(destino, 'rodape', () => ficarEmPe(sorteio(800, 1600), () => sentar()))));
        }
        if (g.chao === 'rodape' && r < 0.3 && podeSubir())   // escala o fim do cartão e vai subindo pelos negritos
            return subir(() => ficarEmPe(sorteio(500, 1200), () => Math.random() < 0.6 ? sentar() : decidir()), true);
        if (g.chao === 'rodape' && r < 0.45) {
            // sai pelo canto direito do rodapé e reaparece entrando pela ponta direita do cartão
            return andarAte(t[1], () => sumir(() => esperar(sorteio(2500, 5000), () => {
                const cc = chao('cartao'), tc = trecho(cc, cc.b);
                if (!tc) return reposicionar();
                g.chao = 'cartao'; g.x = tc[1]; g.y = cc.y; g.dir = -1;
                aparecer();
                andarAte(sorteio(tc[0], tc[1] - 30), () => ficarEmPe(sorteio(800, 1500), () => sentar()));
            })));
        }
        // passeio curto no mesmo chão; no fim, fica em pé um pouco e senta (ou segue andando)
        let alvo = sorteio(t[0], t[1]);
        if (Math.abs(alvo - g.x) < 50) alvo = g.x + (g.x - t[0] > t[1] - g.x ? -1 : 1) * 70;
        andarAte(Math.min(t[1], Math.max(t[0], alvo)), () => ficarEmPe(sorteio(900, 2200),
            () => Math.random() < 0.65 ? sentar() : decidir()));
    }

    function reposicionar() {
        parar();
        const chaoAntes = g.chao, xAntes = g.x;
        for (const nome of ['cartao', 'rodape']) {
            const c = chao(nome), t = trecho(c, nome === 'cartao' ? c.b : c.b - 60);
            if (t) {
                g.chao = nome; g.y = c.y; g.dir = -1;
                g.x = Math.min(t[1], Math.max(t[0], nome === chaoAntes && xAntes ? xAntes : t[1]));
                return sentar();
            }
        }
        el.classList.remove('unix-p--visivel');
    }

    // carinho: ergue a cabeça de olhos fechados, corações e "prrr…"
    function carinho(e) {
        e.preventDefault();
        if (g.modo === 'pulando' || g.modo === 'carinho') return;
        for (let k = 0; k < 3; k++) setTimeout(() => {
            const c = document.createElement('span');
            c.className = 'unix-p-coracao'; c.textContent = '♥';
            c.style.left = (40 + Math.random() * 30) + '%';
            c.style.setProperty('--dx', (Math.random() * 30 - 15).toFixed(0) + 'px');
            el.appendChild(c); setTimeout(() => c.remove(), 1500);
        }, 300 + k * 260);
        if (!el.querySelector('.unix-p-balao')) {
            const b = document.createElement('span');
            b.className = 'unix-p-balao'; b.textContent = 'prrr…';
            el.appendChild(b); setTimeout(() => b.remove(), 2100);
        }
        if (DEITADO.includes(g.modo)) return;     // deitado: só os corações e o "prrr…", continua deitado
        tocar('carinho', () => ficarEmPe(sorteio(800, 1500), () => Math.random() < 0.5 ? sentar() : decidir()));
    }

    // ---------- bolinha (novelo desenhado aqui, arte própria) ----------
    const R = 10;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const bola = document.createElement('div');
    bola.className = 'unix-bola';
    bola.title = 'Arraste e jogue a bolinha para o Unix';
    bola.setAttribute('aria-hidden', 'true');
    bola.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20"><circle cx="10" cy="10" r="9.2" fill="#ec4899"/>' +
        '<path d="M3 7c4-2 10-2 14 1M2.5 11c5-2 11-1.5 15 1.5M5 16.5c3-3 8-4 11-3M7 2.6c-1 4 0 10 4 15.6M12.5 2c-2 4-2 9 1 15" fill="none" stroke="#9d174d" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>' +
        '<circle cx="10" cy="10" r="9.2" fill="none" stroke="#831843" stroke-width=".8"/></svg>';
    const b = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, chao: null, segura: false };
    // a bolinha para nos mesmos lugares em que o gato anda (cartão, rodapé, títulos e a borda de baixo do cartão);
    // usa a superfície inteira (o gato tem margens; ela não), menos o trecho do título no alto do cartão, onde o gato não
    // anda (ali ela cai para o título de baixo). [0] = cartão, [1] = rodapé, depois os degraus.
    function chaosBola() {
        const r = cartao.getBoundingClientRect(), f = rodape.getBoundingClientRect(), sx = scrollX, sy = scrollY;
        const lista = [{ nome: 'cartao', y: r.top + sy, a: inicioCartao(r) + sx, b: r.right + sx },
                       { nome: 'rodape', y: f.top + sy, a: f.left + sx, b: f.right + sx }];
        textos().forEach((e, i) => {
            const fx = document.createRange(); fx.selectNodeContents(e);
            const t = fx.getClientRects()[0]; if (!t) return;
            lista.push({ nome: 't' + i, y: t.top + sy + t.height * 0.2, a: t.left + sx, b: t.right + sx });   // alto das letras, igual ao gato
        });
        lista.push({ nome: 'linha', y: r.bottom + sy - 2, a: r.left + 12 + sx, b: r.right - 12 + sx });
        return lista;
    }
    function desenharBola() { bola.style.transform = `translate(${(b.x - R).toFixed(1)}px, ${(b.y - R).toFixed(1)}px) rotate(${b.rot.toFixed(0)}deg)`; }
    let bolaAnim = null, bolaAntes = 0;
    function soltarBola() { if (bolaAnim) return; bolaAntes = performance.now(); bolaAnim = requestAnimationFrame(fisica); }
    function fisica(agora) {
        const dt = Math.min(0.033, (agora - bolaAntes) / 1000); bolaAntes = agora;
        const chaos = chaosBola(), fundo = chaos[1], yAntes = b.y;
        b.vy += 1800 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        // paredes = laterais do rodapé (no computador ele começa depois do menu lateral; fora dele não há chão)
        if (b.x < fundo.a + R) { b.x = fundo.a + R; b.vx = Math.abs(b.vx) * 0.6; }
        if (b.x > fundo.b - R) { b.x = fundo.b - R; b.vx = -Math.abs(b.vx) * 0.6; }
        b.chao = null;
        for (const c of chaos) {
            if (b.x >= c.a && b.x <= c.b && yAntes + R <= c.y + 1 && b.y + R >= c.y) {
                b.y = c.y - R;
                if (b.vy > 90) { b.vy = -b.vy * 0.42; b.vx *= 0.85; } else { b.vy = 0; b.chao = c.nome; }
                break;
            }
        }
        // rede de segurança: se por qualquer motivo passou do rodapé (ex.: a janela mudou de tamanho com ela no ar), volta para cima dele
        if (!b.chao && b.y + R > fundo.y + 2) { b.y = fundo.y - R; b.vy = 0; b.chao = 'rodape'; }
        if (b.chao) b.vx *= Math.max(0, 1 - 2.2 * dt);         // atrito ao rolar
        b.rot += b.vx * dt / R * 57.3;                          // gira conforme rola
        desenharBola();
        if (b.chao && Math.abs(b.vx) < 6) { b.vx = 0; bolaAnim = null; return; }
        bolaAnim = requestAnimationFrame(fisica);
    }
    // arrastar e jogar (mouse ou dedo); um toque rápido dá um peteleco
    let rastro = [];
    bola.addEventListener('pointerdown', e => {
        e.preventDefault(); bola.setPointerCapture(e.pointerId);
        bVista = { x: b.x, y: b.y, chao: b.chao };      // o gato continua "vendo" a bolinha onde ela estava até soltar
        b.segura = true; if (bolaAnim) { cancelAnimationFrame(bolaAnim); bolaAnim = null; }
        rastro = [[e.pageX, e.pageY, performance.now()]];
        BOLA.forEach(n => carregar(n).catch(() => { }));
    });
    bola.addEventListener('pointermove', e => {
        if (!b.segura) return;
        b.x = e.pageX; b.y = e.pageY; b.chao = null; desenharBola();
        rastro.push([e.pageX, e.pageY, performance.now()]); if (rastro.length > 8) rastro.shift();
    });
    let bVista = null;
    const bv = () => (b.segura && bVista ? bVista : b);
    const largar = () => {
        if (!b.segura) return;
        b.segura = false; bVista = null;
        const fim = rastro[rastro.length - 1], ini = rastro.find(p => fim[2] - p[2] <= 100) || rastro[0];
        const dt = Math.max(0.016, (fim[2] - ini[2]) / 1000);
        if (Math.hypot(fim[0] - rastro[0][0], fim[1] - rastro[0][1]) < 4) { b.vx = (Math.random() < 0.5 ? -1 : 1) * 140; b.vy = -380; }
        else { b.vx = clamp((fim[0] - ini[0]) / dt, -2200, 2200); b.vy = clamp((fim[1] - ini[1]) / dt, -2200, 2200); }
        b.chao = null; soltarBola(); gatoAtento();
    };
    bola.addEventListener('pointerup', largar);
    bola.addEventListener('pointercancel', largar);

    // ---------- o gato e a bolinha ----------
    let tentativas = 0;
    const ALCANCE = MEIA * 0.95;         // a bolinha fica na frente do peito
    let atentoDepois = false;
    function gatoAtento() {
        if (g.modo === 'pulando' || g.modo === 'carinho') {   // antes ignorava a bolinha (subida/descida duram ~2,5 a 3 s)
            if (atentoDepois) return;
            atentoDepois = true;
            const ver = () => { if (g.modo === 'pulando' || g.modo === 'carinho') return setTimeout(ver, 150); atentoDepois = false; if (!b.segura) gatoAtento(); };
            return setTimeout(ver, 150);
        }
        tentativas = 2 + Math.round(Math.random()); trocasBola = 0;
        if (DEITADO.includes(g.modo)) return levantarSe(() => { parar(); g.modo = 'sentado'; cena('sentado'); desenhar(); esperarBola(); });
        esperarBola();
    }
    // olha para a bolinha enquanto ela voa; quando ela toca o chão, corre atrás
    function esperarBola() {
        parar(); const meu = ticket;
        if (g.modo !== 'sentado') { g.modo = 'parado'; cena('parado'); desenhar(); }
        const olhar = () => {
            if (meu !== ticket) return;
            if (b.segura) return setTimeout(olhar, 120);            // na mão de alguém: espera soltar, sem reagir
            if (b.chao) {
                const frente = (b.x - g.x) * g.dir;
                if (g.modo === 'sentado' && b.chao === g.chao && tem('patada') && frente > ALCANCE * 0.4 && frente < ALCANCE + 14 && Math.abs(b.vx) < 60) return patada('patada');
                return perseguir();
            }
            const dir = b.x >= g.x ? 1 : -1;
            if (dir !== g.dir && Math.abs(b.x - g.x) > 25) return virar(dir, esperarBola);
            setTimeout(olhar, 120);
        };
        olhar();
    }
    let trocasBola = 0;   // quantas vezes já subiu/desceu atrás da bolinha nesta brincadeira
    function perseguir() {
        const v = bv();                // segurando a bolinha: ele continua indo para onde ela estava (decide só ao soltar)
        if (!v.chao) return esperarBola();
        if (v.chao !== g.chao) {
            const yb = (chaosBola().find(c => c.nome === v.chao) || {}).y;
            const olhar = () => virar(v.x >= g.x ? 1 : -1, () => ficarEmPe(sorteio(1200, 2000), () => sentar()));
            if (yb === undefined || ++trocasBola > 10) return olhar();
            if (g.chao === 'cartao' && v.chao === 'rodape') {   // desce atrás dela
                const t = trecho(chao('cartao'), g.x); if (!t) return sentar();
                const borda = Math.abs(v.x - t[0]) < Math.abs(v.x - t[1]) ? t[0] : t[1];
                return andarAte(borda, () => {
                    const cr = chao('rodape'), tr = trecho(cr, clamp(v.x, cr.a, cr.b)) || [cr.a, cr.b];
                    const destino = clamp(borda, tr[0], tr[1]);   // desce reto da beirada
                    pularPara(destino, 'rodape', () => ficarEmPe(400, perseguir));
                }, true);
            }
            if (ehDegrau(g.chao) && v.chao === 'rodape') return descer(() => ficarEmPe(400, perseguir), true);
            // bolinha mais abaixo (num degrau): desce um degrau e confere de novo
            if (yb > g.y + 10) return descer(() => ficarEmPe(400, perseguir));
            // bolinha mais acima: sobe um degrau (se der) e confere de novo; não dá para subir: vira para ela e fica olhando
            if (podeSubir()) return subir(() => ficarEmPe(400, perseguir));
            return olhar();
        }
        const t = trecho(chao(g.chao), g.x); if (!t) return sentar();
        parar(); g.modo = 'brincando';
        const meu = ticket, marcha = criarMarcha(true); let antes = performance.now();
        const passo = agora => {
            if (meu !== ticket) return;
            const v = bv();
            if (!v.chao) return esperarBola();
            const dt = Math.min(0.05, (agora - antes) / 1000); antes = agora;
            const dir = v.x >= g.x ? 1 : -1;
            if (dir !== g.dir && Math.abs(v.x - g.x) > 8) return virar(dir, perseguir);
            const alvo = clamp(v.x - g.dir * ALCANCE, t[0], t[1]);
            const falta = alvo - g.x;
            if (Math.abs(falta) < 1) {
                if (b.segura) return esperarBola();                  // chegou e a bolinha está na mão: espera soltar
                if (Math.abs(v.x - g.x) <= ALCANCE + 14) return patada();   // +14: na beirada a bolinha pode estar encostada na parede   // sorteia: patada (senta e bate) ou bote
                return ficarEmPe(sorteio(900, 1600), () => sentar());   // bolinha fora do alcance (ex.: perto do título)
            }
            g.x += Math.sign(falta) * Math.min(Math.abs(falta), marcha(agora, falta) * dt);
            g.y = chao(g.chao).y; desenhar();
            animando = requestAnimationFrame(passo);
        };
        animando = requestAnimationFrame(passo);
    }
    // patada: um "bote" rápido com o corpo e a bolinha sai rolando para a frente
    function patada(qual) {
        const opcoes = ['patada', 'bote'].filter(tem);
        if (opcoes.length) {
            const nome = qual || opcoes[Math.floor(Math.random() * opcoes.length)];
            const empurrar = () => {
                if (b.segura || b.chao !== g.chao || Math.abs(b.x - g.x) > ALCANCE + 30) return;   // a bolinha saiu dali
                b.vx = g.dir * sorteio(260, 480); b.vy = -sorteio(140, 320); b.chao = null; soltarBola();
            };
            return tocar(nome, () => {
                tentativas--;
                const pose = nome === 'patada' ? 'sentado' : 'parado';
                parar(); g.modo = pose; cena(pose); desenhar();
                if (tentativas > 0) return esperar(sorteio(300, 700), esperarBola);
                return pose === 'sentado' ? sentar() : ficarEmPe(sorteio(900, 1600), () => sentar());
            }, empurrar);
        }
        parar(); g.modo = 'brincando'; cena('parado');
        animar(180, t => { g.sy = 1 - 0.09 * Math.sin(t * Math.PI); g.sx = 1 + 0.06 * Math.sin(t * Math.PI); }, () => {
            if (!b.segura && b.chao === g.chao && Math.abs(b.x - g.x) <= ALCANCE + 30) { b.vx = g.dir * sorteio(260, 480); b.vy = -sorteio(140, 320); b.chao = null; soltarBola(); }
            tentativas--;
            if (tentativas > 0) esperar(sorteio(300, 700), esperarBola);
            else ficarEmPe(sorteio(900, 1600), () => sentar());
        });
    }

    // ---------- o mouse ----------
    // Só a posição do ponteiro, na hora, para o gato reagir; nada é guardado nem enviado.
    const mouse = { x: 0, y: 0, t: 0 };
    let ultimaReacao = 0;
    addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        mouse.x = e.pageX; mouse.y = e.pageY; mouse.t = performance.now();
    }, { passive: true });
    setInterval(() => {
        if (!el.isConnected || document.hidden || b.segura || tentativas > 0) return;
        const agora = performance.now();
        if (agora - mouse.t > 1500 || agora - ultimaReacao < 3000) return;
        if (g.modo !== 'sentado' && g.modo !== 'parado') return;
        const dx = mouse.x - g.x, dy = mouse.y - (g.y - ALT * 0.6);
        if (Math.hypot(dx, dy) > 320) return;
        ultimaReacao = agora;
        const dir = dx >= 0 ? 1 : -1, emCima = mouse.y < g.y - ALT * 0.9 && Math.abs(dx) < 200 && tem('olharCima');   // cursor acima da cabeça
        const depoisDeOlhar = () => ficarEmPe(sorteio(1200, 2400), () => sentar());
        // cursor passeando pelo mesmo chão: vai atrás dele
        if (mouse.y > g.y - 170 && mouse.y < g.y + 30 && Math.abs(dx) > 130) {
            const t = trecho(chao(g.chao), g.x);
            if (t) { const alvo = clamp(mouse.x - dir * 60, t[0], t[1]); if (Math.abs(alvo - g.x) > 40) return andarAte(alvo, depoisDeOlhar); }
        }
        // senão, vira para o lado do cursor e, se ele estiver no alto, olha para cima
        if (dir !== g.dir && Math.abs(dx) > 20) return virar(dir, () => emCima ? tocar('olharCima', depoisDeOlhar) : depoisDeOlhar());
        if (emCima && Math.random() < 0.6) return tocar('olharCima', depoisDeOlhar);
    }, 350);



    // Só recomeça se a LARGURA mudar (no celular a barra de endereço muda a altura ao rolar); senão só reajusta o chão
    let espera, larguraAntes = innerWidth;
    addEventListener('resize', () => {
        clearTimeout(espera);
        espera = setTimeout(() => {
            if (innerWidth !== larguraAntes) { larguraAntes = innerWidth; return reposicionar(); }
            if (g.modo === 'sentado' || g.modo === 'parado') { g.y = chao(g.chao).y; desenhar(); }
        }, 200);
    });

    // A página ainda pode "andar" depois que o gato aparece (fontes, anúncios, imagens): quando o layout muda,
    // o gato parado acompanha o chão (andando ele já recalcula a cada quadro).
    const reajustar = () => {
        if (b.chao && !bolaAnim && !b.segura) {
            const c = chaosBola().find(c => c.nome === b.chao);
            if (c) { b.y = c.y - R; b.x = Math.min(c.b - R, Math.max(c.a + R, b.x)); desenharBola(); }
        } else if (!b.chao && !bolaAnim && !b.segura && el.isConnected) {
            soltarBola();      // ficou no ar sem física rodando (ex.: o chão sumiu de baixo dela): deixa cair
        }
        if (!el.isConnected || g.modo === 'andando' || g.modo === 'pulando' || g.modo === 'virando' || g.modo === 'brincando') return;
        const c = chao(g.chao), t = trecho(c, g.x);
        if (!t) return reposicionar();
        g.y = c.y; g.x = Math.min(t[1], Math.max(t[0], g.x)); desenhar();
    };
    if (window.ResizeObserver) { const ro = new ResizeObserver(reajustar); ro.observe(document.body); ro.observe(cartao); }
    addEventListener('load', reajustar);
    setInterval(reajustar, 1500);   // rede de segurança para mudanças que não alteram tamanho (ex.: algo acima encolheu)

    // entra quando as cenas básicas carregaram (não pisca); espreguiçar e carinho chegam depois
    Promise.all(PRIMEIRAS.map(carregar)).then(() => {
        document.body.appendChild(el);
        reposicionar();
        carregar('espreguicar').catch(() => { });           // é a primeira cena depois de levantar
        if (g.modo === 'sentado') ficarDeitado(sorteio(5000, 9000), false, true);   // chega deitado; levanta e se espreguiça
        requestAnimationFrame(aparecer);
        const cc = chao('cartao'), cb = chaosBola().find(c => c.nome === 'cartao');
        b.x = clamp(cc.a - MEIA + 6, cb.a + R, cb.b - R); b.y = cb.y - R; b.chao = 'cartao'; desenharBola();
        document.body.appendChild(bola);
        requestAnimationFrame(() => bola.classList.add('unix-p--visivel'));
        const resto = Object.keys(CENAS).filter(n => !PRIMEIRAS.includes(n) && !BOLA.includes(n));
        setTimeout(() => resto.forEach(n => carregar(n).catch(() => { })), 1500);
    }).catch(() => { });
})();
