// Skate Run: ollie, kickflip e grind
(() => {
  const tela = document.querySelector('#jogo');
  const c = tela.getContext('2d');
  const CHAO = 180, X = 70;
  let estado = 'inicio', y, vy, giro, itens, pontos, vel, espera, aviso, avisoT, antes, fim = 0, recorde = 0, mola = 0, t = 0, po = [];
  const dpr = window.devicePixelRatio || 1; // desenho nítido em qualquer tela
  tela.width = 600 * dpr; tela.height = 220 * dpr; c.scale(dpr, dpr);
  try { recorde = +localStorage.getItem('recorde') || 0 } catch {}

  function reiniciar() {
    y = CHAO; vy = 0; giro = 0; itens = []; pontos = 0; vel = 4; espera = 60; aviso = ''; avisoT = 0; mola = 0; po = [];
  }
  const falar = (texto, valor) => { pontos += valor; aviso = `${texto} +${valor}`; avisoT = 60 };

  function acao() {
    if (estado !== 'jogando') {
      if (performance.now() - fim < 500) return;
      reiniciar(); estado = 'jogando'; antes = performance.now();
      return requestAnimationFrame(quadro);
    }
    if (vy === 0) { vy = -11; mola = -0.2; poeira(6) } // ollie
    else if (!giro) giro = 0.01;      // kickflip no ar
  }

  const poeira = (n, cor) => { for (let i = 0; i < n; i++) po.push({ x: X - 14, y: y + 6, dx: -1 - Math.random() * 3, dy: -Math.random() * 2, vida: 20, cor }) };

  function cair() {
    estado = 'fim'; fim = performance.now();
    recorde = Math.max(recorde, Math.floor(pontos));
    try { localStorage.setItem('recorde', recorde) } catch {}
  }

  function atualizar(dt) {
    vel += 0.002 * dt; pontos += 0.1 * dt; avisoT -= dt; espera -= dt;
    if (espera <= 0) {
      const tipo = ['cone', 'banco', 'corrimao'][Math.floor(Math.random() * 3)];
      const [w, h] = { cone: [18, 28], banco: [44, 24], corrimao: [130, 30] }[tipo];
      itens.push({ tipo, x: 600, w, h });
      espera = (w + 200 + Math.random() * 180) / vel;
    }
    const anterior = y;
    vy += 0.6 * dt; y += vy * dt;
    let apoio = CHAO;
    for (const o of itens) {
      o.x -= vel * dt;
      const embaixo = o.x < X + 16 && o.x + o.w > X - 16;
      if (!embaixo) continue;
      const topo = CHAO - o.h;
      if (o.tipo === 'corrimao' && vy >= 0 && anterior <= topo + 2) {
        apoio = topo;
        if (y >= topo && !o.grind) { o.grind = true; falar('GRIND', 50) }
      } else if (y > topo + 2) return cair();
    }
    if (y >= apoio) {
      if (vy > 3) { mola = 0.3; poeira(8) } // amortece o pouso
      if (apoio < CHAO && Math.random() < 0.5) poeira(1, '#f2b705'); // faíscas do grind
      y = apoio; vy = 0;
    }
    if (giro) {
      giro += 0.35 * dt;
      if (giro >= Math.PI * 2) { giro = 0; falar('KICKFLIP', 30) }
      else if (vy === 0) return cair(); // pousou antes de completar
    }
    itens = itens.filter((o) => o.x + o.w > 0);
  }

  const linha = (...p) => { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke() };

  const bola = (x, y, rx, ry, cor) => { c.fillStyle = cor; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill() };

  function alien(cor) {
    const queda = estado === 'fim' ? Math.min((performance.now() - fim) / 350, 1) : 0;
    // shape e rodas girando
    c.save(); c.translate(X - queda * 24, y); c.rotate(vy * 0.018); c.scale(1, Math.cos(giro));
    c.strokeStyle = cor; c.lineWidth = 4; linha([-24, -4], [-17, 1], [17, 1], [24, -4]);
    for (const r of [-13, 13]) {
      bola(r, 5, 4, 4, cor);
      c.strokeStyle = '#999'; c.lineWidth = 1; linha([r, 5], [r + Math.cos(t / 3) * 3, 5 + Math.sin(t / 3) * 3]);
    }
    c.restore();

    // corpo: estica no pulo, encolhe no pouso e balança no rolê
    const balanco = vy === 0 ? Math.sin(t / 8) * 1.5 : 0;
    const braco = Math.max(-14, Math.min(14, vy * 1.4)) + balanco * 2;
    c.save(); c.translate(X, y - (giro ? 12 : 0)); c.rotate(-queda * 1.5 + vy * 0.012);
    c.scale(1 + mola * 0.5, 1 - mola);
    c.strokeStyle = '#3d7a00'; c.lineWidth = 5;
    linha([-11, -3], [-9 - mola * 12, -13], [-3, -22]);
    linha([11, -3], [9 + mola * 12, -13], [3, -22]);
    linha([-6, -31], [-16, -29], [-21, -30 + braco]);
    linha([6, -31], [16, -29], [21, -30 - braco]);
    bola(0, -29 + balanco, 10, 12, '#222');
    const h = -49 + balanco;
    bola(-14, h + 1, 5, 3, '#53a100'); bola(14, h + 1, 5, 3, '#53a100');
    bola(0, h, 13, 14, '#53a100');
    const piscando = t % 150 < 7;
    bola(4, h - 1, 6, piscando ? 1 : 6, '#fff');
    if (!piscando) bola(6, h - 1, 2.5, 2.5, '#111');
    c.strokeStyle = '#1d3b00'; c.lineWidth = 2; linha([-1, h + 8], [4, h + 9], [9, h + 7]);
    bola(-1, h - 11, 13, 6, '#888'); bola(-13, h - 10, 8, 3, '#0b4ea2');
    c.restore();
    c.lineWidth = 3; c.strokeStyle = cor;
  }

  function desenhar() {
    const cor = getComputedStyle(tela).color;
    c.clearRect(0, 0, 600, 220);
    c.strokeStyle = c.fillStyle = cor; c.lineWidth = 3; c.lineCap = 'round';
    linha([0, CHAO + 8], [600, CHAO + 8]);
    for (const o of itens) {
      const t = CHAO + 6 - o.h;
      if (o.tipo === 'cone') { c.fillStyle = '#e8590c'; c.beginPath(); c.moveTo(o.x, CHAO + 7); c.lineTo(o.x + 9, t); c.lineTo(o.x + 18, CHAO + 7); c.fill() }
      else if (o.tipo === 'banco') { c.fillStyle = '#0b4ea2'; c.fillRect(o.x, t, o.w, 8); c.fillRect(o.x + 4, t, 6, o.h); c.fillRect(o.x + 34, t, 6, o.h) }
      else linha([o.x + 8, CHAO + 7], [o.x + 8, t], [o.x, t], [o.x + o.w, t], [o.x + o.w - 8, t], [o.x + o.w - 8, CHAO + 7]);
    }
    for (const p of po) { c.globalAlpha = p.vida / 20; c.fillStyle = p.cor || cor; c.fillRect(p.x, p.y, 3, 3) }
    c.globalAlpha = 1;
    alien(cor);
    c.fillStyle = cor; c.font = '700 16px system-ui';
    c.textAlign = 'right'; c.fillText(`${Math.floor(pontos || 0)}  ·  recorde ${recorde}`, 588, 24);
    c.textAlign = 'center';
    if (avisoT > 0 && estado === 'jogando') c.fillText(aviso, 300, 55);
    if (estado === 'inicio') c.fillText('Toque para começar', 300, 100);
    if (estado === 'fim') c.fillText('Vaca! Toque para tentar de novo', 300, 100);
  }

  function quadro(agora) {
    if (document.querySelector('#sobre').hidden) { estado = 'inicio'; reiniciar(); return desenhar() }
    const dt = Math.min((agora - antes) / 16.7, 2); antes = agora;
    const passo = Math.max(dt, 0);
    if (estado === 'jogando') atualizar(passo);
    t += passo; mola *= Math.pow(0.85, passo);
    for (const p of po) { p.x += p.dx * passo; p.y += p.dy * passo; p.vida -= passo }
    po = po.filter((p) => p.vida > 0);
    desenhar();
    // continua um instante depois da queda para animar o tombo
    if (estado === 'jogando' || (estado === 'fim' && agora - fim < 400)) requestAnimationFrame(quadro);
  }

  tela.addEventListener('pointerdown', (e) => { e.preventDefault(); tela.focus({ preventScroll: true }); acao() });
  tela.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
    e.preventDefault();
    if (!e.repeat) acao();
  });
  reiniciar(); desenhar();
  addEventListener('hashchange', () => requestAnimationFrame(desenhar));
  document.querySelector('#tema').addEventListener('click', desenhar);
})();
