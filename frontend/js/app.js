const API_URL = window.location.origin.includes('localhost') ? 'http://localhost:3000' : window.location.origin;

let dadosGlobais = null;

// ========== GESTÃO SPA (Single Page Application) ==========
function navegar(paginaId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + paginaId).classList.add('active');

  // Carregar dados consoante a página
  if(paginaId === 'dashboard') carregarDashboard();
  if(paginaId === 'pavilhoes') carregarPavilhoes();
  if(paginaId === 'silos') carregarSilos(false);
  if(paginaId === 'estoque') carregarSilos(true);
  if(paginaId === 'alertas') carregarAlertas();
}

// ========== UTILITÁRIOS ==========
function atualizarRelogio() {
  const el = document.getElementById('clock');
  if (el) el.textContent = new Date().toLocaleTimeString('pt-BR');
}
setInterval(atualizarRelogio, 1000);
atualizarRelogio();

function setStatus(state, text) {
  const badge = document.getElementById('status-badge');
  const txt = document.getElementById('status-text');
  badge.className = 'status-badge ' + state;
  txt.textContent = text;
}

// Fechar Modais clicando fora
function fecharModais() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharModais(); });

// ============================================
// 1. DASHBOARD
// ============================================
async function carregarDashboard() {
  try {
    setStatus('loading', 'Sincronizando...');
    const res = await fetch(`${API_URL}/api/dashboard`);
    const json = await res.json();
    if(json.status === 'success') {
      const { totais, silos } = json.data;
      document.getElementById('dash-silos').textContent = totais.silos_total;
      document.getElementById('dash-animais').textContent = totais.animais_total.toLocaleString();
      document.getElementById('dash-racao').textContent = (totais.racao_total_kg / 1000).toFixed(1);
      document.getElementById('dash-alertas').textContent = totais.alertas_ativos;

      // Renderizar grid mini de silos prioritários (alerta ou vazio alertante)
      const grad = document.getElementById('dashboard-silos-grid');
      grad.innerHTML = silos.slice(0, 4).map(s => gerarCartaoSiloHTML(s, false)).join('');
      setStatus('', 'Online');
    }
  } catch (err) {
    setStatus('offline', 'Offline');
  }
}

// Gereção de Cartão de Silo (usado no Dashboard e Silos Page)
function gerarCartaoSiloHTML(silo, fullMode) {
  const perc = parseFloat(silo.percentual_preenchido);
  const fillClass = perc > 70 ? 'high' : perc > 40 ? 'medium' : 'low';
  
  return `
  <div class="silo-card">
    <div class="silo-header">
      <span class="silo-title"><i class="fas fa-warehouse"></i> Silo ${silo.numero}</span>
      <span class="alert-badge alert-${silo.nivel_alerta}">${silo.nivel_alerta}</span>
    </div>
    <div class="silo-body">
      <div class="silo-info">
        <span><strong>${silo.racao_atual_kg.toLocaleString()} kg</strong> — ${silo.tipo_racao}</span>
        <span>Animais ligados: ${silo.quantidade_animais_total}</span>
      </div>
      <div class="progress-container">
        <div class="progress-bar"><div class="progress-fill ${fillClass}" style="width: ${Math.min(perc, 100)}%"></div></div>
      </div>
      <div class="silo-metrics">
        <div class="metric-box"><div class="metric-value">${silo.dias_restantes}</div><div class="metric-label">Dias Restam</div></div>
        <div class="metric-box"><div class="metric-value">${silo.consumo_diario_kg}</div><div class="metric-label">kg/dia</div></div>
      </div>
    </div>
  </div>`;
}

// ============================================
// 2. PAVILHÕES E ANIMAIS
// ============================================
async function carregarPavilhoes() {
  try {
    const r = await fetch(`${API_URL}/api/pavilhoes`);
    const json = await r.json();
    let html = `<table class="data-table">
      <thead><tr><th>Pavilhão</th><th>Silo Ligado</th><th>Tenda Principal</th><th>Anexo</th><th>Fase</th><th>Estado Base</th><th>Ações Clínicas</th></tr></thead>
      <tbody>`;
    json.data.forEach(p => {
      html += `<tr>
        <td><strong>${p.nome}</strong></td>
        <td>Silo ${p.silo_numero}</td>
        <td>${p.quantidade_principal} <i class="fas fa-piggy-bank"></i></td>
        <td>${p.tem_anexo ? p.quantidade_anexo + ' <i class="fas fa-paw" style="opacity:0.6"></i>' : '-'}</td>
        <td><span style="padding:4px 8px;background:rgba(59,130,246,0.2);border-radius:4px">${p.fase_real}</span></td>
        <td>${p.status_saude === 'Saudável' ? '<span style="color:var(--emerald)"><i class="fas fa-check"></i> Saudável</span>' : '<span style="color:var(--amber)"><i class="fas fa-notes-medical"></i> ' + p.status_saude + '</span>'}</td>
        <td><button class="action-btn amber" style="padding:4px 8px" onclick="abrirModalAnimal(${p.id}, '${p.nome}', ${p.tem_anexo})"><i class="fas fa-plus"></i> Registar</button></td>
      </tr>`;
    });
    html += `</tbody></table>`;
    document.getElementById('pavilhoes-list').innerHTML = html;
  } catch(e) { console.error(e); }
}

function abrirModalAnimal(id, nome, temAnexo) {
  document.getElementById('animal-pav-id').value = id;
  document.getElementById('modal-animal-title').innerHTML = `<i class="fas fa-user-md"></i> Registar em ${nome}`;
  
  const cb = document.getElementById('animal-local');
  if(temAnexo) { cb.innerHTML = '<option value="principal">Tenda Principal</option><option value="anexo">Anexo</option>'; cb.disabled = false;}
  else { cb.innerHTML = '<option value="principal">Tenda Principal (Única)</option>'; cb.disabled = true; }
  
  document.getElementById('modal-animal-evento').classList.add('active');
}

async function salvarEventoAnimal() {
  const id = document.getElementById('animal-pav-id').value;
  const body = {
    local_afetado: document.getElementById('animal-local').value,
    tipo_evento: document.getElementById('animal-tipo-evento').value,
    quantidade: document.getElementById('animal-qtd').value || 1,
    notas: document.getElementById('animal-notas').value
  };

  try {
    const r = await fetch(`${API_URL}/api/pavilhoes/${id}/evento`, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
    });
    const j = await r.json();
    if(j.error) alert(j.error);
    else { fecharModais(); carregarPavilhoes(); alert(j.message); }
  } catch(e) { console.error(e); }
}

// ============================================
// 3. ESTOQUE & SILOS ESPECIFICOS
// ============================================
async function carregarSilos(isEstoque) {
  try {
    const r = await fetch(`${API_URL}/api/silos`);
    const json = await r.json();
    if (!isEstoque) {
      document.getElementById('silos-full-list').innerHTML = json.data.map(s => gerarCartaoSiloHTML(s)).join('');
      return;
    }

    let html = `<table class="data-table">
      <thead><tr><th>Silo</th><th>Ração Disponível</th><th>Capacidade</th><th>Fase Ligada</th><th>Operações</th></tr></thead>
      <tbody>`;
    json.data.forEach(s => {
      html += `<tr>
        <td><strong>Silo ${s.numero}</strong></td>
        <td style="color:${parseFloat(s.percentual_preenchido) < 30 ? 'var(--red)' : 'var(--emerald)'}; font-weight:bold;">${s.racao_atual_kg.toLocaleString()} kg</td>
        <td>${s.capacidade_kg.toLocaleString()} kg</td>
        <td>${s.tipo_racao}</td>
        <td><button class="action-btn info" style="padding:4px 8px" onclick="abrirModalEstoque(${s.id}, ${s.numero})"><i class="fas fa-balance-scale"></i> Recarga / Ajuste Quilos</button></td>
      </tr>`;
    });
    html += `</tbody></table>`;
    document.getElementById('estoque-list').innerHTML = html;
  } catch(e) { console.error(e); }
}

function abrirModalEstoque(id, numero) {
  document.getElementById('estoque-silo-id').value = id;
  document.getElementById('modal-estoque-title').innerHTML = `<i class="fas fa-boxes"></i> Ajuste: Silo ${numero}`;
  document.getElementById('modal-estoque-ajuste').classList.add('active');
}

async function salvarAjusteEstoque() {
  const id = document.getElementById('estoque-silo-id').value;
  const body = {
    tipo_ajuste: document.getElementById('estoque-tipo').value,
    quantidade_kg: parseFloat(document.getElementById('estoque-kg').value || 0),
    tipo_racao_novo: document.getElementById('estoque-fase').value,
    motivo: document.getElementById('estoque-motivo').value
  };

  try {
    const r = await fetch(`${API_URL}/api/silos/${id}/ajuste`, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
    });
    const j = await r.json();
    if(j.error) alert(j.error);
    else { fecharModais(); carregarSilos(true); }
  } catch(e) { console.error(e); }
}

// ============================================
// 4. SIMULAÇÃO DIÁRIA E REVERTER
// ============================================
async function simularDia() {
  if(!confirm("Avançar tempo? Os silos consumirão ração e haverá redução natural de mortes esperadas. Um backup será criado.")) return;
  try {
    setStatus('loading', 'Simulando...');
    const r = await fetch(`${API_URL}/api/simular-dia`, { method: 'POST' });
    const j = await r.json();
    if(j.success) { alert(`Dia Simulado!\n(Se houvesse um consumo natural até amanhã, este seria o resultado).\n\nConsumo total: ${j.consumo} kg`); carregarDashboard(); }
  } catch(e) { alert('Erro.'); }
}

async function reverterSimulacao() {
  if(!confirm("⚠️ Tem a certeza que quer reverter os dados para o último ponto ANTES da última simulação?")) return;
  try {
    setStatus('loading', 'Revertendo...');
    const r = await fetch(`${API_URL}/api/reverter-simulacao`, { method: 'POST' });
    const j = await r.json();
    if(j.error) alert(j.error);
    else { alert(j.message); carregarDashboard(); }
  } catch(e) { alert('Erro crítico de RESTORE.'); }
}

// ============================================
// 5. ALERTAS E CONFIGURAÇÃO WHATSAPP
// ============================================
async function carregarAlertas() {
  try {
    const r = await fetch(`${API_URL}/api/alertas/config`);
    const json = await r.json();
    let html = '';
    if(json.data.length === 0) { html = '<p style="color:var(--text-secondary)">Sem destinatários. As centrais não emitirão notificações reais.</p>'; }
    else {
      json.data.forEach(c => {
        html += `<div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg-card);padding:1rem;margin-bottom:0.5rem;border-radius:var(--radius-sm);border:1px solid var(--border)">
          <div>
            <strong><i class="fab fa-whatsapp" style="color:#25D366"></i> ${c.nome_responsavel || 'Desconhecido'}</strong><br>
            <span style="color:var(--text-secondary);font-size:0.85rem">${c.destino}</span>
          </div>
          <button class="action-btn danger" onclick="removerAlerta(${c.id})"><i class="fas fa-trash"></i></button>
        </div>`;
      });
    }
    document.getElementById('alertas-contacts-list').innerHTML = html;
  } catch(e) {}
}

async function adicionarContactoAlerta() {
  const destino = document.getElementById('novo-alerta-destino').value;
  const apikey = document.getElementById('novo-alerta-apikey').value;
  const nome = document.getElementById('novo-alerta-nome').value;
  if(!destino || !apikey) return alert("Insira o número e a API Key do CallMeBot!");

  await fetch(`${API_URL}/api/alertas/config`, {
    method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({destino, apikey, nome_responsavel: nome})
  });
  carregarAlertas();
  document.getElementById('novo-alerta-destino').value = '';
  document.getElementById('novo-alerta-apikey').value = '';
}

async function abrirAvaria(tipo_avaria, local) {
  if(!confirm(`Tem certeza que quer enviar um ALERTA DE EQUIPA TÉCNICA via CallMeBot para reportar ${tipo_avaria} no local ${local}?`)) return;
  await fetch(`${API_URL}/api/alertas/tecnico`, {
    method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({tipo_avaria, local})
  });
  alert('Alerta Callmebot emitido aos funcionários configurados!');
}

async function removerAlerta(id) {
  await fetch(`${API_URL}/api/alertas/config/${id}`, { method: 'DELETE' });
  carregarAlertas();
}

async function testarAlertas() {
  await fetch(`${API_URL}/api/alertas/testar`, { method:'POST'});
  alert("Sinal de teste enviado! (Verifique o log do backend para ver o rastreio da mensagem simulada via WhatsApp/Email).");
}

// INICIALIZADOR GLOBAL
document.addEventListener('DOMContentLoaded', () => {
  navegar('dashboard');
});
