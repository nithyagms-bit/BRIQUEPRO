/* =============================================
   BRIQUE PRO — app.js
   Lógica completa: Supabase + UI + Gráficos
   ============================================= */

// ============ CONFIGURAÇÃO SUPABASE ============
const SUPABASE_URL_KEY = 'brique_supabase_url';
const SUPABASE_KEY_KEY = 'brique_supabase_key';

let supabase = null;
let produtos = [];   // compras
let vendas   = [];   // vendas

let chartVendasMes       = null;
let chartLucroCategoria  = null;
let chartReceitaCusto    = null;
let chartQtdCategoria    = null;
let chartLucroCategoria2 = null;
let chartVendasQtd       = null;

// ============ INIT ============
window.addEventListener('DOMContentLoaded', async () => {
  const url = localStorage.getItem(SUPABASE_URL_KEY);
  const key = localStorage.getItem(SUPABASE_KEY_KEY);

  if (!url || !key) {
    mostrarConfigScreen();
    return;
  }

  await conectarSupabase(url, key);
});

async function conectarSupabase(url, key) {
  try {
    mostrarLoading(true);
    supabase = window.supabase.createClient(url, key);
    // Testa conexão
    const { error } = await supabase.from('produtos').select('id').limit(1);
    if (error && error.code !== 'PGRST116') throw error;

    localStorage.setItem(SUPABASE_URL_KEY, url);
    localStorage.setItem(SUPABASE_KEY_KEY, key);

    document.getElementById('config-screen').style.display = 'none';
    await carregarDados();
    iniciarUI();
    mostrarLoading(false);
  } catch (e) {
    mostrarLoading(false);
    mostrarToast('Erro ao conectar: ' + (e.message || e), 'error');
    mostrarConfigScreen();
  }
}

function mostrarConfigScreen() {
  document.getElementById('config-screen').style.display = 'flex';
  mostrarLoading(false);
}

async function salvarConfig() {
  const url = document.getElementById('cfg-url').value.trim();
  const key = document.getElementById('cfg-key').value.trim();
  if (!url || !key) { alert('Preencha URL e Key!'); return; }
  await conectarSupabase(url, key);
}

// ============ CARREGAR DADOS ============
async function carregarDados() {
  const [{ data: p }, { data: v }] = await Promise.all([
    supabase.from('produtos').select('*').order('created_at', { ascending: false }),
    supabase.from('vendas').select('*').order('created_at', { ascending: false }),
  ]);
  produtos = p || [];
  vendas   = v || [];
}

// ============ UI INIT ============
function iniciarUI() {
  // Navegação
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      const page = item.dataset.page;
      navegarPara(page);
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      // Fechar sidebar mobile
      document.getElementById('sidebar').classList.remove('open');
    });
  });

  // Data no dashboard
  const now = new Date();
  document.getElementById('dashboard-date').textContent =
    now.toLocaleDateString('pt-BR', { weekday:'long', day:'numeric', month:'long', year:'numeric' });

  // Renderiza tudo
  renderizarTudo();

  // Datas padrão
  document.getElementById('c-data').value = hoje();
  document.getElementById('v-data').value = hoje();
}

function navegarPara(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');

  if (page === 'dashboard')  renderizarDashboard();
  if (page === 'compras')    renderizarTabCompras();
  if (page === 'vendas')     renderizarTabVendas();
  if (page === 'estoque')    renderizarEstoque();
  if (page === 'tabela')     renderizarTabela();
  if (page === 'graficos')   renderizarGraficos();
}

function renderizarTudo() {
  renderizarDashboard();
  renderizarTabCompras();
  renderizarTabVendas();
  renderizarEstoque();
  renderizarTabela();
}

// ============ HELPERS ============
const hoje = () => new Date().toISOString().slice(0, 10);
const brl  = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const fd   = d => { if (!d) return '—'; const [y,m,dia] = d.split('-'); return `${dia}/${m}/${y}`; };

function custoTotal(p) {
  return (parseFloat(p.valor_pago) || 0) +
         (parseFloat(p.custo_busca) || 0) +
         (parseFloat(p.custo_reparo) || 0);
}

function lucroProduto(p) {
  const v = vendas.find(v => v.produto_id === p.id);
  if (!v) return null;
  const receita = (parseFloat(v.valor_venda) || 0) + (parseFloat(v.taxa_entrega) || 0);
  const custo   = custoTotal(p) + (parseFloat(v.custo_entrega) || 0);
  return receita - custo;
}

function diasParaVender(p) {
  const v = vendas.find(v => v.produto_id === p.id);
  if (!v || !p.data_compra || !v.data_venda) return null;
  const dc = new Date(p.data_compra);
  const dv = new Date(v.data_venda);
  return Math.round((dv - dc) / (1000 * 60 * 60 * 24));
}

function semanaAtual() {
  const now = new Date();
  const inicio = new Date(now);
  inicio.setDate(now.getDate() - now.getDay());
  inicio.setHours(0,0,0,0);
  return inicio;
}

// ============ DASHBOARD ============
function renderizarDashboard() {
  const vendidos = produtos.filter(p => p.status === 'vendido');
  const disponiveis = produtos.filter(p => p.status === 'disponivel');

  // Lucro total
  const lucroTotal = vendidos.reduce((s, p) => s + (lucroProduto(p) || 0), 0);
  document.getElementById('kpi-lucro').textContent = brl(lucroTotal);
  document.getElementById('kpi-lucro-sub').textContent = `${vendidos.length} vendas realizadas`;

  // Semana
  const inicioSemana = semanaAtual();
  const vendasSemana = vendas.filter(v => {
    const dv = new Date(v.data_venda);
    return dv >= inicioSemana;
  });
  const totalSemana = vendasSemana.reduce((s, v) => s + (parseFloat(v.valor_venda) || 0), 0);
  document.getElementById('kpi-semana').textContent = brl(totalSemana);
  document.getElementById('kpi-semana-sub').textContent = `${vendasSemana.length} venda(s)`;

  // Mês
  const mesAtual = new Date().toISOString().slice(0, 7);
  const vendasMes = vendas.filter(v => v.data_venda && v.data_venda.startsWith(mesAtual));
  const totalMes = vendasMes.reduce((s, v) => s + (parseFloat(v.valor_venda) || 0), 0);
  document.getElementById('kpi-mes').textContent = brl(totalMes);
  document.getElementById('kpi-mes-sub').textContent = `${vendasMes.length} venda(s)`;

  // Total vendas / Ticket médio
  document.getElementById('kpi-total-vendas').textContent = vendas.length;
  const ticket = vendas.length > 0
    ? vendas.reduce((s, v) => s + (parseFloat(v.valor_venda) || 0), 0) / vendas.length
    : 0;
  document.getElementById('kpi-ticket').textContent = `Ticket médio: ${brl(ticket)}`;

  // Estoque
  const investido = disponiveis.reduce((s, p) => s + custoTotal(p), 0);
  document.getElementById('kpi-estoque').textContent = disponiveis.length;
  document.getElementById('kpi-estoque-val').textContent = `${brl(investido)} investidos`;

  // Tempo médio venda
  const tempos = vendidos.map(p => diasParaVender(p)).filter(d => d !== null);
  const tempoMedio = tempos.length > 0 ? Math.round(tempos.reduce((a,b) => a+b, 0) / tempos.length) : 0;
  document.getElementById('kpi-tempo').textContent = `${tempoMedio} dias`;

  // Últimas vendas
  const recentes = [...vendas].sort((a,b) => new Date(b.data_venda) - new Date(a.data_venda)).slice(0, 6);
  const listaEl = document.getElementById('lista-recentes');
  if (!recentes.length) {
    listaEl.innerHTML = '<p style="color:var(--gray-400);font-size:13px">Nenhuma venda ainda</p>';
  } else {
    listaEl.innerHTML = recentes.map(v => {
      const p = produtos.find(p => p.id === v.produto_id);
      const lucro = p ? lucroProduto(p) : 0;
      return `<div class="recente-item">
        <div>
          <div class="recente-nome">${p ? p.nome : '—'}</div>
          <div class="recente-meta">${fd(v.data_venda)} · ${p ? p.categoria : ''}</div>
        </div>
        <div style="text-align:right">
          <div class="mono" style="font-weight:700">${brl(v.valor_venda)}</div>
          <div class="recente-lucro ${lucro >= 0 ? 'lucro-pos' : 'lucro-neg'}">${brl(lucro)}</div>
        </div>
      </div>`;
    }).join('');
  }

  // Charts dashboard
  renderizarChartVendasMes();
  renderizarChartLucroCategoria();
}

// ============ GRÁFICOS ============
function renderizarChartVendasMes() {
  const meses = {};
  vendas.forEach(v => {
    if (!v.data_venda) return;
    const m = v.data_venda.slice(0, 7);
    meses[m] = (meses[m] || 0) + (parseFloat(v.valor_venda) || 0);
  });
  const labels = Object.keys(meses).sort().slice(-6);
  const data   = labels.map(m => meses[m]);
  const ctx = document.getElementById('chartVendasMes');
  if (!ctx) return;
  if (chartVendasMes) chartVendasMes.destroy();
  chartVendasMes = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels.map(l => { const [y,m]=l.split('-'); return ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][+m-1]+'/'+y.slice(2); }),
      datasets: [{ label: 'Vendas (R$)', data, backgroundColor: '#22c55e', borderRadius: 6 }]
    },
    options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
  });
}

function renderizarChartLucroCategoria() {
  const cats = {};
  produtos.filter(p => p.status === 'vendido').forEach(p => {
    const l = lucroProduto(p) || 0;
    cats[p.categoria] = (cats[p.categoria] || 0) + l;
  });
  const labels = Object.keys(cats);
  const data   = labels.map(c => cats[c]);
  const ctx = document.getElementById('chartLucroCategoria');
  if (!ctx) return;
  if (chartLucroCategoria) chartLucroCategoria.destroy();
  const colors = ['#22c55e','#3b82f6','#8b5cf6','#f59e0b','#ef4444','#14b8a6','#f97316','#ec4899'];
  chartLucroCategoria = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors.slice(0, labels.length), borderWidth: 0 }] },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });
}

function renderizarGraficos() {
  // Receita x Custo x Lucro por mês
  const mesesData = {};
  vendas.forEach(v => {
    if (!v.data_venda) return;
    const m = v.data_venda.slice(0, 7);
    const p = produtos.find(p => p.id === v.produto_id);
    if (!mesesData[m]) mesesData[m] = { receita: 0, custo: 0, lucro: 0 };
    const receita = (parseFloat(v.valor_venda)||0) + (parseFloat(v.taxa_entrega)||0);
    const custo   = p ? custoTotal(p) + (parseFloat(v.custo_entrega)||0) : 0;
    mesesData[m].receita += receita;
    mesesData[m].custo   += custo;
    mesesData[m].lucro   += receita - custo;
  });
  const mLabels = Object.keys(mesesData).sort().slice(-8);
  const nomeMes = l => { const [y,m]=l.split('-'); return ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][+m-1]+'/'+y.slice(2); };

  const ctx1 = document.getElementById('chartReceitaCusto');
  if (ctx1) {
    if (chartReceitaCusto) chartReceitaCusto.destroy();
    chartReceitaCusto = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: mLabels.map(nomeMes),
        datasets: [
          { label: 'Receita', data: mLabels.map(m => mesesData[m].receita), backgroundColor: '#3b82f6', borderRadius: 4 },
          { label: 'Custo',   data: mLabels.map(m => mesesData[m].custo),   backgroundColor: '#ef4444', borderRadius: 4 },
          { label: 'Lucro',   data: mLabels.map(m => mesesData[m].lucro),   backgroundColor: '#22c55e', borderRadius: 4 },
        ]
      },
      options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
  }

  // Quantidade por categoria
  const catQtd = {};
  produtos.forEach(p => { catQtd[p.categoria] = (catQtd[p.categoria] || 0) + 1; });
  const ctx2 = document.getElementById('chartQtdCategoria');
  if (ctx2) {
    if (chartQtdCategoria) chartQtdCategoria.destroy();
    const cLabels = Object.keys(catQtd);
    const colors = ['#22c55e','#3b82f6','#8b5cf6','#f59e0b','#ef4444','#14b8a6','#f97316','#ec4899'];
    chartQtdCategoria = new Chart(ctx2, {
      type: 'pie',
      data: { labels: cLabels, datasets: [{ data: cLabels.map(c => catQtd[c]), backgroundColor: colors.slice(0,cLabels.length), borderWidth:0 }] },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
    });
  }

  // Lucro por categoria
  const catLucro = {};
  produtos.filter(p => p.status==='vendido').forEach(p => {
    const l = lucroProduto(p)||0;
    catLucro[p.categoria] = (catLucro[p.categoria]||0)+l;
  });
  const ctx3 = document.getElementById('chartLucroCategoria2');
  if (ctx3) {
    if (chartLucroCategoria2) chartLucroCategoria2.destroy();
    const cLabels = Object.keys(catLucro);
    chartLucroCategoria2 = new Chart(ctx3, {
      type: 'bar',
      data: {
        labels: cLabels,
        datasets: [{ label: 'Lucro (R$)', data: cLabels.map(c => catLucro[c]),
          backgroundColor: cLabels.map(c => catLucro[c] >= 0 ? '#22c55e' : '#ef4444'), borderRadius: 6 }]
      },
      options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });
  }

  // Vendas por mês (quantidade)
  const mQtd = {};
  vendas.forEach(v => {
    if (!v.data_venda) return;
    const m = v.data_venda.slice(0,7);
    mQtd[m] = (mQtd[m]||0)+1;
  });
  const mQLabels = Object.keys(mQtd).sort().slice(-8);
  const ctx4 = document.getElementById('chartVendasQtd');
  if (ctx4) {
    if (chartVendasQtd) chartVendasQtd.destroy();
    chartVendasQtd = new Chart(ctx4, {
      type: 'line',
      data: {
        labels: mQLabels.map(nomeMes),
        datasets: [{ label: 'Vendas', data: mQLabels.map(m => mQtd[m]),
          borderColor: '#16a34a', backgroundColor: 'rgba(22,163,74,.1)',
          borderWidth: 2, fill: true, tension: 0.3, pointRadius: 5 }]
      },
      options: { responsive: true, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
  }
}

// ============ TABELA COMPRAS ============
function renderizarTabCompras() {
  const tbody = document.getElementById('tbody-compras');
  const empty = document.getElementById('empty-compras');
  const tbl   = document.getElementById('tbl-compras');
  if (!produtos.length) {
    tbl.style.display = 'none'; empty.style.display = 'block'; return;
  }
  tbl.style.display = ''; empty.style.display = 'none';
  tbody.innerHTML = produtos.map(p => {
    const ct = custoTotal(p);
    return `<tr>
      <td><strong>${escHtml(p.nome)}</strong></td>
      <td><span class="badge badge-cat">${escHtml(p.categoria)}</span></td>
      <td>${fd(p.data_compra)}</td>
      <td class="mono">${brl(p.valor_pago)}</td>
      <td class="mono">${brl(p.custo_busca)}</td>
      <td class="mono">${brl(p.custo_reparo)}</td>
      <td class="mono"><strong>${brl(ct)}</strong></td>
      <td><span class="badge badge-${p.status}">${p.status === 'disponivel' ? 'Disponível' : 'Vendido'}</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn-sm btn-edit" onclick="editarCompra('${p.id}')">✏️</button>
          <button class="btn-sm btn-delete" onclick="excluirProduto('${p.id}')">🗑️</button>
          ${p.status === 'disponivel' ? `<button class="btn-sm btn-vender" onclick="marcarVendidoRapido('${p.id}')">💰 Vender</button>` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');
}

// ============ TABELA VENDAS ============
function renderizarTabVendas() {
  const tbody = document.getElementById('tbody-vendas');
  const empty = document.getElementById('empty-vendas');
  const tbl   = document.getElementById('tbl-vendas');
  if (!vendas.length) {
    tbl.style.display = 'none'; empty.style.display = 'block'; return;
  }
  tbl.style.display = ''; empty.style.display = 'none';
  tbody.innerHTML = vendas.map(v => {
    const p = produtos.find(p => p.id === v.produto_id);
    const receita = (parseFloat(v.valor_venda)||0) + (parseFloat(v.taxa_entrega)||0);
    const custo   = p ? custoTotal(p) + (parseFloat(v.custo_entrega)||0) : 0;
    const lucro   = receita - custo;
    const dias    = p ? diasParaVender(p) : null;
    return `<tr>
      <td><strong>${escHtml(p ? p.nome : '—')}</strong></td>
      <td><span class="badge badge-cat">${p ? escHtml(p.categoria) : ''}</span></td>
      <td>${fd(v.data_venda)}</td>
      <td class="mono">${brl(v.valor_venda)}</td>
      <td class="mono">${brl(v.taxa_entrega)}</td>
      <td class="mono">${brl(v.custo_entrega)}</td>
      <td class="mono"><strong>${brl(receita)}</strong></td>
      <td class="mono ${lucro >= 0 ? 'green' : 'red'}">${brl(lucro)}</td>
      <td>${dias !== null ? dias + 'd' : '—'}</td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn-sm btn-edit" onclick="editarVenda('${v.id}')">✏️</button>
          <button class="btn-sm btn-delete" onclick="excluirVenda('${v.id}')">🗑️</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

// ============ ESTOQUE CARDS ============
function renderizarEstoque(filtrosCat = '', filtrosStatus = '') {
  const fc = filtrosCat   || document.getElementById('filtro-cat').value;
  const fs = filtrosStatus|| document.getElementById('filtro-status').value;

  let lista = [...produtos];
  if (fc) lista = lista.filter(p => p.categoria === fc);
  if (fs) lista = lista.filter(p => p.status === fs);

  const grid  = document.getElementById('estoque-grid');
  const empty = document.getElementById('empty-estoque');

  if (!lista.length) {
    grid.innerHTML = ''; empty.style.display = 'block'; return;
  }
  empty.style.display = 'none';

  grid.innerHTML = lista.map(p => {
    const ct   = custoTotal(p);
    const lucro = lucroProduto(p);
    const dias  = diasParaVender(p);
    const venda = vendas.find(v => v.produto_id === p.id);

    return `<div class="estoque-card ${p.status === 'vendido' ? 'vendido-card' : ''}">
      <div class="ec-header">
        <div class="ec-nome">${escHtml(p.nome)}</div>
        <span class="ec-cat">${escHtml(p.categoria)}</span>
      </div>
      <div class="ec-info">
        <span><span>📅 Compra</span><b>${fd(p.data_compra)}</b></span>
        <span><span>💸 Pago</span><b>${brl(p.valor_pago)}</b></span>
        ${p.custo_busca   ? `<span><span>🚗 Busca</span><b>${brl(p.custo_busca)}</b></span>` : ''}
        ${p.custo_reparo  ? `<span><span>🔧 Reparo</span><b>${brl(p.custo_reparo)}</b></span>` : ''}
      </div>
      <div class="ec-custo-total">
        <span>💰 Custo Total</span><span>${brl(ct)}</span>
      </div>
      ${p.status === 'vendido' && lucro !== null ? `
        <div class="ec-info">
          <span><span>🏷️ Venda</span><b>${brl(venda?.valor_venda)}</b></span>
          ${venda?.taxa_entrega ? `<span><span>🚚 Taxa</span><b>${brl(venda.taxa_entrega)}</b></span>` : ''}
          <span><span>📅 Vendido em</span><b>${fd(venda?.data_venda)}</b></span>
        </div>
        <div class="ec-lucro ${lucro < 0 ? 'neg' : ''}">
          <span>✨ Lucro</span><span>${brl(lucro)}</span>
        </div>
        ${dias !== null ? `<div class="ec-dias">⏱️ Vendido em <strong>${dias} dias</strong></div>` : ''}
      ` : ''}
      ${p.obs ? `<div class="item-obs" style="font-size:12px;color:var(--gray-500);margin-bottom:10px">📝 ${escHtml(p.obs)}</div>` : ''}
      <div class="ec-actions">
        <button class="btn-sm btn-edit" onclick="editarCompra('${p.id}')">✏️ Editar</button>
        <button class="btn-sm btn-delete" onclick="excluirProduto('${p.id}')">🗑️</button>
        ${p.status === 'disponivel' ? `<button class="btn-sm btn-vender" onclick="marcarVendidoRapido('${p.id}')">💰 Vender</button>` : ''}
        <span class="badge badge-${p.status}">${p.status === 'disponivel' ? 'Disponível' : 'Vendido'}</span>
      </div>
    </div>`;
  }).join('');
}

function filtrarEstoque() { renderizarEstoque(); }

// ============ TABELA COMPLETA ============
function renderizarTabela(filtros = {}) {
  const busca    = (filtros.busca    ?? document.getElementById('busca-tabela').value).toLowerCase();
  const fc       = filtros.cat       ?? document.getElementById('filtro-tabela-cat').value;
  const fs       = filtros.status    ?? document.getElementById('filtro-tabela-status').value;

  let lista = [...produtos];
  if (busca) lista = lista.filter(p => p.nome.toLowerCase().includes(busca));
  if (fc)    lista = lista.filter(p => p.categoria === fc);
  if (fs)    lista = lista.filter(p => p.status === fs);

  const tbody = document.getElementById('tbody-tabela');
  const empty = document.getElementById('empty-tabela');

  if (!lista.length) {
    tbody.innerHTML = ''; empty.style.display = 'block'; return;
  }
  empty.style.display = 'none';

  tbody.innerHTML = lista.map(p => {
    const ct    = custoTotal(p);
    const lucro = lucroProduto(p);
    const dias  = diasParaVender(p);
    const v     = vendas.find(v => v.produto_id === p.id);
    return `<tr>
      <td><strong>${escHtml(p.nome)}</strong></td>
      <td><span class="badge badge-cat">${escHtml(p.categoria)}</span></td>
      <td>${fd(p.data_compra)}</td>
      <td class="mono">${brl(ct)}</td>
      <td>${v ? fd(v.data_venda) : '—'}</td>
      <td class="mono">${v ? brl(v.valor_venda) : '—'}</td>
      <td class="mono ${lucro !== null ? (lucro >= 0 ? 'green' : 'red') : ''}">${lucro !== null ? brl(lucro) : '—'}</td>
      <td>${dias !== null ? dias + ' dias' : '—'}</td>
      <td><span class="badge badge-${p.status}">${p.status === 'disponivel' ? 'Disponível' : 'Vendido'}</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn-sm btn-edit" onclick="editarCompra('${p.id}')">✏️</button>
          <button class="btn-sm btn-delete" onclick="excluirProduto('${p.id}')">🗑️</button>
          ${p.status === 'disponivel' ? `<button class="btn-sm btn-vender" onclick="marcarVendidoRapido('${p.id}')">💰</button>` : ''}
        </div>
      </td>
    </tr>`;
  }).join('');
}

function filtrarTabela() { renderizarTabela(); }

// ============ MODAL COMPRA ============
let modoEdicaoCompra = false;

function abrirModalCompra() {
  modoEdicaoCompra = false;
  document.getElementById('compra-id').value = '';
  document.getElementById('modal-compra-titulo').textContent = '🛒 Nova Compra';
  document.getElementById('c-nome').value = '';
  document.getElementById('c-cat').value  = '';
  document.getElementById('c-data').value = hoje();
  document.getElementById('c-valor').value = '';
  document.getElementById('c-obs').value   = '';
  document.getElementById('c-busca').value  = '';
  document.getElementById('c-reparo').value = '';
  document.getElementById('c-reparo-desc').value = '';
  calcularCustoTotal();
  modalTab('compra', 'item', document.querySelector('#modal-compra .modal-tab'));
  document.getElementById('modal-compra').classList.add('active');
}

function editarCompra(id) {
  const p = produtos.find(p => p.id === id);
  if (!p) return;
  modoEdicaoCompra = true;
  document.getElementById('compra-id').value = id;
  document.getElementById('modal-compra-titulo').textContent = '✏️ Editar Compra';
  document.getElementById('c-nome').value  = p.nome || '';
  document.getElementById('c-cat').value   = p.categoria || '';
  document.getElementById('c-data').value  = p.data_compra || '';
  document.getElementById('c-valor').value = p.valor_pago || '';
  document.getElementById('c-obs').value   = p.obs || '';
  document.getElementById('c-busca').value  = p.custo_busca || '';
  document.getElementById('c-reparo').value = p.custo_reparo || '';
  document.getElementById('c-reparo-desc').value = p.reparo_desc || '';
  calcularCustoTotal();
  modalTab('compra', 'item', document.querySelector('#modal-compra .modal-tab'));
  document.getElementById('modal-compra').classList.add('active');
}

async function salvarCompra() {
  const nome = document.getElementById('c-nome').value.trim();
  const cat  = document.getElementById('c-cat').value;
  const data = document.getElementById('c-data').value;
  const val  = parseFloat(document.getElementById('c-valor').value) || 0;

  if (!nome || !cat || !data) { mostrarToast('Preencha nome, categoria e data!', 'error'); return; }

  mostrarLoading(true);
  const payload = {
    nome,
    categoria:    cat,
    data_compra:  data,
    valor_pago:   val,
    custo_busca:  parseFloat(document.getElementById('c-busca').value)  || 0,
    custo_reparo: parseFloat(document.getElementById('c-reparo').value) || 0,
    reparo_desc:  document.getElementById('c-reparo-desc').value.trim(),
    obs:          document.getElementById('c-obs').value.trim(),
    status:       'disponivel',
  };

  const id = document.getElementById('compra-id').value;
  let error;
  if (id) {
    ({ error } = await supabase.from('produtos').update(payload).eq('id', id));
  } else {
    ({ error } = await supabase.from('produtos').insert(payload));
  }

  mostrarLoading(false);
  if (error) { mostrarToast('Erro: ' + error.message, 'error'); return; }

  await carregarDados();
  renderizarTudo();
  fecharModal('modal-compra');
  mostrarToast(id ? 'Compra atualizada! ✅' : 'Compra registrada! 🛒', 'success');
}

function calcularCustoTotal() {
  const v = parseFloat(document.getElementById('c-valor').value)  || 0;
  const b = parseFloat(document.getElementById('c-busca').value)  || 0;
  const r = parseFloat(document.getElementById('c-reparo').value) || 0;
  document.getElementById('cr-produto').textContent = brl(v);
  document.getElementById('cr-busca').textContent   = brl(b);
  document.getElementById('cr-reparo').textContent  = brl(r);
  document.getElementById('cr-total').textContent   = brl(v + b + r);
}

async function excluirProduto(id) {
  const p = produtos.find(p => p.id === id);
  if (!confirm(`Excluir "${p?.nome}"? Esta ação não pode ser desfeita.`)) return;
  mostrarLoading(true);
  // Excluir venda associada se houver
  const v = vendas.find(v => v.produto_id === id);
  if (v) await supabase.from('vendas').delete().eq('id', v.id);
  const { error } = await supabase.from('produtos').delete().eq('id', id);
  mostrarLoading(false);
  if (error) { mostrarToast('Erro: ' + error.message, 'error'); return; }
  await carregarDados();
  renderizarTudo();
  mostrarToast('Produto excluído! 🗑️', 'success');
}

// ============ MODAL VENDA ============
let entregaAtiva = false;
let modoEdicaoVenda = false;

function abrirModalVenda() {
  modoEdicaoVenda = false;
  document.getElementById('venda-id').value = '';
  document.getElementById('modal-venda-titulo').textContent = '💰 Nova Venda';
  document.getElementById('v-busca').value = '';
  document.getElementById('v-produto-id').value = '';
  document.getElementById('v-produto-selecionado').style.display = 'none';
  document.getElementById('v-data').value = hoje();
  document.getElementById('v-valor').value = '';
  document.getElementById('v-taxa').value  = '';
  document.getElementById('v-custo-entrega').value = '';
  document.getElementById('v-entregador').value = '';
  document.getElementById('v-obs').value   = '';
  document.getElementById('venda-resumo').style.display = 'none';
  toggleEntrega(false);
  document.getElementById('modal-venda').classList.add('active');
}

function editarVenda(id) {
  const v = vendas.find(v => v.id === id);
  if (!v) return;
  const p = produtos.find(p => p.id === v.produto_id);
  modoEdicaoVenda = true;
  document.getElementById('venda-id').value  = id;
  document.getElementById('modal-venda-titulo').textContent = '✏️ Editar Venda';
  document.getElementById('v-busca').value   = '';
  document.getElementById('v-produto-id').value = v.produto_id;

  if (p) {
    document.getElementById('v-produto-selecionado').style.display = 'block';
    document.getElementById('v-ps-nome').textContent = p.nome;
    document.getElementById('v-ps-info').textContent = `Categoria: ${p.categoria} · Custo total: ${brl(custoTotal(p))}`;
  }

  document.getElementById('v-data').value  = v.data_venda || '';
  document.getElementById('v-valor').value = v.valor_venda || '';
  document.getElementById('v-taxa').value  = v.taxa_entrega || '';
  document.getElementById('v-custo-entrega').value = v.custo_entrega || '';
  document.getElementById('v-entregador').value = v.entregador || '';
  document.getElementById('v-obs').value   = v.obs || '';
  toggleEntrega(!!(v.taxa_entrega || v.custo_entrega));
  calcularLucroVenda();
  document.getElementById('modal-venda').classList.add('active');
}

function marcarVendidoRapido(id) {
  abrirModalVenda();
  const p = produtos.find(p => p.id === id);
  if (!p) return;
  document.getElementById('v-produto-id').value = id;
  document.getElementById('v-ps-nome').textContent = p.nome;
  document.getElementById('v-ps-info').textContent = `Categoria: ${p.categoria} · Custo total: ${brl(custoTotal(p))}`;
  document.getElementById('v-produto-selecionado').style.display = 'block';
  document.getElementById('v-busca').value = p.nome;
}

async function salvarVenda() {
  const produtoId = document.getElementById('v-produto-id').value;
  const data  = document.getElementById('v-data').value;
  const valor = parseFloat(document.getElementById('v-valor').value) || 0;

  if (!produtoId) { mostrarToast('Selecione um produto!', 'error'); return; }
  if (!data || !valor) { mostrarToast('Preencha data e valor da venda!', 'error'); return; }

  mostrarLoading(true);
  const payload = {
    produto_id:     produtoId,
    data_venda:     data,
    valor_venda:    valor,
    taxa_entrega:   parseFloat(document.getElementById('v-taxa').value)  || 0,
    custo_entrega:  parseFloat(document.getElementById('v-custo-entrega').value) || 0,
    entregador:     document.getElementById('v-entregador').value.trim(),
    obs:            document.getElementById('v-obs').value.trim(),
  };

  const id = document.getElementById('venda-id').value;
  let error;
  if (id) {
    ({ error } = await supabase.from('vendas').update(payload).eq('id', id));
  } else {
    ({ error } = await supabase.from('vendas').insert(payload));
    if (!error) {
      await supabase.from('produtos').update({ status: 'vendido' }).eq('id', produtoId);
    }
  }

  mostrarLoading(false);
  if (error) { mostrarToast('Erro: ' + error.message, 'error'); return; }

  await carregarDados();
  renderizarTudo();
  fecharModal('modal-venda');
  mostrarToast(id ? 'Venda atualizada! ✅' : 'Venda registrada! 💰', 'success');
}

async function excluirVenda(id) {
  if (!confirm('Excluir esta venda? O produto voltará para disponível.')) return;
  const v = vendas.find(v => v.id === id);
  mostrarLoading(true);
  await supabase.from('vendas').delete().eq('id', id);
  if (v) await supabase.from('produtos').update({ status: 'disponivel' }).eq('id', v.produto_id);
  mostrarLoading(false);
  await carregarDados();
  renderizarTudo();
  mostrarToast('Venda excluída! 🗑️', 'success');
}

function toggleEntrega(ativo) {
  entregaAtiva = ativo;
  document.getElementById('entrega-nao').classList.toggle('active', !ativo);
  document.getElementById('entrega-sim').classList.toggle('active', ativo);
  document.getElementById('entrega-campos').style.display = ativo ? 'block' : 'none';
  calcularLucroVenda();
}

function calcularLucroVenda() {
  const produtoId = document.getElementById('v-produto-id').value;
  const p = produtos.find(p => p.id === produtoId);
  const valor = parseFloat(document.getElementById('v-valor').value) || 0;
  const taxa  = parseFloat(document.getElementById('v-taxa').value)  || 0;
  const custoEnt = parseFloat(document.getElementById('v-custo-entrega').value) || 0;
  const custoProd = p ? custoTotal(p) : 0;

  const receita = valor + taxa;
  const custo   = custoProd + custoEnt;
  const lucro   = receita - custo;

  const resumo = document.getElementById('venda-resumo');
  if (valor || taxa) {
    resumo.style.display = 'block';
    document.getElementById('vr-venda').textContent = brl(valor);
    document.getElementById('vr-taxa').textContent  = brl(taxa);
    document.getElementById('vr-receita').textContent = brl(receita);
    document.getElementById('vr-custo-produto').textContent = brl(custoProd);
    document.getElementById('vr-custo-entrega').textContent = brl(custoEnt);
    document.getElementById('vr-lucro').textContent = brl(lucro);
    const lucroEl = document.getElementById('vr-lucro-linha');
    lucroEl.style.color = lucro >= 0 ? 'var(--green-600)' : 'var(--red)';
  } else {
    resumo.style.display = 'none';
  }
}

// ============ BUSCA PRODUTO NA VENDA ============
function filtrarProdutosVenda() {
  const busca = document.getElementById('v-busca').value.toLowerCase();
  const disponiveis = produtos.filter(p => p.status === 'disponivel' &&
    (p.nome.toLowerCase().includes(busca) || p.categoria.toLowerCase().includes(busca)));

  const dropdown = document.getElementById('dropdown-produtos');
  if (!busca && !disponiveis.length) { dropdown.classList.remove('open'); return; }

  if (!disponiveis.length) {
    dropdown.innerHTML = '<div class="dp-item"><div class="dp-item-info">Nenhum produto disponível encontrado</div></div>';
  } else {
    dropdown.innerHTML = disponiveis.map(p => `
      <div class="dp-item" onclick="selecionarProdutoVenda('${p.id}')">
        <div class="dp-item-nome">${escHtml(p.nome)}</div>
        <div class="dp-item-info">${escHtml(p.categoria)} · Custo total: ${brl(custoTotal(p))} · Comprado em ${fd(p.data_compra)}</div>
      </div>`).join('');
  }
  dropdown.classList.add('open');
}

function selecionarProdutoVenda(id) {
  const p = produtos.find(p => p.id === id);
  if (!p) return;
  document.getElementById('v-produto-id').value = id;
  document.getElementById('v-ps-nome').textContent = p.nome;
  document.getElementById('v-ps-info').textContent = `Categoria: ${p.categoria} · Custo total: ${brl(custoTotal(p))} · Comprado em ${fd(p.data_compra)}`;
  document.getElementById('v-produto-selecionado').style.display = 'block';
  document.getElementById('v-busca').value = '';
  document.getElementById('dropdown-produtos').classList.remove('open');
  calcularLucroVenda();
}

function limparProdutoVenda() {
  document.getElementById('v-produto-id').value = '';
  document.getElementById('v-produto-selecionado').style.display = 'none';
  document.getElementById('venda-resumo').style.display = 'none';
}

// Fechar dropdown ao clicar fora
document.addEventListener('click', e => {
  if (!e.target.closest('.campo-busca')) {
    document.getElementById('dropdown-produtos')?.classList.remove('open');
  }
});

// ============ MODAL UTILS ============
function modalTab(prefixo, aba, btn) {
  document.querySelectorAll(`#modal-${prefixo} .modal-tab`).forEach(t => t.classList.remove('active'));
  document.querySelectorAll(`#modal-${prefixo} .modal-tab-content`).forEach(c => c.style.display = 'none');
  if (btn) btn.classList.add('active');
  const el = document.getElementById(`${prefixo}-tab-${aba}`);
  if (el) el.style.display = 'block';
  if (prefixo === 'compra') calcularCustoTotal();
}

function fecharModal(id) {
  document.getElementById(id).classList.remove('active');
}
function fecharModalSe(e, id) {
  if (e.target.id === id) fecharModal(id);
}

// ============ EXPORTAR / IMPORTAR ============
function exportarDados() {
  const dados = { produtos, vendas, exportadoEm: new Date().toISOString() };
  const json  = JSON.stringify(dados, null, 2);
  const blob  = new Blob([json], { type: 'application/json' });
  const url   = URL.createObjectURL(blob);
  const a     = document.createElement('a');
  a.href = url;
  a.download = `brique-backup-${hoje()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  mostrarToast('Dados exportados! ⬆️', 'success');
}

async function importarDados(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const dados = JSON.parse(text);
    if (!dados.produtos || !dados.vendas) throw new Error('Formato inválido');

    if (!confirm(`Importar ${dados.produtos.length} produtos e ${dados.vendas.length} vendas? Os dados existentes serão mantidos.`)) return;

    mostrarLoading(true);
    // Upsert produtos
    if (dados.produtos.length) {
      const { error } = await supabase.from('produtos').upsert(dados.produtos, { onConflict: 'id' });
      if (error) throw error;
    }
    // Upsert vendas
    if (dados.vendas.length) {
      const { error } = await supabase.from('vendas').upsert(dados.vendas, { onConflict: 'id' });
      if (error) throw error;
    }
    await carregarDados();
    renderizarTudo();
    mostrarLoading(false);
    mostrarToast(`Importados! ${dados.produtos.length} produtos, ${dados.vendas.length} vendas`, 'success');
  } catch (e) {
    mostrarLoading(false);
    mostrarToast('Erro ao importar: ' + e.message, 'error');
  }
  event.target.value = '';
}

// ============ UI HELPERS ============
function mostrarLoading(ativo) {
  document.getElementById('loading').classList.toggle('active', ativo);
}

let toastTimeout;
function mostrarToast(msg, tipo = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show ' + tipo;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.remove('show'), 3000);
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}

function escHtml(str) {
  return String(str || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
