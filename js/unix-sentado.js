// Unix sentado: gato animado (WebP animado com transparência, laço de 7,5 s) em cima do rodapé.
// Decorativo: não lê nada do que o usuário faz e fica escondido para leitores de tela.
(function () {
    'use strict';
    const rodape = document.querySelector('footer');
    if (!rodape || window.innerWidth < 360) return;

    const LARG = 110, ALT = 80;   // arquivo de 178x130 (1,6x nesse tamanho)
    const estilo = document.createElement('style');
    estilo.textContent =
        'footer{position:relative;margin-top:96px!important}' +
        // as patas ficam ~6px acima da base da imagem (a ponta do rabo desce mais): a base passa um pouco da borda
        '.unix-sentado{position:absolute;bottom:100%;right:12%;width:' + LARG + 'px;height:' + ALT + 'px;' +
        'margin-bottom:-6px;pointer-events:none;z-index:5}' +
        // espelhado: o gato olha para a esquerda (no vídeo original ele olha para a direita)
        '.unix-sentado img{display:block;width:100%;height:100%;transform:scaleX(-1)}';
    document.head.appendChild(estilo);

    const gato = document.createElement('div');
    gato.className = 'unix-sentado';
    gato.setAttribute('aria-hidden', 'true');
    const img = new Image(LARG, ALT);
    img.alt = '';
    img.decoding = 'async';
    img.onload = () => rodape.appendChild(gato);   // só aparece depois de carregar (não pisca)
    img.src = 'unix/sentado.webp';
    gato.appendChild(img);
})();
