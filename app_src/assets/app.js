
    // --- SERVICE WORKER (PWA DESKTOP) ---
    if ('serviceWorker' in navigator && (window.location.protocol.startsWith('http') || window.location.protocol.startsWith('https'))) {
      navigator.serviceWorker.register('./sw.js').catch(function(){});
    }

    // --- ICONES & MARCA ---
    var LOGO_SVG = '<svg width="26" height="26" viewBox="0 0 100 100"><polygon points="50,8 88,29 50,50 12,29" fill="#E0732B"/><polygon points="12,29 50,50 50,92 12,71" fill="#0B2D39" stroke="#3B6877" stroke-width="2"/><polygon points="88,29 50,50 50,92 88,71" fill="#1B6A82"/></svg>';
    var PERFIS = {
      admin: { n: 'Administrador', sub: 'Empresa · Cadastros, Usuários e Auditoria', abas: ['inicio', 'produtos', 'armazens', 'usuarios', 'auditoria'] },
      sup:   { n: 'Supervisor', sub: 'Aprovações, Tarefas e Governança WMS', abas: ['inicio', 'aprovacoes', 'tarefas', 'inventario', 'devolucoes', 'auditoria'] },
      op:    { n: 'Operador', sub: 'Recebimento, Picking, Movimentação e Chão de Fábrica', abas: ['inicio', 'tarefas', 'movimentar', 'produtos'] },
      conf:  { n: 'Conferente', sub: 'Conferência de Carga, Divergências e Aval do Cliente', abas: ['inicio', 'conferencia', 'avais', 'auditoria'] },
      aud:   { n: 'Auditor', sub: 'Somente Leitura · Análise de Estoque e Trilha Completa', abas: ['inicio', 'estoque', 'auditoria'] }
    };
    var DEPS = ['DEMO - Depositante Alfa (FICTÍCIO)', 'DEMO - Depositante Beta (FICTÍCIO)'];

    // --- ESTADO INICIAL (COMBINADO DA V0.1 A V0.4 + BANCO BD_01.SQL) ---
    var DEFAULT_STATE = {
      perfil: null,
      tab: 'inicio',
      dep: 0,
      depositantes: ['DEMO - Depositante Alfa (FICTÍCIO)', 'DEMO - Depositante Beta (FICTÍCIO)'],
      soAbaixoMin: false,
      searchQuery: '',

      // Catálogo de Produtos (Baseado no schema de bd_01.sql)
      produtos: [
        { id: 1, nome: 'Parafuso sextavado M8', marca: 'Fixa+', preco_custo: 0.15, preco_venda: 0.35, q: 420, min: 100, u: 'UN', peso_kg: 0.025, ativo: true, loc: 'A-01-01' },
        { id: 2, nome: 'Fita adesiva 48mm', marca: 'Adelbras', preco_custo: 4.50, preco_venda: 8.90, q: 36, min: 50, u: 'UN', peso_kg: 0.180, ativo: true, loc: 'A-01-02' },
        { id: 3, nome: 'Luva de proteção M', marca: 'Volk', preco_custo: 12.00, preco_venda: 22.50, q: 12, min: 20, u: 'CX', peso_kg: 0.450, ativo: true, loc: 'B-02-01' },
        { id: 4, nome: 'Caixa de papelão 40x30', marca: 'Klabin', preco_custo: 2.10, preco_venda: 4.80, q: 260, min: 80, u: 'UN', peso_kg: 0.320, ativo: true, loc: 'A-02-03' },
        { id: 5, nome: 'Etiqueta térmica 100x50', marca: 'Zebra', preco_custo: 18.00, preco_venda: 32.00, q: 8, min: 10, u: 'RL', peso_kg: 0.250, ativo: true, loc: 'C-01-04' },
        { id: 6, nome: 'Filme Stretch 500mm', marca: 'PlastFlex', preco_custo: 28.00, preco_venda: 45.00, q: 95, min: 30, u: 'RL', peso_kg: 3.200, ativo: true, loc: 'C-02-01' },
        { id: 7, nome: 'Palete PBR Madeira', marca: 'PalletSul', preco_custo: 48.00, preco_venda: 75.00, q: 140, min: 50, u: 'UN', peso_kg: 22.000, ativo: true, loc: 'DOCA-01' }
      ],

      // Estrutura demonstrativa de armazéns e endereços; não representa saldo operacional.
      armazens: [
        { id: 1, nome: 'Armazém Betim', enderecos: ['A-01-01', 'A-01-02', 'B-02-01', 'DOCA-01'] },
        { id: 2, nome: 'Armazém Contagem', enderecos: ['A-02-03', 'C-01-04'] }
      ],

      // Usuários do Sistema
      users: [
        { id: 1, n: 'Ana (Supervisora)', p: 'Supervisor', a: true },
        { id: 2, n: 'Bruno (Operador)', p: 'Operador', a: true },
        { id: 3, n: 'Carla (Conferente)', p: 'Conferente', a: true },
        { id: 4, n: 'Diego (Auditor)', p: 'Auditor', a: true },
        { id: 5, n: 'Roberto (Operador Turno B)', p: 'Operador', a: true },
        { id: 6, n: 'Ex-operador', p: 'Operador', a: false }
      ],

      // Fila de Aprovações (Supervisor - com regra de dois olhares)
      aprov: [
        { id: 1, t: 'Bloqueio do lote L-2231 · avaria física', q: 'Solicitado por Bruno (Operador)', proprio: false, ref: 'L-2231' },
        { id: 2, t: 'Ajuste de inventário · SKU Fita 48mm · −2 un', q: 'Solicitado por Carla (Conferente)', proprio: false, ref: 'SKU-002' },
        { id: 3, t: 'Desativar vínculo Cliente X ↔ Depositante A', q: 'Solicitado por Ana (Supervisora)', proprio: true, ref: 'VINC-X' }
      ],

      // Fila de Tarefas Operacionais
      tarefas: [
        { id: 1, t: 'Receber RC-103 · 6 paletes', o: null, tipo: 'Recebimento', status: 'Aberto' },
        { id: 2, t: 'Separar pedido PD-311 · 14 itens', o: null, tipo: 'Picking', status: 'Aberto' },
        { id: 3, t: 'Armazenar RC-102 · endereço A-02-03', o: 'Bruno', tipo: 'Armazenagem', status: 'Em andamento' },
        { id: 4, t: 'Expedição Pedido PD-310 · 8 caixas', o: 'Bruno', tipo: 'Expedição', status: 'Aberto' },
        { id: 5, t: 'Separar pedido PD-310 · 8 caixas', o: null, tipo: 'Picking', status: 'Aberto' }
      ],

      inventarios: [],
      devolucoes: [],

      // Avais de Clientes Registrados
      avais: [
        { ped: 'PD-310', rep: 'Marcos (Cliente X)', dec: 'Aprovado', evi: 'E-mail comprobatório', data: 'Hoje 09:30' }
      ],

      // Trilha de Auditoria Geral
      audit: [
        { t: 'Operador Bruno concluiu armazenagem parcial RC-102', h: 'Hoje 10:15' },
        { t: 'Supervisor aprovou bloqueio do lote L-2230', h: 'Hoje 08:30' },
        { t: 'Conferente Carla registrou aval do pedido PD-310', h: 'Ontem 16:10' },
        { t: 'Administrador cadastrou o produto Filme Stretch 500mm', h: 'Ontem 14:00' }
      ],

      // Conferência Ativa
      conf: {
        ped: 'PD-311',
        rep: 'Marcos (Cliente X)',
        dec: 'Aprovado',
        evi: 'E-mail'
      }
    };

    // --- LOCALSTORAGE & PERSISTÊNCIA ---
    var S;
    try {
      var saved = localStorage.getItem('ESTOQUE_MAIS_STATE_V5');
      var parsed = saved ? JSON.parse(saved) : null;
      S = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed : JSON.parse(JSON.stringify(DEFAULT_STATE));
    } catch(e) {
      S = JSON.parse(JSON.stringify(DEFAULT_STATE));
    }
    Object.keys(DEFAULT_STATE).forEach(function(key) {
      if (!Object.prototype.hasOwnProperty.call(S, key)) {
        S[key] = JSON.parse(JSON.stringify(DEFAULT_STATE[key]));
      } else if (Array.isArray(DEFAULT_STATE[key]) && !Array.isArray(S[key])) {
        S[key] = JSON.parse(JSON.stringify(DEFAULT_STATE[key]));
      }
    });
    ['armazens', 'produtos', 'users', 'audit', 'aprov', 'tarefas', 'avais', 'inventarios', 'devolucoes'].forEach(function(key) {
      S[key] = S[key].filter(function(item) { return item && typeof item === 'object' && !Array.isArray(item); });
    });
    S.depositantes = Array.isArray(S.depositantes)
      ? S.depositantes.filter(function(item) { return typeof item === 'string' && item.trim(); })
      : [];
    if (!S.depositantes.length) S.depositantes = DEFAULT_STATE.depositantes.slice();
    DEPS = S.depositantes;
    S.armazens.forEach(function(a) {
      a.id = safeNumber(a.id, 0);
      a.nome = typeof a.nome === 'string' ? a.nome : '';
      if (!Array.isArray(a.enderecos)) a.enderecos = [];
      a.enderecos = a.enderecos.filter(function(e) { return typeof e === 'string'; });
    });
    S.produtos.forEach(function(p) {
      p.sku = typeof p.sku === 'string' ? p.sku : '';
      p.controla_lote = typeof p.controla_lote === 'boolean' ? p.controla_lote : true;
      p.controla_validade = !!p.controla_validade;
      p.controla_serie = !!p.controla_serie;
      p.nome = typeof p.nome === 'string' ? p.nome : '';
      p.marca = typeof p.marca === 'string' ? p.marca : '';
      p.loc = typeof p.loc === 'string' ? p.loc : '';
      p.u = typeof p.u === 'string' ? p.u : 'UN';
      p.q = safeNumber(p.q, 0);
      p.min = safeNumber(p.min, 0);
      p.preco_custo = safeNumber(p.preco_custo, 0);
      p.preco_venda = safeNumber(p.preco_venda, 0);
      p.peso_kg = safeNumber(p.peso_kg, 0);
      p.id = safeNumber(p.id, 0);
    });
    S.users.forEach(function(u) {
      u.id = safeNumber(u.id, 0);
      u.n = typeof u.n === 'string' ? u.n : '';
      u.p = typeof u.p === 'string' ? u.p : '';
      u.a = !!u.a;
    });
    S.audit.forEach(function(a) {
      a.id = safeNumber(a.id, 0);
      a.t = typeof a.t === 'string' ? a.t : '';
      a.h = typeof a.h === 'string' ? a.h : '';
    });
    S.tarefas.forEach(function(t) {
      t.id = safeNumber(t.id, 0);
      t.t = typeof t.t === 'string' ? t.t : '';
      t.status = typeof t.status === 'string' ? t.status : 'Aberto';
      t.tipo = typeof t.tipo === 'string' ? t.tipo : '';
      t.o = typeof t.o === 'string' ? t.o : null;
      if (t.recebimento && typeof t.recebimento === 'object' && !Array.isArray(t.recebimento)) {
        t.recebimento.esperado = safeNumber(t.recebimento.esperado, 0);
        t.recebimento.recebido = safeNumber(t.recebimento.recebido, 0);
        t.recebimento.unidade = typeof t.recebimento.unidade === 'string' ? t.recebimento.unidade : 'un';
        t.recebimento.motivo = typeof t.recebimento.motivo === 'string' ? t.recebimento.motivo : '';
        t.recebimento.contagens = Array.isArray(t.recebimento.contagens) ? t.recebimento.contagens.map(function(q) { return safeNumber(q, 0); }) : [];
      } else {
        delete t.recebimento;
      }
    });
    S.aprov.forEach(function(a) {
      a.id = safeNumber(a.id, 0);
      a.t = typeof a.t === 'string' ? a.t : '';
      a.q = typeof a.q === 'string' ? a.q : '';
    });
    S.avais.forEach(function(a) {
      a.id = safeNumber(a.id, 0);
      ['ped', 'rep', 'dec', 'evi', 'data'].forEach(function(key) {
        a[key] = typeof a[key] === 'string' ? a[key] : '';
      });
    });
    S.inventarios.forEach(function(item) {
      item.id = safeNumber(item.id, 0);
      item.produto = typeof item.produto === 'string' ? item.produto : '';
      item.unidade = typeof item.unidade === 'string' ? item.unidade : 'UN';
      item.status = typeof item.status === 'string' ? item.status : '';
      item.sistema = safeNumber(item.sistema, 0);
      item.contagens = Array.isArray(item.contagens) ? item.contagens.map(function(q) { return safeNumber(q, 0); }) : [];
    });
    S.devolucoes.forEach(function(item) {
      item.id = safeNumber(item.id, 0);
      ['referencia', 'produto', 'unidade', 'motivo', 'status'].forEach(function(key) {
        item[key] = typeof item[key] === 'string' ? item[key] : '';
      });
      item.quantidade = safeNumber(item.quantidade, 0);
    });
    if (!S.conf || typeof S.conf !== 'object' || Array.isArray(S.conf)) {
      S.conf = JSON.parse(JSON.stringify(DEFAULT_STATE.conf));
    }
    ['ped', 'rep', 'dec', 'evi'].forEach(function(key) {
      S.conf[key] = typeof S.conf[key] === 'string' ? S.conf[key] : DEFAULT_STATE.conf[key];
    });
    if (['admin', 'sup', 'op', 'conf', 'aud'].indexOf(S.perfil) < 0) S.perfil = null;
    if (!Number.isInteger(S.dep) || S.dep < 0 || S.dep >= DEPS.length) S.dep = 0;
    if (typeof S.searchQuery !== 'string') S.searchQuery = '';
    if (typeof S.soAbaixoMin !== 'boolean') S.soAbaixoMin = !!DEFAULT_STATE.soAbaixoMin;
    function saveState() {
      try {
        localStorage.setItem('ESTOQUE_MAIS_STATE_V5', JSON.stringify(S));
        return true;
      } catch(e) {
        console.warn('Falha ao salvar estado local:', e);
        toast('Sem espaço para salvar. Exporte ou reduza os dados locais.');
        return false;
      }
    }

    // --- ATALHOS DE TECLADO DESKTOP ---
    window.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') fecharModal();
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        var search = document.querySelector('input[placeholder*="Buscar"]');
        if (search) search.focus();
      }
    });

    // --- UTILITÁRIOS ---
    function $(html) { document.getElementById('app').innerHTML = html; }
    function escapeHtml(value) {
      return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
      });
    }
    function safeNumber(value, fallback) {
      var number = Number(value);
      return Number.isFinite(number) ? number : fallback;
    }
    function toast(txt) {
      var t = document.getElementById('t');
      t.textContent = txt;
      t.style.display = 'block';
      clearTimeout(window.k);
      window.k = setTimeout(function(){ t.style.display = 'none'; }, 2400);
    }
    function auditLog(msg) {
      S.audit.unshift({ t: msg, h: 'Agora' });
      if (S.audit.length > 500) S.audit.length = 500;
      saveState();
    }
    function resetDemoData() {
      if(confirm('Deseja restaurar todos os dados originais do protótipo?')) {
        S = JSON.parse(JSON.stringify(DEFAULT_STATE));
        saveState();
        draw();
        toast('Dados restaurados com sucesso.');
      }
    }

    // --- NAVEGAÇÃO & LOGIN ---
    function login() {
      S.perfil = null;
      saveState();
      var h = '<div class="top" style="padding-bottom:28px">'
        + '<div class="top-inner">'
        + '<div class="logo">' + LOGO_SVG + 'Estoque Mais</div>'
        + '<div class="tag">Protótipo demonstrativo</div>'
        + '<div role="status" style="margin-top:12px;padding:10px 12px;border:1px solid rgba(255,255,255,.35);border-radius:10px;background:rgba(255,255,255,.12);font-size:13px">Dados locais de demonstração. Não usar para operar estoque real.</div>'
        + '<h1>Selecione seu Perfil</h1>'
        + '<div class="ctx">Acesse com qualquer um dos 5 perfis previstos no modelo WMS.</div>'
        + '</div></div>'
        + '<div class="pf-list">'
        + '<div class="pf-btn" onclick="selectProfile(\'admin\')"><div class="pf-icon">ADM</div><div class="pf-info"><b>Administrador</b><small>Empresa · Cadastros de produtos, usuários, depositantes e auditoria geral</small></div></div>'
        + '<div class="pf-btn" onclick="selectProfile(\'sup\')"><div class="pf-icon" style="color:#E0732B;background:#FFF1DC">SUP</div><div class="pf-info"><b>Supervisor</b><small>Aprovações de bloqueios/ajustes (trava 2 olhares) e distribuição de tarefas</small></div></div>'
        + '<div class="pf-btn" onclick="selectProfile(\'op\')"><div class="pf-icon" style="color:#0F3D4C;background:#E8F3F0">OP</div><div class="pf-info"><b>Operador</b><small>Execução de recebimento, armazenagem, picking, leitura e movimentação</small></div></div>'
        + '<div class="pf-btn" onclick="selectProfile(\'conf\')"><div class="pf-icon" style="color:#1B6A82;background:#E1F0F5">CONF</div><div class="pf-info"><b>Conferente</b><small>Conferência de carga, divergências e registro formal do aval do cliente</small></div></div>'
        + '<div class="pf-btn" onclick="selectProfile(\'aud\')"><div class="pf-icon" style="color:#5E3A00;background:#FFF1DC">AUD</div><div class="pf-info"><b>Auditor</b><small>Somente leitura · Posição física vs disponível e trilha de conformidade</small></div></div>'
        + '</div>'
        + '<div style="padding:0 20px 24px;text-align:center" class="note">Compatível com Android (APK) e Computador (Web / PWA) · Repositório: Estoque-Mais</div>';
      document.getElementById('app').className = 'app no-nav';
      $(h);
    }

    function selectProfile(p) {
      S.perfil = p;
      S.tab = 'inicio';
      saveState();
      draw();
    }

    function setTab(tab) {
      S.tab = tab;
      saveState();
      draw();
    }

    // --- COMPONENTES DE UI ---
    function renderHeader(titulo) {
      var ctx;
      if (S.perfil === 'admin') {
        ctx = '<div class="ctx"><span>Escopo:</span> <b style="color:#fff">Empresa Matriz</b> <span style="font-size:11px;opacity:0.8">(Concessão global e governança)</span></div>';
      } else {
        ctx = '<div class="ctx"><span>Depositante:</span>'
          + '<select aria-label="Depositante ativo" onchange="S.dep=parseInt(this.value);saveState();draw()">'
          + DEPS.map(function(d,i){ return '<option value="'+i+'"'+(i===S.dep?' selected':'')+'>'+escapeHtml(d)+'</option>'; }).join('')
          + '</select></div>';
      }

      // Desktop Tab Buttons
      var p = S.perfil;
      var abas = PERFIS[p].abas;
      var labels = {
        inicio: 'Início / Painel',
        produtos: 'Produtos & Estoque',
        armazens: 'Armazéns & Endereços',
        usuarios: 'Usuários & Perfis',
        auditoria: 'Trilha de Auditoria',
        aprovacoes: 'Aprovações Pendentes',
        tarefas: 'Fila de Tarefas',
        inventario: 'Inventário & Ajustes',
        devolucoes: 'Devoluções',
        movimentar: 'Mover / Leitor Ótico',
        conferencia: 'Conferência & Divergências',
        avais: 'Avais de Clientes',
        estoque: 'Posição de Estoque'
      };

      var desktopNavHtml = '<div class="desktop-nav">';
      abas.forEach(function(a) {
        desktopNavHtml += '<button class="' + (S.tab === a ? 'on' : '') + '" onclick="setTab(\'' + a + '\')">' + labels[a] + '</button>';
      });
      desktopNavHtml += '</div>';

      return '<div class="top">'
        + '<div class="top-inner">'
        + '<div class="row">'
        + '  <div class="logo">' + LOGO_SVG + 'Estoque Mais</div>'
        + '  <div style="display:flex;gap:10px;align-items:center">'
        + '    <span class="bd info" style="display:none;background:rgba(255,255,255,0.15);color:#fff" id="desktop-indicator">Desktop Ativo</span>'
        + '    <button class="lk" onclick="login()">Trocar perfil</button>'
        + '  </div>'
        + '</div>'
        + '<div class="tag">Protótipo demonstrativo · ' + PERFIS[S.perfil].n + '</div>'
        + '<div role="status" style="margin-top:12px;padding:10px 12px;border:1px solid rgba(255,255,255,.35);border-radius:10px;background:rgba(255,255,255,.12);font-size:13px">Dados locais de demonstração. Não usar para operar estoque real.</div>'
        + '<h1>' + titulo + '</h1>'
        + ctx
        + desktopNavHtml
        + '</div></div>';
    }

    function renderNav() {
      var p = S.perfil;
      var abas = PERFIS[p].abas;
      var labels = {
        inicio: 'Início',
        produtos: 'Produtos',
        armazens: 'Armazéns',
        usuarios: 'Usuários',
        auditoria: 'Auditoria',
        aprovacoes: 'Aprovações',
        tarefas: 'Tarefas',
        inventario: 'Inventário',
        devolucoes: 'Devoluções',
        movimentar: 'Mover/Ler',
        conferencia: 'Conferir',
        avais: 'Avais',
        estoque: 'Estoque'
      };
      var h = '<nav class="bottom-bar">';
      abas.forEach(function(a) {
        var active = (S.tab === a) ? ' class="on"' : '';
        h += '<button' + active + ' onclick="setTab(\'' + a + '\')">'
          + '<span>' + labels[a] + '</span>'
          + '</button>';
      });
      h += '</nav>';
      return h;
    }

    function cardLista(itens, renderFn, msgVazia) {
      if (!itens || itens.length === 0) {
        return '<div class="card"><div class="empty-msg">' + (msgVazia || 'Nenhum registro encontrado.') + '</div></div>';
      }
      return '<div class="card">' + itens.map(renderFn).join('') + '</div>';
    }

    // --- TELAS POR PERFIL & ABAS ---

    function renderArmazens() {
      var options = S.armazens.map(function(a) {
        return '<option value="' + escapeHtml(a.id) + '">' + escapeHtml(a.nome) + '</option>';
      }).join('');
      return '<div class="body">'
        + '<div class="note" role="status">Cadastro demonstrativo salvo apenas neste navegador. Não altera estoque nem configura acesso operacional.</div>'
        + '<form class="card frm" onsubmit="adicionarDepositante(event)" style="padding:14px;margin-bottom:12px">'
        + '  <h2>Novo depositante</h2>'
        + '  <label>Nome fictício do depositante<input id="depositante_nome" maxlength="120" required placeholder="Ex.: DEMO - Depositante Gama"></label>'
        + '  <button class="btn o" type="submit">Cadastrar depositante</button>'
        + '  <div style="margin-top:10px">' + DEPS.map(function(d) { return '<span class="bd info" style="margin:2px">' + escapeHtml(d) + '</span>'; }).join(' ') + '</div>'
        + '</form>'
        + '<div class="grid">'
        + '  <form class="card frm" onsubmit="adicionarArmazem(event)" style="padding:14px">'
        + '    <h2>Novo armazém</h2>'
        + '    <label>Nome do armazém<input id="armazem_nome" maxlength="80" required placeholder="Ex.: Armazém Betim"></label>'
        + '    <button class="btn o w" type="submit">Cadastrar armazém</button>'
        + '  </form>'
        + '  <form class="card frm" onsubmit="adicionarEndereco(event)" style="padding:14px">'
        + '    <h2>Novo endereço</h2>'
        + '    <label>Armazém<select id="endereco_armazem" required>' + options + '</select></label>'
        + '    <label>Código do endereço<input id="endereco_codigo" maxlength="40" required placeholder="Ex.: A-03-01"></label>'
        + '    <button class="btn w" type="submit"' + (S.armazens.length ? '' : ' disabled') + '>Cadastrar endereço</button>'
        + '  </form>'
        + '</div>'
        + '<section aria-label="Armazéns cadastrados">'
        + '<h2>Estrutura cadastrada <span>' + S.armazens.length + ' armazéns</span></h2>'
        + cardLista(S.armazens, function(a) {
            var enderecos = a.enderecos.length
              ? a.enderecos.map(function(e) { return '<span class="bd info">' + escapeHtml(e) + '</span>'; }).join(' ')
              : '<span class="empty-msg">Nenhum endereço cadastrado.</span>';
            return '<div class="it" style="align-items:flex-start"><div class="d"><b>' + escapeHtml(a.nome) + '</b><span>' + a.enderecos.length + ' endereços</span><div style="margin-top:8px;line-height:2">' + enderecos + '</div></div></div>';
          }, 'Nenhum armazém cadastrado.')
        + '</section></div>';
    }

    function adicionarDepositante(event) {
      event.preventDefault();
      var campo = document.getElementById('depositante_nome');
      var nome = campo.value.trim();
      if (!nome) return toast('Informe o nome do depositante.');
      if (DEPS.some(function(d) { return d.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'); })) {
        campo.focus();
        return toast('Esse depositante já está cadastrado nesta demonstração.');
      }
      S.depositantes.push(nome);
      DEPS = S.depositantes;
      saveState();
      auditLog('Protótipo: depositante demonstrativo cadastrado: ' + nome);
      draw();
      toast('Depositante salvo localmente.');
    }

    function adicionarArmazem(event) {
      event.preventDefault();
      var campo = document.getElementById('armazem_nome');
      var nome = campo.value.trim();
      if (!nome) return toast('Informe o nome do armazém.');
      if (S.armazens.some(function(a) { return a.nome.toLowerCase() === nome.toLowerCase(); })) {
        campo.focus();
        return toast('Já existe um armazém com esse nome.');
      }
      S.armazens.push({ id: Date.now(), nome: nome, enderecos: [] });
      saveState();
      auditLog('Protótipo: armazém demonstrativo cadastrado: ' + nome);
      draw();
      toast('Armazém salvo localmente.');
    }

    function adicionarEndereco(event) {
      event.preventDefault();
      var armazem = S.armazens.find(function(a) { return String(a.id) === document.getElementById('endereco_armazem').value; });
      var campo = document.getElementById('endereco_codigo');
      var codigo = campo.value.trim();
      if (!armazem || !codigo) return toast('Selecione o armazém e informe o endereço.');
      if (armazem.enderecos.some(function(e) { return e.toLowerCase() === codigo.toLowerCase(); })) {
        campo.focus();
        return toast('Esse endereço já existe neste armazém.');
      }
      armazem.enderecos.push(codigo);
      armazem.enderecos.sort(function(a, b) { return a.localeCompare(b, 'pt-BR', { numeric: true }); });
      saveState();
      auditLog('Protótipo: endereço demonstrativo ' + codigo + ' adicionado a ' + armazem.nome);
      draw();
      toast('Endereço salvo localmente.');
    }

    // 1. TELA DE PRODUTOS (Com Tabela Responsiva para Desktop + Lista para Mobile)
    function renderTelaProdutos(isReadOnly) {
      var prods = S.produtos.filter(function(p) {
        var matchNome = p.nome.toLowerCase().includes(S.searchQuery.toLowerCase()) || p.marca.toLowerCase().includes(S.searchQuery.toLowerCase()) || (p.sku && p.sku.toLowerCase().includes(S.searchQuery.toLowerCase())) || (p.loc && p.loc.toLowerCase().includes(S.searchQuery.toLowerCase()));
        var matchMin = S.soAbaixoMin ? (p.q < p.min) : true;
        return matchNome && matchMin;
      });

      // Tabela rica para Desktop
      var tableHtml = '<div class="desktop-table-container">'
        + '<table class="desktop-table">'
        + '  <thead><tr>'
        + '    <th>Código/ID</th><th>Produto / Descrição</th><th>Marca</th><th>Endereço WMS</th>'
        + '    <th>Preço Custo</th><th>Preço Venda</th><th>Saldo Físico</th><th>Estoque Mínimo</th><th>Status</th>'
        + (!isReadOnly ? '<th>Ações</th>' : '')
        + '  </tr></thead>'
        + '  <tbody>';

      prods.forEach(function(p) {
        var isLow = p.q < p.min;
        tableHtml += '<tr>'
          + '<td><b>' + escapeHtml(p.sku || ('DEMO-SKU-' + p.id)) + '</b></td>'
          + '<td><b>' + escapeHtml(p.nome) + '</b></td>'
          + '<td>' + escapeHtml(p.marca) + '</td>'
          + '<td><span class="bd info">' + escapeHtml(p.loc || 'DOCA') + '</span></td>'
          + '<td>R$ ' + safeNumber(p.preco_custo, 0).toFixed(2) + '</td>'
          + '<td>R$ ' + safeNumber(p.preco_venda, 0).toFixed(2) + '</td>'
          + '<td><b style="font-size:15px">' + escapeHtml(p.q) + ' ' + escapeHtml(p.u) + '</b></td>'
          + '<td>' + escapeHtml(p.min) + ' ' + escapeHtml(p.u) + '</td>'
          + '<td><span class="bd ' + (isLow ? 'a' : '') + '">' + (isLow ? 'Abaixo do Mín.' : 'Normal') + '</span></td>'
          + (!isReadOnly ? '<td><button class="btn sm c" onclick="abrirModalEditarProduto(' + escapeHtml(p.id) + ')">Editar</button></td>' : '')
          + '</tr>';
      });
      tableHtml += '</tbody></table></div>';

      // Lista para Telas Menores / Mobile
      var mobileList = '<div class="mobile-card-list">'
        + cardLista(prods, function(p) {
            var isLow = p.q < p.min;
            return '<div class="it">'
              + '<div class="d">'
              + '  <b>' + escapeHtml(p.nome) + ' <span style="font-weight:400;color:var(--text-muted)">(' + escapeHtml(p.marca) + ')</span></b>'
              + '  <span>SKU: <b>' + escapeHtml(p.sku || ('DEMO-SKU-' + p.id)) + '</b> · Endereço: <b>' + escapeHtml(p.loc || 'DOCA') + '</b></span>'
              + '  <span>Rastreio demo: ' + (p.controla_lote ? 'lote ' : '') + (p.controla_validade ? 'validade ' : '') + (p.controla_serie ? 'série' : '') + '</span>'
              + '</div>'
              + '<div style="text-align:right">'
              + '  <b style="font-size:16px;display:block">' + escapeHtml(p.q) + ' ' + escapeHtml(p.u) + '</b>'
              + '  <span class="bd ' + (isLow ? 'a' : '') + '">' + (isLow ? 'Mín: ' + escapeHtml(p.min) : 'Estável') + '</span>'
              + '</div>'
              + (!isReadOnly ? '<button class="btn sm c" style="margin-left:6px" onclick="abrirModalEditarProduto(' + escapeHtml(p.id) + ')">Editar</button>' : '')
              + '</div>';
          })
        + '</div>';

      return '<div><div class="note" role="status">Catálogo e saldos desta tela são demonstrativos e ficam no navegador; não são cadastros operacionais.</div>'
        + '<h2>Catálogo de Produtos <span>' + prods.length + ' de ' + S.produtos.length + ' itens</span></h2>'
        + '<div class="search-box" style="margin-bottom:12px">'
        + '  <input id="produto-search-input" placeholder="Buscar por produto, marca ou endereço (Ctrl+K)..." value="' + escapeHtml(S.searchQuery) + '" oninput="S.searchQuery=this.value;draw()">'
        + '  <button class="btn ' + (S.soAbaixoMin ? 'o' : 'c') + '" onclick="S.soAbaixoMin=!S.soAbaixoMin;draw()">' + (S.soAbaixoMin ? 'Abaixo Mín: SIM' : 'Filtro Mín') + '</button>'
        + '</div>'
        + tableHtml
        + mobileList
        + (!isReadOnly ? '<button class="btn o" style="margin-top:14px;min-height:48px" onclick="abrirModalNovoProduto()">+ Cadastrar Novo Produto</button>' : '')
        + '</div>';
    }

    // 2. ADMINISTRAÇÃO
    function renderAdmin() {
      var ativos = S.users.filter(function(u){ return u.a; }).length;
      var baixos = S.produtos.filter(function(p){ return p.q < p.min; }).length;

      if (S.tab === 'produtos') {
        return renderHeader('Gestão de Produtos') + '<div class="body">' + renderTelaProdutos(false) + '</div>';
      }
      if (S.tab === 'armazens') {
        return renderHeader('Armazéns & Endereços') + renderArmazens();
      }
      if (S.tab === 'usuarios') {
        return renderHeader('Usuários e Acessos')
          + '<div class="body">'
          + '<h2>Usuários do Sistema <span>' + ativos + ' ativos</span></h2>'
          + cardLista(S.users, function(u, i) {
              return '<div class="it">'
                + '<div class="d"><b>' + escapeHtml(u.n) + '</b><span class="bd info">' + escapeHtml(u.p) + '</span></div>'
                + '<button class="sw ' + (u.a ? 'on' : 'off') + '" onclick="toggleUser(' + i + ')">' + (u.a ? 'Ativo' : 'Inativo') + '</button>'
                + '</div>';
            })
          + '<button class="btn w" onclick="abrirModalNovoUsuario()">+ Novo Usuário</button>'
          + '</div>';
      }
      if (S.tab === 'auditoria') {
        return renderHeader('Trilha de Auditoria')
          + '<div class="body">'
          + '<h2>Histórico de Eventos <span>Tempo real</span></h2>'
          + cardLista(S.audit, function(a) {
              return '<div class="it"><div class="d"><b>' + escapeHtml(a.t) + '</b><span>' + escapeHtml(a.h) + '</span></div></div>';
            })
          + '<button class="btn c w" onclick="resetDemoData()">Restaurar Dados Iniciais</button>'
          + '</div>';
      }

      // Início Admin
      return renderHeader('Painel de Gestão WMS')
        + '<div class="body">'
        + '<div class="stats grid-2">'
        + '  <div class="st" onclick="setTab(\'usuarios\')"><b>' + ativos + '</b><span>Usuários ativos</span></div>'
        + '  <div class="st"><b>' + escapeHtml(DEPS.length) + '</b><span>Depositantes (3PL)</span></div>'
        + '  <div class="st" onclick="setTab(\'produtos\')"><b>' + escapeHtml(S.produtos.length) + '</b><span>Produtos cadastrados</span></div>'
        + '  <div class="st ' + (baixos > 0 ? 'al' : '') + '" onclick="S.soAbaixoMin=true;setTab(\'produtos\')"><b>' + baixos + '</b><span>Abaixo do mínimo</span></div>'
        + '</div>'
        + '<div class="grid">'
        + '  <button class="btn" onclick="setTab(\'produtos\')">Produtos & Estoque</button>'
        + '  <button class="btn" onclick="setTab(\'usuarios\')">Usuários & Perfis</button>'
        + '  <button class="btn" onclick="setTab(\'armazens\')">Armazéns & Endereços</button>'
        + '  <button class="btn o" onclick="setTab(\'auditoria\')">Auditoria Completa</button>'
        + '</div>'
        + '<div><h2>Atividade recente</h2>'
        + cardLista(S.audit.slice(0, 5), function(a) {
            return '<div class="it"><div class="d"><b>' + escapeHtml(a.t) + '</b><span>' + escapeHtml(a.h) + '</span></div></div>';
          })
        + '</div>'
        + '</div>';
    }

    // 3. SUPERVISOR
    function renderSupervisor() {
      var pendentes = S.aprov.length;
      var semResp = S.tarefas.filter(function(t){ return !t.o; }).length;

      if (S.tab === 'aprovacoes') {
        return renderHeader('Aprovações Pendentes')
          + '<div class="body">'
          + '<h2>Solicitações para Decisão <span>' + pendentes + ' na fila</span></h2>'
          + cardLista(S.aprov, function(a, i) {
              return '<div class="it" style="flex-direction:column;align-items:stretch;gap:8px">'
                + '<div class="d"><b>' + escapeHtml(a.t) + '</b><span>' + escapeHtml(a.q) + '</span></div>'
                + (a.proprio
                    ? '<div class="ro" style="border-radius:8px"><b>Regra de 2 Olhares:</b> Você não aprova a própria solicitação. Aguarda outro supervisor.</div>'
                    : '<div style="display:flex;gap:8px"><button class="btn o" style="flex:1" onclick="aprovarSolicitacao(' + i + ',true)">Aprovar</button><button class="btn c" style="flex:1" onclick="aprovarSolicitacao(' + i + ',false)">Recusar</button></div>')
                + '</div>';
            })
          + '</div>';
      }
      if (S.tab === 'tarefas') {
        return renderHeader('Distribuição de Tarefas')
          + '<div class="body">'
          + '<h2>Fila do Turno <span>' + semResp + ' sem operador</span></h2>'
          + cardLista(S.tarefas, function(t, i) {
              return '<div class="it" style="flex-direction:column;align-items:stretch;gap:8px">'
                + '<div class="d"><b>' + escapeHtml(t.t) + '</b><span>Status: ' + escapeHtml(t.status) + ' · Tipo: ' + escapeHtml(t.tipo) + '</span></div>'
                + '<div style="display:flex;gap:8px;align-items:center">'
                + (t.o
                    ? '<span class="bd info" style="flex:1;padding:8px">Responsável: <b>' + escapeHtml(t.o) + '</b></span>'
                    : '<select id="op_sel_' + i + '" style="flex:1;min-height:40px;border-radius:8px;border:1px solid var(--border-dark);padding:0 8px"><option>Bruno</option><option>Roberto (Turno B)</option></select><button class="btn o sm" onclick="atribuirTarefa(' + i + ')">Atribuir</button>')
                + '</div>'
                + '</div>';
            })
          + '<button class="btn w" onclick="abrirModalNovaTarefa()">+ Criar Nova Tarefa</button>'
          + '</div>';
      }
      if (S.tab === 'inventario') {
        var pendentesAjuste = S.inventarios.filter(function(i) { return i.status === 'Aguardando aprovação'; }).length;
        return renderHeader('Inventário & Ajustes')
          + '<div class="body">'
          + '<div class="note" role="status">Contagens e ajustes são demonstrativos. Divergências exigem recontagem; aprovação não altera saldo neste protótipo.</div>'
          + '<button class="btn o w" onclick="abrirContagemInventario()">Iniciar contagem</button>'
          + '<h2>Contagens <span>' + pendentesAjuste + ' aguardando aprovação</span></h2>'
          + cardLista(S.inventarios, function(item) {
              var historico = (item.contagens || []).map(function(q, idx) { return 'Contagem ' + (idx + 1) + ': ' + escapeHtml(q) + ' ' + escapeHtml(item.unidade); }).join(' · ');
              return '<div class="it"><div class="d"><b>' + escapeHtml(item.produto) + '</b><span>Sistema: ' + escapeHtml(item.sistema) + ' ' + escapeHtml(item.unidade) + ' · ' + historico + '</span><span class="bd ' + (item.status === 'Aguardando aprovação' ? 'a' : '') + '">' + escapeHtml(item.status) + '</span></div></div>';
            }, 'Nenhuma contagem iniciada.')
          + '</div>';
      }
      if (S.tab === 'devolucoes') {
        return renderHeader('Devoluções & Inspeção')
          + '<div class="body">'
          + '<div class="note" role="status">Devoluções ficam indisponíveis até inspeção e aprovação. Este protótipo não registra entrada nem libera saldo.</div>'
          + cardLista(S.devolucoes, function(item, idx) {
              var acao = item.status === 'Aguardando inspeção'
                ? '<button class="btn o sm" onclick="inspecionarDevolucao(' + idx + ')">Registrar inspeção</button>'
                : '<span class="bd a">' + escapeHtml(item.status) + '</span>';
              return '<div class="it"><div class="d"><b>' + escapeHtml(item.referencia) + ' · ' + escapeHtml(item.produto) + '</b><span>' + escapeHtml(item.quantidade) + ' ' + escapeHtml(item.unidade) + ' · Motivo: ' + escapeHtml(item.motivo) + '</span><span>' + escapeHtml(item.status) + '</span></div>' + acao + '</div>';
            }, 'Nenhuma devolução registrada.')
          + '</div>';
      }
      if (S.tab === 'auditoria') {
        return renderHeader('Auditoria Operacional')
          + '<div class="body">'
          + '<h2>Trilha de Supervisão</h2>'
          + cardLista(S.audit, function(a) { return '<div class="it"><div class="d"><b>' + escapeHtml(a.t) + '</b><span>' + escapeHtml(a.h) + '</span></div></div>'; })
          + '</div>';
      }

      // Início Supervisor
      return renderHeader('Gestão Operacional')
        + '<div class="body">'
        + '<div class="stats grid-2">'
        + '  <div class="st ' + (pendentes > 0 ? 'al' : '') + '" onclick="setTab(\'aprovacoes\')"><b>' + pendentes + '</b><span>Aprovações pendentes</span></div>'
        + '  <div class="st ' + (semResp > 0 ? 'al' : '') + '" onclick="setTab(\'tarefas\')"><b>' + semResp + '</b><span>Tarefas sem responsável</span></div>'
        + '</div>'
        + '<div class="grid">'
        + '  <button class="btn" onclick="setTab(\'aprovacoes\')">Fila de Aprovações</button>'
        + '  <button class="btn" onclick="setTab(\'tarefas\')">Distribuir Tarefas</button>'
        + '</div>'
        + '<div><h2>Tarefas em andamento</h2>'
        + cardLista(S.tarefas.filter(function(t){ return t.o; }), function(t) {
            return '<div class="it"><div class="d"><b>' + escapeHtml(t.t) + '</b><span>Responsável: ' + escapeHtml(t.o) + ' (' + escapeHtml(t.status) + ')</span></div></div>';
          })
        + '</div>'
        + '</div>';
    }

    // 4. OPERADOR (Chão de Fábrica com Painel de Turno + Execução)
    function renderOperador() {
      var minhas = S.tarefas.filter(function(t){ return t.o === 'Bruno' || t.o === null; });
      var emAberto = minhas.filter(function(t){ return t.status !== 'Concluída'; }).length;
      var baixos = S.produtos.filter(function(p){ return p.q < p.min; }).length;

      if (S.tab === 'tarefas') {
        return renderHeader('Minhas Tarefas')
          + '<div class="body">'
          + '<h2>Tarefas do Turno <span>' + emAberto + ' em aberto</span></h2>'
          + cardLista(minhas, function(t, i) {
              var isDone = t.status === 'Concluída';
              return '<div class="it">'
                + '<div class="d"><b>' + escapeHtml(t.t) + '</b><span class="bd ' + (isDone ? '' : 'a') + '">' + escapeHtml(t.status) + '</span>'
                + (t.tipo === 'Recebimento' && t.recebimento ? '<span>Esperado: ' + escapeHtml(t.recebimento.esperado) + ' ' + escapeHtml(t.recebimento.unidade) + ' · Recebido: ' + escapeHtml(t.recebimento.recebido) + ' ' + escapeHtml(t.recebimento.unidade) + (t.recebimento.motivo ? ' · Divergência: ' + escapeHtml(t.recebimento.motivo) : '') + '</span>' : '')
                + '</div>'
                + (!isDone ? '<button class="btn ' + (t.status === 'Aberto' ? 'o' : '') + ' sm" onclick="' + (t.tipo === 'Recebimento' ? 'abrirConferenciaRecebimento(' + escapeHtml(t.id) + ')' : 'avancarTarefa(' + escapeHtml(t.id) + ')') + '">' + (t.tipo === 'Recebimento' ? (t.status === 'Aberto' ? 'Conferir recebimento' : 'Continuar conferência') : (t.status === 'Aberto' ? 'Iniciar' : 'Concluir')) + '</button>' : '<span style="color:var(--success-text);font-weight:700">✓ Feita</span>')
                + '</div>';
            })
          + '</div>';
      }
      if (S.tab === 'movimentar') {
        return renderHeader('Movimentação & Leitura')
          + '<div class="body">'
          + '<h2>Operações de Chão de Fábrica</h2>'
          + '<div class="grid">'
          + '  <button class="btn o" style="min-height:60px" onclick="abrirModalScanner()">Ler Código de Barras / QR</button>'
          + '  <button class="btn" style="min-height:60px" onclick="abrirModalMoverItem()">Mover Item / Palete</button>'
          + '  <button class="btn c" style="min-height:60px" onclick="abrirModalBloqueio()">Solicitar Bloqueio de Lote</button>'
          + '  <button class="btn c" style="min-height:60px" onclick="abrirModalOcorrencia()">Registrar Ocorrência</button>'
          + '  <button class="btn c" style="min-height:60px" onclick="abrirSolicitacaoDevolucao()">Registrar Devolução</button>'
          + '</div>'
          + '<div class="card" style="padding:14px"><div class="note"><b>Dica de operação:</b> Utilize a leitura de código para validar endereços de origem e destino nas tarefas de picking e armazenagem.</div></div>'
          + '</div>';
      }
      if (S.tab === 'produtos') {
        return renderHeader('Consulta de Produtos') + '<div class="body">' + renderTelaProdutos(true) + '</div>';
      }

      // Início Operador
      return renderHeader('Painel do Turno')
        + '<div class="body">'
        + '<div class="stats grid-3">'
        + '  <div class="st" onclick="setTab(\'tarefas\')"><b>2</b><span>A receber</span></div>'
        + '  <div class="st" onclick="setTab(\'tarefas\')"><b>3</b><span>A expedir</span></div>'
        + '  <div class="st ' + (baixos > 0 ? 'al' : '') + '" onclick="S.soAbaixoMin=true;setTab(\'produtos\')"><b>' + baixos + '</b><span>Abaixo do mín.</span></div>'
        + '</div>'
        + '<div class="grid">'
        + '  <button class="btn" style="min-height:56px" onclick="setTab(\'tarefas\')">Executar Tarefas</button>'
        + '  <button class="btn o" style="min-height:56px" onclick="abrirModalScanner()">Ler Código</button>'
        + '</div>'
        + '<div class="search-box">'
        + '  <input placeholder="Consulta rápida de produto ou código..." onkeydown="if(event.key===\'Enter\'){S.searchQuery=this.value;setTab(\'produtos\');}">'
        + '  <button class="btn sm" onclick="abrirModalScanner()">Ler</button>'
        + '</div>'
        + '<div><h2>Minhas tarefas prioritárias</h2>'
        + cardLista(minhas.slice(0, 3), function(t) {
            return '<div class="it"><div class="d"><b>' + escapeHtml(t.t) + '</b><span class="bd ' + (t.status==='Concluída'?'':'a') + '">' + escapeHtml(t.status) + '</span></div></div>';
          })
        + '</div>'
        + '</div>';
    }

    // 5. CONFERENTE
    function renderConferente() {
      if (S.tab === 'avais') {
        return renderHeader('Avais Registrados')
          + '<div class="body">'
          + '<h2>Histórico de Avais Formais</h2>'
          + cardLista(S.avais, function(a) {
              return '<div class="it"><div class="d"><b>' + escapeHtml(a.ped) + ' · ' + escapeHtml(a.rep) + '</b><span>' + escapeHtml(a.dec) + ' (' + escapeHtml(a.evi) + ') · ' + escapeHtml(a.data) + '</span></div><span class="bd ' + (a.dec === 'Aprovado' ? '' : 'r') + '">' + escapeHtml(a.dec) + '</span></div>';
            })
          + '</div>';
      }
      if (S.tab === 'auditoria') {
        return renderHeader('Auditoria de Conferência')
          + '<div class="body">'
          + '<h2>Conferências e Eventos</h2>'
          + cardLista(S.audit, function(a) { return '<div class="it"><div class="d"><b>' + escapeHtml(a.t) + '</b><span>' + escapeHtml(a.h) + '</span></div></div>'; })
          + '</div>';
      }

      // Tela de Conferência e Aval
      var c = S.conf;
      return renderHeader('Conferência e Aval')
        + '<div class="body">'
        + '<div class="stats grid-2">'
        + '  <div class="st al"><b>1</b><span>Divergência ativa</span></div>'
        + '  <div class="st"><b>2</b><span>Conferências pendentes</span></div>'
        + '</div>'
        + '<div><h2>Divergências Encontradas</h2>'
        + '  <div class="card">'
        + '    <div class="it">'
        + '      <div class="d"><b>RC-102 · Fita adesiva 48mm</b><span>Esperado: 120 un · Recebido físico: 118 un</span></div>'
        + '      <span class="bd r">−2 un</span>'
        + '    </div>'
        + '  </div>'
        + '</div>'
        + '<div><h2>Registrar Aval Formal do Cliente</h2>'
        + '  <div class="card frm">'
        + '    <label>Pedido / Carga'
        + '      <select id="conf_ped" onchange="S.conf.ped=this.value"><option>PD-311</option><option>PD-312</option><option>RC-102 (Divergência)</option></select>'
        + '    </label>'
        + '    <label>Representante Autorizado'
        + '      <select id="conf_rep" onchange="S.conf.rep=this.value"><option>Marcos (Cliente X)</option><option>Paula (Cliente Y)</option></select>'
        + '    </label>'
        + '    <label>Decisão do Representante</label>'
        + '    <div class="opts">'
        + '      <button type="button" class="' + (c.dec === 'Aprovado' ? 'on' : '') + '" onclick="S.conf.dec=\'Aprovado\';draw()">Aprovado</button>'
        + '      <button type="button" class="' + (c.dec === 'Reprovado' ? 'on' : '') + '" onclick="S.conf.dec=\'Reprovado\';draw()">Reprovado</button>'
        + '    </div>'
        + '    <label>Evidência Comprobatória'
        + '      <select id="conf_evi" onchange="S.conf.evi=this.value"><option>E-mail formal</option><option>Assinatura digitalizada</option><option>Documento físico assinado</option></select>'
        + '    </label>'
        + '    <button class="btn o w" style="min-height:50px" onclick="registrarAval()">Registrar Aval Formal</button>'
        + '    <div class="note"><b>Regra de conformidade:</b> Você transcreve a decisão do representante do cliente; não decide pelo cliente.</div>'
        + '  </div>'
        + '</div>'
        + '</div>';
    }

    // 6. AUDITOR (Somente Leitura e Fórmulas WMS)
    function renderAuditor() {
      var totalFisico = S.produtos.reduce(function(acc, p){ return acc + p.q; }, 0);
      var totalReservado = 180;
      var totalBloqueado = 36;
      var totalDisponivel = totalFisico - totalReservado - totalBloqueado;

      if (S.tab === 'estoque') {
        return renderHeader('Posição Detalhada')
          + '<div class="body">'
          + renderTelaProdutos(true)
          + '</div>';
      }

      // Consulta de Auditoria
      return renderHeader('Auditoria e Compliance')
        + '<div class="ro">Somente Leitura · Acesso de auditoria e conformidade fiscal/física</div>'
        + '<div class="body">'
        + '<div class="stats grid-3">'
        + '  <div class="st"><b>' + totalFisico + '</b><span>Estoque Físico</span></div>'
        + '  <div class="st"><b>' + totalReservado + '</b><span>Reservado</span></div>'
        + '  <div class="st"><b>' + totalBloqueado + '</b><span>Bloqueado</span></div>'
        + '</div>'
        + '<div class="card" style="padding:16px;background:#E8F3F0;border:1px solid #14473D">'
        + '  <b style="font-size:26px;color:#14473D">' + totalDisponivel + ' unidades</b>'
        + '  <span style="display:block;font-size:13px;color:#14473D;margin-top:2px">Disponível para venda e picking (Físico − Reservado − Bloqueado)</span>'
        + '</div>'
        + '<div><h2>Trilha Completa de Auditoria</h2>'
        + cardLista(S.audit, function(a) { return '<div class="it"><div class="d"><b>' + escapeHtml(a.t) + '</b><span>' + escapeHtml(a.h) + '</span></div></div>'; })
        + '</div>'
        + '</div>';
    }

    // --- AÇÕES & MUTATIONS ---
    function toggleUser(idx) {
      S.users[idx].a = !S.users[idx].a;
      auditLog('Administrador alterou status de ' + S.users[idx].n + ' para ' + (S.users[idx].a ? 'ativo' : 'inativo'));
      draw();
    }

    function aprovarSolicitacao(idx, isOk) {
      var item = S.aprov.splice(idx, 1)[0];
      if (item.refType === 'inventario') {
        var contagem = S.inventarios.find(function(i) { return i.id === item.ref; });
        if (contagem) contagem.status = isOk ? 'Ajuste aprovado (sem baixa demonstrativa)' : 'Ajuste recusado';
      }
      if (item.refType === 'devolucao') {
        var devolucao = S.devolucoes.find(function(d) { return d.id === item.ref; });
        if (devolucao) devolucao.status = isOk ? 'Inspecionada · liberação aprovada' : 'Inspecionada · liberação recusada';
      }
      if (item.refType === 'recebimento') {
        var recebimento = S.tarefas.find(function(t) { return t.id === item.ref; });
        if (recebimento) recebimento.status = isOk ? 'Divergência revisada' : 'Divergência recusada';
      }
      auditLog('Supervisor ' + (isOk ? 'aprovou' : 'recusou') + ': ' + item.t);
      toast(isOk ? 'Aprovado com sucesso!' : 'Solicitação recusada.');
      draw();
    }

    function atribuirTarefa(idx) {
      var sel = document.getElementById('op_sel_' + idx);
      if (sel) {
        S.tarefas[idx].o = sel.value;
        S.tarefas[idx].status = 'Atribuída';
        auditLog('Supervisor atribuiu tarefa "' + S.tarefas[idx].t + '" para ' + sel.value);
        toast('Tarefa atribuída para ' + sel.value);
        draw();
      }
    }

    function avancarTarefa(id) {
      var t = S.tarefas.find(function(item){ return item.id === id; });
      if (t) {
        if (t.tipo === 'Picking') {
          if (t.status === 'Aguardando conferência') return toast('Picking integral concluído; aguarde a conferência antes da expedição.');
          return abrirPicking(id);
        }
        if (t.tipo === 'Expedição') return abrirExpedicao(id);
        if (t.status === 'Aberto' || t.status === 'Atribuída') {
          t.status = 'Em andamento';
          auditLog('Operador iniciou execução de: ' + t.t);
          toast('Tarefa em andamento.');
        } else if (t.status === 'Em andamento') {
          t.status = 'Concluída';
          auditLog('Operador concluiu: ' + t.t);
          toast('Tarefa concluída com sucesso!');
        }
        draw();
      }
    }

    function abrirContagemInventario() {
      var options = S.produtos.map(function(p) { return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.nome) + ' · ' + escapeHtml(p.q) + ' ' + escapeHtml(p.u) + '</option>'; }).join('');
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()"><div class="modal-sheet frm">'
        + '<div class="modal-head"><h3>Contagem de inventário</h3><button class="close-btn" onclick="fecharModal()">×</button></div>'
        + '<div class="note">Registre a quantidade física observada. Divergência exige uma segunda contagem independente.</div>'
        + '<label>Produto<select id="inv_prod">' + escapeHtml(options) + '</select></label>'
        + '<label>Quantidade contada<input id="inv_qtd" type="number" min="0" step="any" inputmode="decimal" required></label>'
        + '<button class="btn o w" onclick="registrarContagemInventario()">Registrar contagem</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function registrarContagemInventario(recontagemId) {
      var produtoId = recontagemId ? null : Number(document.getElementById('inv_prod').value);
      var produto = recontagemId ? null : S.produtos.find(function(p) { return p.id === produtoId; });
      var campo = document.getElementById('inv_qtd');
      var quantidade = Number(campo.value);
      if (!Number.isFinite(quantidade) || quantidade < 0) return toast('Informe uma quantidade válida.');
      if (!recontagemId) {
        var item = { id: Date.now(), produtoId: produto.id, produto: produto.nome, unidade: produto.u, sistema: produto.q, contagens: [quantidade], status: quantidade === produto.q ? 'Sem divergência' : 'Recontagem necessária' };
        S.inventarios.unshift(item);
        fecharModal();
        auditLog('Protótipo: primeira contagem de inventário para ' + produto.nome + ': ' + quantidade + ' ' + produto.u);
        draw();
        if (quantidade !== produto.q) abrirRecontagemInventario(item.id);
        else toast('Contagem registrada localmente; saldo não alterado.');
        return;
      }
      var inventario = S.inventarios.find(function(i) { return i.id === recontagemId; });
      if (!inventario) return fecharModal();
      inventario.contagens.push(quantidade);
      fecharModal();
      if (quantidade !== inventario.contagens[0]) {
        inventario.status = 'Aguardando aprovação';
        S.aprov.unshift({ id: Date.now(), t: 'Ajuste de inventário · ' + inventario.produto, q: 'Sistema: ' + inventario.sistema + ' ' + inventario.unidade + ' · Contagens: ' + inventario.contagens.join(' e ') + ' · Solicitado por Operador Bruno', proprio: false, ref: inventario.id, refType: 'inventario' });
        auditLog('Protótipo: divergência após recontagem encaminhada para aprovação: ' + inventario.produto);
        toast('Divergência encaminhada ao supervisor; saldo não alterado.');
      } else {
        inventario.status = 'Sem divergência após recontagem';
        auditLog('Protótipo: recontagem sem divergência para ' + inventario.produto);
        toast('Recontagem registrada; saldo não alterado.');
      }
      draw();
    }

    function abrirRecontagemInventario(id) {
      var item = S.inventarios.find(function(i) { return i.id === id; });
      if (!item) return;
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()"><div class="modal-sheet frm">'
        + '<div class="modal-head"><h3>Recontagem obrigatória</h3><button class="close-btn" onclick="fecharModal()">×</button></div>'
        + '<div class="note">' + escapeHtml(item.produto) + ' · sistema: ' + escapeHtml(item.sistema) + ' ' + escapeHtml(item.unidade) + ' · primeira contagem: ' + escapeHtml(item.contagens[0]) + '</div>'
        + '<label>Nova contagem<input id="inv_qtd" type="number" min="0" step="any" inputmode="decimal" required></label>'
        + '<button class="btn o w" onclick="registrarContagemInventario(' + escapeHtml(id) + ')">Registrar recontagem</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function abrirSolicitacaoDevolucao() {
      var options = S.produtos.map(function(p) { return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.nome) + '</option>'; }).join('');
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()"><div class="modal-sheet frm">'
        + '<div class="modal-head"><h3>Registrar devolução</h3><button class="close-btn" onclick="fecharModal()">×</button></div>'
        + '<div class="note">A devolução fica indisponível até inspeção e decisão do supervisor. Nenhum saldo será alterado.</div>'
        + '<label>Expedição de origem<input id="dev_ref" required placeholder="Ex.: EXP-310"></label>'
        + '<label>Produto<select id="dev_prod">' + escapeHtml(options) + '</select></label>'
        + '<label>Quantidade<input id="dev_qtd" type="number" min="0.01" step="any" required></label>'
        + '<label>Motivo<select id="dev_motivo"><option>Avaria</option><option>Produto incorreto</option><option>Excesso</option><option>Outro</option></select></label>'
        + '<button class="btn o w" onclick="salvarSolicitacaoDevolucao()">Registrar para inspeção</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function salvarSolicitacaoDevolucao() {
      var ref = document.getElementById('dev_ref').value.trim();
      var produto = S.produtos.find(function(p) { return p.id === Number(document.getElementById('dev_prod').value); });
      var quantidade = Number(document.getElementById('dev_qtd').value);
      if (!ref || !produto || !Number.isFinite(quantidade) || quantidade <= 0) return toast('Preencha expedição, produto e quantidade válida.');
      S.devolucoes.unshift({ id: Date.now(), referencia: ref, produto: produto.nome, quantidade: quantidade, unidade: produto.u, motivo: document.getElementById('dev_motivo').value, status: 'Aguardando inspeção' });
      fecharModal();
      auditLog('Protótipo: devolução registrada para inspeção (' + ref + ', ' + produto.nome + ')');
      draw();
      toast('Devolução registrada localmente e indisponível.');
    }

    function inspecionarDevolucao(idx) {
      var item = S.devolucoes[idx];
      if (!item || item.status !== 'Aguardando inspeção') return;
      item.status = 'Aguardando aprovação da liberação';
      S.aprov.unshift({ id: Date.now(), t: 'Liberação de devolução · ' + item.referencia, q: item.produto + ' · ' + escapeHtml(item.quantidade) + ' ' + item.unidade + ' · Motivo: ' + item.motivo + ' · Inspeção registrada por operador', proprio: false, ref: item.id, refType: 'devolucao' });
      auditLog('Protótipo: inspeção da devolução ' + item.referencia + ' enviada ao supervisor');
      draw();
      toast('Inspeção registrada; liberação aguarda supervisor.');
    }

    function abrirExpedicao(id) {
      var tarefa = S.tarefas.find(function(item) { return item.id === id; });
      if (!tarefa) return;
      if (tarefa.status === 'Concluída') return toast('Esta tarefa de expedição já foi concluída.');
      var pedido = (tarefa.t.match(/PD-\d+/) || [])[0];
      var picking = S.tarefas.find(function(item) { return item.tipo === 'Picking' && item.t.indexOf(pedido || '') >= 0; });
      var aval = S.avais.find(function(item) { return item.ped === pedido && item.dec === 'Aprovado'; });
      if (!picking || !picking.separacao || picking.separacao.separado !== picking.separacao.solicitada) {
        return toast('Expedição bloqueada: conclua o picking integral do pedido.');
      }
      if (!aval) return toast('Expedição bloqueada: falta aval aprovado registrado para este pedido.');
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()"><div class="modal-sheet frm">'
        + '<div class="modal-head"><h3>Concluir expedição integral</h3><button class="close-btn" onclick="fecharModal()">×</button></div>'
        + '<div class="note">' + escapeHtml(tarefa.t) + '<br>Picking integral e aval aprovado encontrados. Esta confirmação é apenas demonstrativa e não baixa estoque.</div>'
        + '<label><input id="exp_confirma" type="checkbox" style="width:auto"> Confirmo a conclusão física integral da expedição</label>'
        + '<button class="btn o w" onclick="concluirExpedicao(' + escapeHtml(id) + ')">Registrar conclusão local</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function concluirExpedicao(id) {
      var confirma = document.getElementById('exp_confirma');
      var tarefa = S.tarefas.find(function(item) { return item.id === id; });
      if (!confirma || !confirma.checked) return toast('Confirme a conclusão física integral.');
      if (!tarefa) return;
      tarefa.status = 'Concluída';
      fecharModal();
      auditLog('Protótipo: conclusão integral demonstrativa de ' + tarefa.t + '; sem baixa física');
      draw();
      toast('Conclusão registrada localmente; nenhuma quantidade foi baixada.');
    }

    function abrirPicking(id) {
      var tarefa = S.tarefas.find(function(item) { return item.id === id; });
      if (!tarefa) return;
      var referencia = (tarefa.t.match(/(\d+)\s+(?:itens|caixas)/i) || [])[1];
      var total = tarefa.separacao ? tarefa.separacao.solicitada : (Number(referencia) || 14);
      var separado = tarefa.separacao ? tarefa.separacao.separado : 0;
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()"><div class="modal-sheet frm">'
        + '<div class="modal-head"><h3>Picking · ' + escapeHtml(tarefa.t) + '</h3><button class="close-btn" onclick="fecharModal()">×</button></div>'
        + '<div class="note">Pedido deve ser separado integralmente. A separação não reduz estoque físico; expedição exige conferência e aval aplicável.</div>'
        + '<label>Quantidade solicitada<input id="pick_total" type="number" value="' + escapeHtml(total) + '" readonly></label>'
        + '<label>Quantidade separada<input id="pick_qtd" type="number" min="' + escapeHtml(separado) + '" max="' + escapeHtml(total) + '" step="any" value="' + escapeHtml(separado) + '" required></label>'
        + '<button class="btn o w" onclick="salvarPicking(' + escapeHtml(id) + ')">Registrar separação</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function salvarPicking(id) {
      var tarefa = S.tarefas.find(function(item) { return item.id === id; });
      if (!tarefa) return;
      var total = Number(document.getElementById('pick_total').value);
      var quantidade = Number(document.getElementById('pick_qtd').value);
      var anterior = tarefa.separacao ? tarefa.separacao.separado : 0;
      if (!Number.isFinite(quantidade) || quantidade < anterior || quantidade > total) return toast('Quantidade deve estar entre a já separada e o total solicitado.');
      tarefa.separacao = { solicitada: total, separado: quantidade };
      tarefa.status = quantidade === total ? 'Aguardando conferência' : 'Em andamento';
      fecharModal();
      auditLog('Protótipo: picking de ' + tarefa.t + ' atualizado para ' + quantidade + '/' + total + '; sem baixa física');
      draw();
      toast(quantidade === total ? 'Separação integral registrada; expedição ainda depende de conferência.' : 'Separação parcial salva localmente; continue o picking.');
    }

    function abrirConferenciaRecebimento(id) {
      var tarefa = S.tarefas.find(function(item){ return item.id === id; });
      if (!tarefa) return;
      if (tarefa.status === 'Aguardando decisão do supervisor' || tarefa.status === 'Divergência revisada' || tarefa.status === 'Divergência recusada') {
        return toast('Esta divergência já está aguardando ou recebeu decisão do supervisor.');
      }
      var registro = tarefa.recebimento || { esperado: 120, recebido: 120, unidade: 'un', motivo: '' };
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Conferir recebimento</h3><button class="close-btn" onclick="fecharModal()">×</button></div>'
        + '  <div class="note"><b>' + escapeHtml(tarefa.t) + '</b><br>Registro demonstrativo local. A conferência não confirma entrada nem altera saldo de estoque.</div>'
        + '  <label>Produto<select id="rec_prod"><option>Fita adesiva 48mm · SKU-002</option><option>Parafuso sextavado M8 · SKU-001</option></select></label>'
        + '  <label>Quantidade esperada<input type="number" value="' + escapeHtml(registro.esperado) + '" readonly aria-describedby="rec_hint"></label>'
        + (tarefa.status === 'Recontagem necessária' ? '<div class="note">A primeira contagem registrou ' + escapeHtml(registro.recebido) + ' un. Faça uma nova contagem independente.</div>' : '')
        + '  <label>Quantidade recebida<input id="rec_qtd" type="number" min="0" inputmode="numeric" value="' + escapeHtml(registro.recebido) + '" oninput="atualizarDivergenciaRecebimento(' + escapeHtml(id) + ')"></label>'
        + '  <div id="rec_hint" class="bd info" role="status">' + (Number(registro.recebido) === Number(registro.esperado) ? 'Quantidades iguais' : 'Divergência de ' + (Number(registro.recebido) - Number(registro.esperado)) + ' un') + '</div>'
        + '  <label id="rec_motivo_wrap"' + (Number(registro.recebido) === Number(registro.esperado) ? ' style="display:none"' : '') + '>Motivo da divergência<select id="rec_motivo"><option value="">Selecione o motivo</option><option>Falta</option><option>Excesso</option><option>Avaria</option><option>Outro</option></select></label>'
        + '  <button class="btn o w" style="min-height:50px" onclick="salvarConferenciaRecebimento(' + escapeHtml(id) + ')">' + (tarefa.status === 'Recontagem necessária' ? 'Salvar recontagem' : 'Salvar conferência local') + '</button>'
        + '  <button class="btn w" onclick="fecharModal()">Voltar à tarefa</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function atualizarDivergenciaRecebimento(id) {
      var tarefa = S.tarefas.find(function(item){ return item.id === id; });
      var qtd = document.getElementById('rec_qtd');
      var hint = document.getElementById('rec_hint');
      var motivo = document.getElementById('rec_motivo_wrap');
      var esperado = tarefa && tarefa.recebimento ? Number(tarefa.recebimento.esperado) : 120;
      var recebido = Number(qtd.value);
      var delta = recebido - esperado;
      hint.textContent = delta === 0 ? 'Quantidades iguais' : 'Divergência de ' + (delta > 0 ? '+' : '') + delta + ' un';
      motivo.style.display = delta === 0 ? 'none' : 'flex';
    }

    function salvarConferenciaRecebimento(id) {
      var tarefa = S.tarefas.find(function(item){ return item.id === id; });
      if (!tarefa) return;
      var esperado = tarefa && tarefa.recebimento ? Number(tarefa.recebimento.esperado) : 120;
      var recebido = Number(document.getElementById('rec_qtd').value);
      var motivo = document.getElementById('rec_motivo');
      if (!Number.isInteger(recebido) || recebido < 0) return toast('Informe uma quantidade recebida válida.');
      if (recebido !== esperado && (!motivo || !motivo.value)) return toast('Selecione o motivo da divergência.');
      var recontagem = tarefa.status === 'Recontagem necessária';
      tarefa.recebimento = tarefa.recebimento || { esperado: esperado, recebido: recebido, unidade: 'un', contagens: [] };
      tarefa.recebimento.contagens = tarefa.recebimento.contagens || [tarefa.recebimento.recebido];
      tarefa.recebimento.contagens.push(recebido);
      tarefa.recebimento.recebido = recebido;
      tarefa.recebimento.motivo = recebido === esperado ? '' : motivo.value;
      if (recebido === esperado) {
        tarefa.status = 'Concluída';
      } else if (!recontagem) {
        tarefa.status = 'Recontagem necessária';
      } else {
        tarefa.status = 'Aguardando decisão do supervisor';
        S.aprov.unshift({ id: Date.now(), t: 'Divergência após recontagem · ' + tarefa.t, q: 'Contagens: ' + tarefa.recebimento.contagens.join(' e ') + ' un · Motivo: ' + tarefa.recebimento.motivo, proprio: false, ref: tarefa.id, refType: 'recebimento' });
      }
      fecharModal();
      auditLog('Protótipo: ' + (recontagem ? 'recontagem' : 'conferência') + ' local registrada para ' + tarefa.t + (recebido === esperado ? ' sem divergência' : ' com divergência de ' + (recebido - esperado) + ' un'));
      draw();
      toast(recebido === esperado ? 'Contagem registrada localmente; entrada de estoque não confirmada.' : (recontagem ? 'Divergência encaminhada ao supervisor; estoque não alterado.' : 'Divergência registrada; recontagem necessária.'));
    }

    function registrarAval() {
      var c = S.conf;
      S.avais.unshift({
        ped: c.ped,
        rep: c.rep,
        dec: c.dec,
        evi: c.evi,
        data: 'Agora'
      });
      auditLog('Conferente registrou aval do pedido ' + c.ped + ': ' + c.dec + ' (' + c.evi + ')');
      toast('Aval formal registrado na trilha.');
      draw();
    }

    // --- MODAIS INTERATIVOS ---
    function fecharModal() {
      document.getElementById('modal-container').innerHTML = '';
    }

    function abrirModalScanner() {
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet">'
        + '  <div class="modal-head"><h3>Leitor de Código / QR</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <div class="note">Simule a leitura ótica apontando para códigos de barras ou endereços de gôndola:</div>'
        + '  <div class="grid">'
        + '    <button class="btn c" onclick="simularLeitura(\'SKU-002 (Fita 48mm)\')">Código SKU-002</button>'
        + '    <button class="btn c" onclick="simularLeitura(\'Endereço A-01-02\')">Gôndola A-01-02</button>'
        + '    <button class="btn c" onclick="simularLeitura(\'Palete RC-102\')">Palete RC-102</button>'
        + '    <button class="btn c" onclick="simularLeitura(\'Pedido PD-311\')">Pedido PD-311</button>'
        + '  </div>'
        + '  <input id="custom_code" placeholder="Ou digite o código manualmente..." style="min-height:44px;border:1px solid var(--border-dark);border-radius:10px;padding:0 12px">'
        + '  <button class="btn o w" onclick="simularLeitura(document.getElementById(\'custom_code\').value || \'CÓDIGO-LIDO-OK\')">Validar Código</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function simularLeitura(codigo) {
      fecharModal();
      auditLog('Operador efetuou leitura de código: ' + codigo);
      toast('Código lido: ' + codigo);
    }

    function abrirModalMoverItem() {
      var optsProds = S.produtos.map(function(p){ return '<option value="'+escapeHtml(p.id)+'">'+escapeHtml(p.nome)+' (Estoque: '+escapeHtml(p.q)+' em '+escapeHtml(p.loc)+')</option>'; }).join('');
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Movimentação Interna</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <label>Produto a movimentar<select id="mov_prod">' + escapeHtml(optsProds) + '</select></label>'
        + '  <label>Quantidade<input type="number" id="mov_qtd" value="10" min="1"></label>'
        + '  <label>Endereço de Destino<input id="mov_dest" value="B-03-02" placeholder="Ex: B-01-04"></label>'
        + '  <button class="btn o w" onclick="executarMovimentacao()">Confirmar Movimentação</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function executarMovimentacao() {
      var prodId = parseInt(document.getElementById('mov_prod').value);
      var qtd = parseInt(document.getElementById('mov_qtd').value) || 1;
      var dest = document.getElementById('mov_dest').value || 'A-01-01';
      var prod = S.produtos.find(function(p){ return p.id === prodId; });
      if (prod) {
        var antiga = prod.loc;
        prod.loc = dest;
        fecharModal();
        auditLog('Operador moveu ' + qtd + ' un de "' + prod.nome + '" de ' + antiga + ' para ' + dest);
        toast('Item movimentado para ' + dest);
        draw();
      }
    }

    function abrirModalBloqueio() {
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Solicitar Bloqueio de Lote</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <label>Identificação do Lote / SKU<input id="blq_lote" value="L-4091" placeholder="Ex: L-4091"></label>'
        + '  <label>Motivo da Restrição<select id="blq_motivo"><option>Avaria física na embalagem</option><option>Divergência de validade</option><option>Suspeita de contaminação/vício</option></select></label>'
        + '  <button class="btn danger w" onclick="confirmarBloqueio()">Enviar para Aval do Supervisor</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function confirmarBloqueio() {
      var lote = document.getElementById('blq_lote').value || 'LOTE-X';
      var mot = document.getElementById('blq_motivo').value;
      S.aprov.unshift({
        id: Date.now(),
        t: 'Bloqueio do lote ' + lote + ' · ' + mot,
        q: 'Solicitado por Operador (Chão de Fábrica)',
        proprio: false,
        ref: lote
      });
      fecharModal();
      auditLog('Operador solicitou bloqueio de lote ' + lote + ' (' + mot + ')');
      toast('Solicitação encaminhada ao Supervisor.');
      draw();
    }

    function abrirModalOcorrencia() {
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Registrar Ocorrência</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <label>Tipo de Ocorrência<select id="oco_tipo"><option>Doca obstruída</option><option>Produto sem etiqueta / código ilegível</option><option>Falta de espaço no porta-paletes</option></select></label>'
        + '  <label>Observação adicional<input id="oco_obs" placeholder="Detalhes da ocorrência..."></label>'
        + '  <button class="btn o w" onclick="fecharModal();auditLog(\'Ocorrência registrada: \' + document.getElementById(\'oco_tipo\').value);toast(\'Ocorrência gravada na auditoria.\')">Registrar</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function abrirModalArmazens() {
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet">'
        + '  <div class="modal-head"><h3>Armazéns & Endereços</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <div class="note">Estrutura de endereçamento do armazém de Betim/Contagem:</div>'
        + '  <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px">'
        + '    <div><b>Rua A:</b> Porta-paletes · 4 níveis · 80% ocupação</div>'
        + '    <div><b>Rua B:</b> Estocagem leve e caixaria · 65% ocupação</div>'
        + '    <div><b>Rua C:</b> Produtos pesados e paletes fechados</div>'
        + '    <div><b>Docas 01 a 04:</b> Área de recebimento e expedição</div>'
        + '  </div>'
        + '  <button class="btn w" onclick="fecharModal()">Fechar</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function abrirModalNovoProduto() {
      var depositanteOptions = DEPS.map(function(d, i) {
        return '<option value="' + i + '"' + (i === S.dep ? ' selected' : '') + '>' + escapeHtml(d) + '</option>';
      }).join('');
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Novo Produto</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <div class="note">Cadastro fictício local para ' + escapeHtml(DEPS[S.dep]) + '. Não cria produto operacional na API.</div>'
        + '  <label>Depositante<select id="np_depositante" required>' + depositanteOptions + '</select></label>'
        + '  <label>SKU<input id="np_sku" maxlength="64" required placeholder="Ex.: DEMO-SKU-008"></label>'
        + '  <label>Nome do Produto<input id="np_nome" maxlength="255" required placeholder="Ex.: DEMO - Bobina plástica"></label>'
        + '  <label>Marca / Fabricante<input id="np_marca" placeholder="Ex: Tigre"></label>'
        + '  <fieldset><legend>Rastreabilidade (dados de demonstração)</legend>'
        + '    <div class="note">Lote obrigatório por padrão; exceção exige justificativa e aprovação de supervisor.</div>'
        + '    <label class="check-row"><input type="checkbox" id="np_validade"> Controla validade</label>'
        + '    <label class="check-row"><input type="checkbox" id="np_serie"> Controla número de série</label>'
        + '  </fieldset>'
        + '  <div class="grid">'
        + '    <label>Saldo demo local<input type="number" id="np_qtd" value="0" min="0" step="0.001"></label>'
        + '    <label>Estoque Mínimo<input type="number" id="np_min" value="15"></label>'
        + '  </div>'
        + '  <div class="grid">'
        + '    <label>Unidade<select id="np_u"><option>UN</option><option>CX</option><option>RL</option><option>KG</option></select></label>'
        + '    <label>Endereço<input id="np_loc" value="A-03-01"></label>'
        + '  </div>'
        + '  <button class="btn o w" onclick="salvarNovoProduto()">Salvar Produto</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function salvarNovoProduto() {
      var nome = document.getElementById('np_nome').value.trim();
      var sku = document.getElementById('np_sku').value.trim();
      var quantidadeTexto = document.getElementById('np_qtd').value;
      var quantidade = Number(quantidadeTexto);
      var depositanteIndex = Number(document.getElementById('np_depositante').value);
      var depositante = DEPS[depositanteIndex];
      var controlaSerie = document.getElementById('np_serie').checked;
      if (!nome || !sku) return toast('Informe SKU e nome do produto.');
      if (!depositante) return toast('Selecione um depositante válido.');
      if (!quantidadeTexto.trim() || !Number.isFinite(quantidade) || quantidade < 0) return toast('Informe um saldo de demonstração válido.');
      if (S.produtos.some(function(p) { return p.sku && (p.depositante || DEPS[0]) === depositante && p.sku.toLocaleLowerCase('pt-BR') === sku.toLocaleLowerCase('pt-BR'); })) {
        document.getElementById('np_sku').focus();
        return toast('Esse SKU já está cadastrado nesta demonstração.');
      }
      var novo = {
        id: Date.now(),
        sku: sku,
        depositante: depositante,
        nome: nome,
        marca: document.getElementById('np_marca').value || 'Genérica',
        preco_custo: 10.00,
        preco_venda: 18.00,
        q: quantidade,
        min: parseInt(document.getElementById('np_min').value) || 1,
        u: document.getElementById('np_u').value,
        peso_kg: 0.500,
        ativo: true,
        loc: document.getElementById('np_loc').value || 'DOCA',
        controla_lote: true,
        controla_validade: document.getElementById('np_validade').checked,
        controla_serie: controlaSerie
      };
      S.produtos.unshift(novo);
      fecharModal();
      auditLog('Administrador cadastrou o produto "' + novo.nome + '"');
      toast('Produto cadastrado com sucesso!');
      draw();
    }

    function abrirModalEditarProduto(id) {
      var prod = S.produtos.find(function(p){ return p.id === id; });
      if (!prod) return;
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Editar Produto: ' + escapeHtml(prod.nome) + '</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <label>Saldo Físico em Estoque<input type="number" id="ep_qtd" value="' + escapeHtml(prod.q) + '"></label>'
        + '  <label>Estoque Mínimo<input type="number" id="ep_min" value="' + escapeHtml(prod.min) + '"></label>'
        + '  <label>Endereço WMS<input id="ep_loc" value="' + escapeHtml(prod.loc || 'DOCA') + '"></label>'
        + '  <button class="btn o w" onclick="salvarEdicaoProduto(' + escapeHtml(prod.id) + ')">Salvar Alterações</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function salvarEdicaoProduto(id) {
      var prod = S.produtos.find(function(p){ return p.id === id; });
      if (prod) {
        prod.q = parseInt(document.getElementById('ep_qtd').value) || 0;
        prod.min = parseInt(document.getElementById('ep_min').value) || 1;
        prod.loc = document.getElementById('ep_loc').value || 'DOCA';
        fecharModal();
        auditLog('Administrador atualizou saldo/endereço do produto "' + prod.nome + '"');
        toast('Produto atualizado com sucesso!');
        draw();
      }
    }

    function abrirModalNovoUsuario() {
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Novo Usuário</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <label>Nome do Colaborador<input id="nu_nome" placeholder="Ex: Lucas Pereira"></label>'
        + '  <label>Perfil de Acesso<select id="nu_perfil"><option>Operador</option><option>Supervisor</option><option>Conferente</option><option>Auditor</option></select></label>'
        + '  <button class="btn o w" onclick="salvarNovoUsuario()">Cadastrar Usuário</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function salvarNovoUsuario() {
      var nome = document.getElementById('nu_nome').value;
      if (!nome) return toast('Informe o nome do colaborador.');
      var perfil = document.getElementById('nu_perfil').value;
      S.users.push({ id: Date.now(), n: nome, p: perfil, a: true });
      fecharModal();
      auditLog('Administrador adicionou usuário "' + nome + '" com perfil ' + perfil);
      toast('Usuário cadastrado com sucesso!');
      draw();
    }

    function abrirModalNovaTarefa() {
      var html = '<div class="modal-backdrop" onclick="if(event.target===this)fecharModal()">'
        + '<div class="modal-sheet frm">'
        + '  <div class="modal-head"><h3>Nova Tarefa de Turno</h3><button class="close-btn" onclick="fecharModal()">✕</button></div>'
        + '  <label>Descrição da Tarefa<input id="nt_desc" placeholder="Ex: Separar pedido PD-315"></label>'
        + '  <label>Tipo de Operação<select id="nt_tipo"><option>Picking</option><option>Recebimento</option><option>Armazenagem</option><option>Expedição</option><option>Inventário</option></select></label>'
        + '  <button class="btn o w" onclick="salvarNovaTarefa()">Criar Tarefa</button>'
        + '</div></div>';
      document.getElementById('modal-container').innerHTML = html;
    }

    function salvarNovaTarefa() {
      var desc = document.getElementById('nt_desc').value;
      if (!desc) return toast('Informe a descrição da tarefa.');
      var tipo = document.getElementById('nt_tipo').value;
      S.tarefas.unshift({ id: Date.now(), t: desc, o: null, tipo: tipo, status: 'Aberto' });
      fecharModal();
      auditLog('Supervisor criou tarefa: ' + desc);
      toast('Tarefa incluída na fila do turno!');
      draw();
    }

    // --- RENDERIZAÇÃO PRINCIPAL ---
    function draw() {
      var active = document.activeElement;
      var restoreSearch = active && active.id === 'produto-search-input';
      var selectionStart = restoreSearch ? active.selectionStart : null;
      var selectionEnd = restoreSearch ? active.selectionEnd : null;
      if (!S.perfil) {
        return login();
      }
      document.getElementById('app').className = 'app';
      var html = '';
      if (S.perfil === 'admin') html = renderAdmin();
      else if (S.perfil === 'sup') html = renderSupervisor();
      else if (S.perfil === 'op') html = renderOperador();
      else if (S.perfil === 'conf') html = renderConferente();
      else if (S.perfil === 'aud') html = renderAuditor();

      html += renderNav();
      $(html);
      if (restoreSearch) {
        var searchInput = document.getElementById('produto-search-input');
        if (searchInput) {
          searchInput.focus();
          searchInput.setSelectionRange(selectionStart, selectionEnd);
        }
      }
    }

    // Inicialização
    draw();
