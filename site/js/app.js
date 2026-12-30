const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...filhos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
};
let videos = [];

// Abas "Mídia" e "Sobre"
function mostrarTela() {
  const tela = location.hash === '#sobre' ? 'sobre' : 'midia';
  $('#midia').hidden = tela !== 'midia';
  $('#sobre').hidden = tela !== 'sobre';
  document.querySelectorAll('nav a[href^="#"]').forEach((a) =>
    a.hash === '#' + tela ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
}
addEventListener('hashchange', mostrarTela);
mostrarTela();

// Modo escuro
const rotuloTema = () => {
  const texto = document.documentElement.dataset.tema === 'escuro' ? 'Ativar modo claro' : 'Ativar modo escuro';
  $('#tema').ariaLabel = $('#tema').title = texto;
};
$('#tema').onclick = () => {
  const d = document.documentElement.dataset;
  d.tema = d.tema === 'escuro' ? 'claro' : 'escuro';
  try { localStorage.setItem('tema', d.tema) } catch {}
  rotuloTema();
};
rotuloTema();

// Card: o player só carrega quando a pessoa clica
function card(v) {
  const botao = el('button', { className: 'player', ariaLabel: 'Assistir ' + v.titulo },
    el('img', { src: v.capa, alt: '', loading: 'lazy' }));
  botao.onclick = () => botao.replaceWith(el('iframe', {
    className: 'player', src: v.player, title: v.titulo,
    allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true,
  }));
  const data = new Date(v.data).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }).replaceAll('/', '-');
  return el('figure', {}, botao,
    el('figcaption', {}, el('span', { textContent: v.titulo }), el('time', { textContent: data })));
}

const secao = (nome, lista) =>
  [el('h2', { textContent: nome }), el('div', { className: 'grade' }, ...lista.map(card))];

function desenhar() {
  const termo = $('#busca').value.trim().toLowerCase();
  const lista = videos.filter((v) => v.titulo.toLowerCase().includes(termo));
  const alvo = $('#videos');
  alvo.replaceChildren();
  if (!lista.length) return alvo.append(el('p', { textContent: termo ? 'Nenhum vídeo com esse nome.' : 'Nenhum vídeo publicado ainda.' }));
  if (termo) return alvo.append(...secao('Resultados', lista));

  // NEWS = 2 mais recentes; o resto é agrupado por mês
  alvo.append(...secao('NEWS', lista.slice(0, 2)));
  const meses = {};
  for (const v of lista.slice(2)) {
    const mes = new Date(v.data).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
    (meses[mes[0].toUpperCase() + mes.slice(1)] ||= []).push(v);
  }
  for (const [mes, doMes] of Object.entries(meses)) alvo.append(...secao(mes, doMes));
}
$('#busca').oninput = desenhar;

fetch('data/videos.json')
  .then((r) => { if (!r.ok) throw new Error(r.status); return r.json() })
  .then((dados) => { videos = dados; desenhar() })
  .catch(() => $('#videos').textContent = 'Não foi possível carregar os vídeos. Recarregue a página.');

// Lupa: abre e fecha a busca
$('#lupa').onclick = () => {
  const busca = $('#busca');
  const abrir = busca.hidden || location.hash === '#sobre';
  if (location.hash === '#sobre') location.hash = 'midia';
  busca.hidden = !abrir;
  if (abrir) busca.focus();
  else { busca.value = ''; desenhar(); }
};
