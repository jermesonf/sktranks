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
    className: 'player', src: v.player.replace('www.youtube.com/', 'www.youtube-nocookie.com/'), title: v.titulo,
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

  // NEWS = tudo dos 7 dias até o vídeo mais novo; o resto é agrupado por mês
  const limite = new Date(lista[0].data) - 7 * 864e5;
  const novo = (v) => new Date(v.data) > limite;
  alvo.append(...secao('NEWS', lista.filter(novo)));
  const meses = {};
  for (const v of lista.filter((v) => !novo(v))) {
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

// Ano do rodapé e botão de voltar ao topo
$('#ano').textContent = new Date().getFullYear();
addEventListener('scroll', () => $('#topo').classList.toggle('visivel', scrollY > 250), { passive: true });
$('#topo').onclick = () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

// Clicar na logo volta para Mídia e recarrega a página
$('header a').onclick = (e) => {
  e.preventDefault();
  history.replaceState(null, '', location.pathname);
  scrollTo(0, 0);
  location.reload();
};
