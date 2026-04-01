const API_URL = window.location.origin.includes('localhost') ? 'http://localhost:3000' : window.location.origin;

// State Centralizado
const state = {
  currentPage: 'dashboard',
  isLoading: false,
  totais: null,
  silos: [],
  pavilhoes: []
};

// ========== GESTÃO SPA ==========
function navegar(paginaId) {
  state.currentPage = paginaId;
  
  // Atualizar UI de navegação
  document.querySelectorAll('.nav-menus button').forEach(btn => {
    btn.classList.toggle('active', btn.id === `btn-nav-${paginaId}`);
  });

  // Trocar página com animação
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const targetPage = document.getElementById('page-' + paginaId);
  if (targetPage) targetPage.classList.add('active');

  // Carregar dados conforme a página
  atualizarDadosPagina(paginaId);
}

function atualizarDadosPagina(paginaId) {
  switch(paginaId) {
    case 'dashboard': carregarDashboard(); break;
    case 'pavilhoes': carregarPavilhoes(); break;
    case 'silos': carregarSilos(false); break;
    case 'estoque': carregarSilos(true); break;
    case 'alertas': carregarAlertas(); break;
  }
}

// ========== UTILITÁRIOS ==========
function atualizarRelogio() {
  const el = document.getElementById('clock');
  if (el) el.textContent = new Date().toLocaleTimeString('pt-BR');
}
setInterval(atualizarRelogio, 1000);
atualizarRelogio();

function setStatus(loading, text) {
  state.isLoading = loading;
  const badge = document.getElementById('status-badge');
  const txt = document.getElementById('status-text');
  badge.className = 'status-badge' + (loading ? ' loading' : '');
  txt.textContent = text;
}

function fecharModais() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
}

document.addEventListener('keydown', (e) => { 
  if (e.key === 'Escape') fecharModais(); 
});

// ============================================
// 1. DASHBOARD
// ============================================
async function carregarDashboard() {
  try {
    setStatus(true, 'Sincronizando...');
    const res = await fetch(`${API_URL}/api/dashboard`);
    const json = await res.json();
    
    if(json.status === 'success') {
      const { totais, silos } = json.data;
      state.totais = totais;
      state.silos = silos;

      document.getElementById('dash-silos').textContent = totais.silos_total;
      document.getElementById('dash-animais').textContent = totais.animais_total.toLocaleString('pt-BR');
      document.getElementById('dash-racao').textContent = (totais.racao_total_kg / 1000).toFixed(1);
      document.getElementById('dash-alertas').textContent = totais.alertas_ativos;

      const grid = document.getElementById('dashboard-silos-grid');
      grid.innerHTML = silos.slice(0, 4).map(s => gerarCartaoSiloHTML(s)).join('');
      setStatus(false, 'Online');
    }
  } catch (err) {
    setStatus(false, 'Erro de Conexão');
    console.error('Erro ao carregar dashboard:', err);
  }
}

function gerarCartaoSiloHTML(silo) {
  const perc = parseFloat(silo.percentual_preenchido);
  const fillClass = perc > 70 ? 'high' : perc > 30 ? 'medium' : 'low';
  
  return `
  <article class="silo-card">
    <div class="silo-header">
      <span class="silo-title"><i class="fas fa-warehouse"></i> Silo ${silo.numero}</span>
      <span class="alert-badge alert-${silo.nivel_alerta}">${silo.nivel_alerta}</span>
    </div>
    <div class="silo-body">
      <div class="silo-info">
        <div style="font-size: 1.1rem; font-weight: 700; color: var(--text-main);">
            ${silo.racao_atual_kg.toLocaleString('pt-BR')} kg
            <span style="font-weight: 400; font-size: 0.85rem; color: var(--text-secondary);"> / ${silo.tipo_racao}</span>
        </div>
        <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 0.25rem;">
            Lote: ${silo.quantidade_animais_total} animais
        </div>
      </div>
      <div class="progress-container">
        <div class="progress-bar progress-fill ${fillClass}" style="width: ${Math.min(perc, 100)}%"></div>
      </div>
      <div class="silo-metrics">
        <div class="metric-box">
            <div class="metric-value">${silo.dias_restantes}</div>
            <div class="metric-label">Dias Restantes</div>
        </div>
        <div class="metric-box">
            <div class="metric-value">${silo.consumo_diario_kg}</div>
            <div class="metric-label">Consumo kg/dia</div>
        </div>
      </div>
    </div>
  </article>`;
}

// ============================================
// 2. PAVILHÕES E ANIMAIS
// ============================================
async function carregarPavilhoes() {
  try {
    setStatus(true, 'Carregando Lotes...');
    const r = await fetch(`${API_URL}/api/pavilhoes`);
    const json = await r.json();
    
    let html = `
    <table class="data-table">
      <thead>
        <tr>
            <th>Pavilhão</th>
            <th>Silo Atrelado</th>
            <th>Principal</th>
            <th>Anexo</th>
            <th>Fase</th>
            <th>Status Saúde</th>
            <th>Ação</th>
        </tr>
      </thead>
      <tbody>`;
    
    json.data.forEach(p => {
      const statusColor = p.status_saude === 'Saudável' ? 'var(--secondary)' : 'var(--warning)';
      html += `
        <tr>
          <td><strong>${p.nome}</strong></td>
          <td><i class="fas fa-link" style="font-size: 0.8rem; opacity: 0.5;"></i> Silo ${p.silo_numero}</td>
          <td>${p.quantidade_principal} <i class="fas fa-pig" style="opacity: 0.5;"></i></td>
          <td>${p.tem_anexo ? p.quantidade_anexo + ' <i class="fas fa-paw" style="opacity: 0.5;"></i>' : '-'}</td>
          <td><span style="background: rgba(99, 102, 241, 0.1); color: var(--primary); padding: 2px 8px; border-radius: 4px; font-size: 0.85rem;">${p.fase_real}</span></td>
          <td><span style="color: ${statusColor}; font-weight: 600;"><i class="fas ${p.status_saude === 'Saudável' ? 'fa-check-circle' : 'fa-info-circle'}"></i> ${p.status_saude}</span></td>
          <td><button class="action-btn success outline" style="padding: 4px 12px; font-size: 0.8rem;" onclick="abrirModalAnimal(${p.id}, '${p.nome}', ${p.tem_anexo})"><i class="fas fa-plus"></i> Evento</button></td>
        </tr>`;
    });
    
    html += `</tbody></table>`;
    document.getElementById('pavilhoes-list').innerHTML = html;
    setStatus(false, 'Online');
  } catch(e) { 
    setStatus(false, 'Erro');
    console.error(e); 
  }
}

function abrirModalAnimal(id, nome, temAnexo) {
  document.getElementById('animal-pav-id').value = id;
  document.getElementById('modal-animal-title').innerHTML = `<i class="fas fa-notes-medical"></i> Registro em ${nome}`;
  
  const selectLocal = document.getElementById('animal-local');
  if(temAnexo) {
    selectLocal.innerHTML = '<option value="principal">Tenda Principal</option><option value="anexo">Anexo</option>';
    selectLocal.disabled = false;
  } else {
    selectLocal.innerHTML = '<option value="principal">Tenda Principal (Única)</option>';
    selectLocal.disabled = true;
  }
  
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
    setStatus(true, 'Salvando...');
    const r = await fetch(`${API_URL}/api/pavilhoes/${id}/evento`, {
      method: 'POST', 
      headers: {'Content-Type': 'application/json'}, 
      body: JSON.stringify(body)
    });
    const j = await r.json();
    if(j.error) {
        alert('Erro: ' + j.error);
    } else { 
        fecharModais(); 
        carregarPavilhoes(); 
    }
  } catch(e) { console.error(e); }
  finally { setStatus(false, 'Online'); }
}

// ============================================
// 3. ESTOQUE & SILOS
// ============================================
async function carregarSilos(isEstoque) {
  try {
    setStatus(true, 'Carregando Silos...');
    const r = await fetch(`${API_URL}/api/silos`);
    const json = await r.json();
    
    if (!isEstoque) {
      document.getElementById('silos-full-list').innerHTML = json.data.map(s => gerarCartaoSiloHTML(s)).join('');
      setStatus(false, 'Online');
      return;
    }

    let html = `
    <table class="data-table">
      <thead>
        <tr>
            <th>Silo</th>
            <th>Estoque</th>
            <th>Capacidade</th>
            <th>Tipo de Ração</th>
            <th>Operação</th>
        </tr>
      </thead>
      <tbody>`;
    
    json.data.forEach(s => {
      const perc = parseFloat(s.percentual_preenchido);
      const stockColor = perc < 20 ? 'var(--danger)' : perc < 50 ? 'var(--warning)' : 'var(--secondary)';
      
      html += `
        <tr>
          <td><strong>Silo ${s.numero}</strong><br><small style="color: var(--text-muted)">${s.localizacao}</small></td>
          <td><span style="color: ${stockColor}; font-weight: 700;">${s.racao_atual_kg.toLocaleString('pt-BR')} kg</span></td>
          <td>${s.capacidade_kg.toLocaleString('pt-BR')} kg</td>
          <td><span style="font-size: 0.85rem; opacity: 0.8;">${s.tipo_racao}</span></td>
          <td><button class="action-btn info outline" style="padding: 4px 12px; font-size: 0.8rem;" onclick="abrirModalEstoque(${s.id}, ${s.numero})"><i class="fas fa-balance-scale"></i> Ajustar</button></td>
        </tr>`;
    });
    
    html += `</tbody></table>`;
    document.getElementById('estoque-list').innerHTML = html;
    setStatus(false, 'Online');
  } catch(e) { 
    setStatus(false, 'Erro');
    console.error(e); 
  }
}

function abrirModalEstoque(id, numero) {
  document.getElementById('estoque-silo-id').value = id;
  document.getElementById('modal-estoque-title').innerHTML = `<i class="fas fa-weight-hanging"></i> Ajuste: Silo ${numero}`;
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
    setStatus(true, 'Ajustando...');
    const r = await fetch(`${API_URL}/api/silos/${id}/ajuste`, {
      method: 'POST', 
      headers: {'Content-Type': 'application/json'}, 
      body: JSON.stringify(body)
    });
    const j = await r.json();
    if(j.error) alert(j.error);
    else { 
        fecharModais(); 
        carregarSilos(true); 
    }
  } catch(e) { console.error(e); }
  finally { setStatus(false, 'Online'); }
}

// ============================================
// 4. SIMULAÇÃO DIÁRIA
// ============================================
async function simularDia() {
  if(!confirm("Atenção: Isso avançará o tempo em 24h artificialmente. Os silos consumirão ração e as taxas de mortalidade esperadas serão aplicadas. Deseja prosseguir?")) return;
  
  try {
    setStatus(true, 'Simulando...');
    console.log('Iniciando simulação 24h...');
    
    const r = await fetch(`${API_URL}/api/simular-dia`, { method: 'POST' });
    const j = await r.json();
    
    console.log('Resposta da simulação:', j);

    if(j.success || j.status === 'success') { 
        alert(`Simulação Concluída!\nConsumo total do período: ${j.consumo} kg`); 
        if(state.currentPage === 'dashboard') carregarDashboard();
        else atualizarDadosPagina(state.currentPage);
    } else {
        alert(`Não foi possível completar a simulação: ${j.error || 'Erro desconhecido'}`);
    }
  } catch(e) { 
    console.error('Falha na requisição de simulação:', e);
    alert('Erro crítico ao contatar o servidor para simulação.'); 
  }
  finally { 
    setStatus(false, 'Online'); 
  }
}

async function reverterSimulacao() {
  if(!confirm("⚠️ Deseja restaurar o banco de dados para o estado anterior à última simulação?")) return;
  
  try {
    setStatus(true, 'Restaurando...');
    const r = await fetch(`${API_URL}/api/reverter-simulacao`, { method: 'POST' });
    const j = await r.json();
    if(j.error) alert(j.error);
    else { 
        alert(j.message); 
        atualizarDadosPagina(state.currentPage);
    }
  } catch(e) { alert('Falha crítica na restauração.'); }
  finally { setStatus(false, 'Online'); }
}

// ============================================
// 5. ALERTAS WHATSAPP
// ============================================
async function carregarAlertas() {
  try {
    setStatus(true, 'Buscando contatos...');
    const r = await fetch(`${API_URL}/api/alertas/config`);
    const json = await r.json();
    let html = '';
    
    if(json.data.length === 0) { 
        html = '<p style="color: var(--text-muted); text-align: center; padding: 2rem;">Nenhum contato configurado para alertas.</p>'; 
    } else {
      json.data.forEach(c => {
        html += `
        <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-glass); padding: 1rem; border-radius: var(--radius-sm); border: 1px solid var(--border);">
          <div>
            <strong style="color: var(--secondary);"><i class="fab fa-whatsapp"></i> ${c.nome_responsavel || 'Operador'}</strong><br>
            <span style="color: var(--text-secondary); font-size: 0.85rem;">${c.destino}</span>
          </div>
          <button class="action-btn danger outline" style="padding: 6px;" onclick="removerAlerta(${c.id})"><i class="fas fa-trash-alt"></i></button>
        </div>`;
      });
    }
    document.getElementById('alertas-contacts-list').innerHTML = html;
  } catch(e) { console.error(e); }
  finally { setStatus(false, 'Online'); }
}

async function adicionarContactoAlerta() {
  const destino = document.getElementById('novo-alerta-destino').value;
  const apikey = document.getElementById('novo-alerta-apikey').value;
  const nome = document.getElementById('novo-alerta-nome').value;
  
  if(!destino) return alert("O número de telefone é obrigatório!");

  try {
    setStatus(true, 'Salvando...');
    const r = await fetch(`${API_URL}/api/alertas/config`, {
        method: 'POST', 
        headers: {'Content-Type': 'application/json'}, 
        body: JSON.stringify({destino, apikey, nome_responsavel: nome})
    });
    if (r.ok) {
        carregarAlertas();
        document.getElementById('novo-alerta-destino').value = '';
        document.getElementById('novo-alerta-apikey').value = '';
        document.getElementById('novo-alerta-nome').value = '';
    }
  } catch(e) { console.error(e); }
  finally { setStatus(false, 'Online'); }
}

async function removerAlerta(id) {
  if(!confirm("Remover este destinatário de alertas?")) return;
  try {
    setStatus(true, 'Removendo...');
    await fetch(`${API_URL}/api/alertas/config/${id}`, { method: 'DELETE' });
    carregarAlertas();
  } catch(e) { console.error(e); }
  finally { setStatus(false, 'Online'); }
}

async function abrirAvaria(tipo, local) {
  if(!confirm(`Deseja enviar um Alerta Técnico Urgente para ${tipo} em ${local}?`)) return;
  
  try {
    setStatus(true, 'Enviando Alerta...');
    const r = await fetch(`${API_URL}/api/alertas/tecnico`, {
        method: 'POST', 
        headers: {'Content-Type': 'application/json'}, 
        body: JSON.stringify({tipo_avaria: tipo, local})
    });
    const j = await r.json();
    alert(j.message);
  } catch(e) { alert('Erro ao enviar alerta técnico.'); }
  finally { setStatus(false, 'Online'); }
}

// INICIALIZADOR
document.addEventListener('DOMContentLoaded', () => {
  navegar('dashboard');
});
