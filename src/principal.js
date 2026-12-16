// Começo do aplicativo. Este arquivo carrega ANTES do programa (index.html).
import './comum-global.js';
import './sincronia-tela.js';
import { api, ligarTela } from './api.js';
import { adaptarTela } from './arquivos.js';
import { definirPergunta, iniciar } from './ligacao.js';
import { abrirDetalhe, montarTela, perguntar } from './tela.js';

document.documentElement.classList.add('celular');
window.api = api;

const avisar = (msg, tipo) => showToast(msg, tipo);
adaptarTela({ avisar });
definirPergunta(perguntar);
ligarTela({ perguntar, avisar, aoCadastrar: abrirDetalhe });

// Espera o programa terminar de abrir e então monta a tela de celular e começa a sincronizar
document.addEventListener('DOMContentLoaded', () => {
  const esperar = setInterval(() => {
    if (!window.SincroniaTela.pronta()) return;
    clearInterval(esperar);
    montarTela();
    iniciar();
  }, 30);
});
