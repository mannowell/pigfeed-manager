const express = require('express');
const cors = require('cors');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const cron = require('node-cron');
const winston = require('winston');
require('dotenv').config();

const db = require('./db');
const { initDatabase, queryAll, queryOne, execute, createBackup, restoreBackup } = db;

const app = express();
const PORT = process.env.PORT || 3000;
const CALLMEBOT_URL = process.env.CALLMEBOT_URL || 'https://api.callmebot.com/whatsapp.php';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.printf(({ timestamp, level, message }) => `${timestamp} [${level.toUpperCase().padEnd(5)}] ${message}`)
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ 
      filename: path.join(__dirname, 'data', 'pigfeed.log'), 
      maxsize: 5 * 1024 * 1024, 
      maxFiles: 3 
    })
  ]
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ========== CICLO DE VIDA DO SUÍNO (120 DIAS) ==========
function calcularFase(dataEntrada) {
  const diffTime = Math.abs(Date.now() - new Date(dataEntrada).getTime());
  const dias = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
  
  if (dias <= 30) return { fase: 'Leitão', consumoDiario: 1.0, mortalidade: 0.003 };
  if (dias <= 60) return { fase: 'Leitão Maduro', consumoDiario: 1.5, mortalidade: 0.002 };
  if (dias <= 90) return { fase: 'Suíno Jovem', consumoDiario: 2.0, mortalidade: 0.001 };
  if (dias <= 120) return { fase: 'Suíno Maduro', consumoDiario: 2.5, mortalidade: 0.0005 };
  return { fase: 'Pronto para Abate', consumoDiario: 2.5, mortalidade: 0.0005 };
}

function calcularConsumo(pavilhao) {
  const dados = calcularFase(pavilhao.data_entrada);
  const animais = (pavilhao.quantidade_principal || 0) + (pavilhao.quantidade_anexo || 0);
  return animais * dados.consumoDiario;
}

function determinarNivelAlerta(dias) {
  if (dias <= 1) return { nivel: 'CRÍTICO', cor: '#ef4444', prioridade: 1 };
  if (dias <= 2) return { nivel: 'URGENTE', cor: '#f59e0b', prioridade: 2 };
  if (dias <= 3) return { nivel: 'ALERTA', cor: '#eab308', prioridade: 3 };
  if (dias <= 5) return { nivel: 'ATENÇÃO', cor: '#10b981', prioridade: 4 };
  return { nivel: 'NORMAL', cor: '#3b82f6', prioridade: 5 };
}

function montarDadosSilo(silo) {
  const pavilhoes = queryAll('SELECT * FROM pavilhoes WHERE silo_id = ?', [silo.id]);
  const consumo = pavilhoes.reduce((s, p) => s + calcularConsumo(p), 0);
  const diasRestantes = consumo > 0 ? Math.floor(silo.racao_atual_kg / consumo) : 999;
  const alerta = determinarNivelAlerta(diasRestantes);
  const qtd_animais = pavilhoes.reduce((total, p) => total + (p.quantidade_principal || 0) + (p.quantidade_anexo || 0), 0);

  return {
    ...silo,
    percentual_preenchido: ((silo.racao_atual_kg / silo.capacidade_kg) * 100).toFixed(1),
    consumo_diario_kg: Math.round(consumo),
    dias_restantes: diasRestantes,
    nivel_alerta: alerta.nivel,
    cor_alerta: alerta.cor,
    prioridade: alerta.prioridade,
    quantidade_animais_total: qtd_animais
  };
}

// ========== WHATSAPP (CallMeBot) ==========
async function dispararWhatsappMensagem(mensagem) {
  logger.info(`🚨 [ALERTA DE SISTEMA] » ${mensagem}`);
  const contatos = queryAll("SELECT * FROM alertas_config WHERE tipo = 'whatsapp' AND ativo = 1");
  
  for(const c of contatos) {
    if(!c.apikey) {
      logger.warn(`Ignorando ${c.nome_responsavel}: sem apikey do CallMeBot`);
      continue;
    }
    const url = `${CALLMEBOT_URL}?phone=${c.destino}&text=${encodeURIComponent(mensagem)}&apikey=${c.apikey}`;
    try {
      const response = await fetch(url);
      if (response.ok) {
        logger.info(` > CallMeBot: Mensagem enviada para ${c.destino} (${c.nome_responsavel})`);
      } else {
        logger.error(` > CallMeBot: Erro ao enviar para ${c.destino} - Status: ${response.status}`);
      }
    } catch(e) {
      logger.error(` > Falha ao contatar CallMeBot: ${e.message}`);
    }
  }
}

// ========== LÓGICA DIÁRIA DE CONSUMO ==========
async function executarSimulacaoDiaria(isSimulacaoManual = false) {
  if (isSimulacaoManual) await createBackup();

  const silos = queryAll('SELECT * FROM silos WHERE ativo = 1');
  let consumoTotal = 0; 
  let mortesTotal = 0;

  for (const silo of silos) {
    const pvs = queryAll('SELECT * FROM pavilhoes WHERE silo_id = ?', [silo.id]);
    let siloConsumo = 0;
    
    pvs.forEach(pav => {
      const { mortalidade } = calcularFase(pav.data_entrada);
      const mortesP = Math.floor(pav.quantidade_principal * mortalidade);
      const mortesA = Math.floor(pav.quantidade_anexo * mortalidade);
      
      if(mortesP > 0) execute('UPDATE pavilhoes SET quantidade_principal = quantidade_principal - ? WHERE id = ?', [mortesP, pav.id]);
      if(mortesA > 0) execute('UPDATE pavilhoes SET quantidade_anexo = quantidade_anexo - ? WHERE id = ?', [mortesA, pav.id]);
      
      mortesTotal += (mortesP + mortesA);
      const consumo = calcularConsumo(pav);
      siloConsumo += consumo;
      consumoTotal += consumo;
    });
    
    const novaRacao = Math.max(0, silo.racao_atual_kg - siloConsumo);
    execute('UPDATE silos SET racao_atual_kg = ? WHERE id = ?', [novaRacao, silo.id]);

    // ALERTA DE SILO VAZIO OU CRÍTICICO (Enviar WhatsApp)
    const diasNovos = siloConsumo > 0 ? Math.floor(novaRacao / siloConsumo) : 999;
    if (diasNovos <= 1 && novaRacao > 0 && novaRacao < 1000) { 
      dispararWhatsappMensagem(`Silo ${silo.numero} abaixo do limite - favor solicitar ração para recarga. Ração atual: ${novaRacao.toFixed(1)}kg.`);
    }
  }

  execute('INSERT INTO historico_silos (id, tipo, quantidade_kg, timestamp) VALUES (?, ?, ?, ?)',
    [uuidv4(), isSimulacaoManual ? 'simulacao' : 'consumo_natural_diario', Math.round(consumoTotal), new Date().toISOString()]);

  logger.info(`${isSimulacaoManual ? 'Simulação' : 'Consumo Diário'}: ${Math.round(consumoTotal)}kg consumidos, ${mortesTotal} baixas.`);
  return { consumoTotal: Math.round(consumoTotal), mortesTotal };
}

// EXECUÇÃO NATURAL DO PROJETO À MEIA-NOITE
cron.schedule('0 0 * * *', () => {
  logger.info('🕛 Meia-noite. Executando consumo natural da granja...');
  executarSimulacaoDiaria(false);
});


// ========== ROTAS API ==========
app.get('/api/dashboard', (req, res) => {
  try {
    const silos = queryAll('SELECT * FROM silos WHERE ativo = 1 ORDER BY numero');
    const pavilhoes = queryAll('SELECT * FROM pavilhoes');
    
    const dashboard = silos.map(s => montarDadosSilo(s));
    dashboard.sort((a, b) => a.prioridade - b.prioridade);

    res.json({ status: 'success', data: { 
      silos: dashboard, 
      totais: {
        silos_total: silos.length,
        animais_total: pavilhoes.reduce((s, p) => s + (p.quantidade_principal || 0) + (p.quantidade_anexo || 0), 0),
        racao_total_kg: silos.reduce((s, si) => s + si.racao_atual_kg, 0),
        consumo_total_diario: dashboard.reduce((s, d) => s + d.consumo_diario_kg, 0),
        alertas_ativos: dashboard.filter(d => d.dias_restantes <= 3).length
      }
    }});
  } catch (err) { 
    logger.error(`Erro ao carregar dashboard: ${err.message}`);
    res.status(500).json({ error: 'Erro interno ao carregar dashboard' }); 
  }
});

app.get('/api/pavilhoes', (req, res) => {
  try {
    const p = queryAll(`SELECT p.*, s.numero as silo_numero FROM pavilhoes p JOIN silos s ON p.silo_id = s.id ORDER BY p.numero`);
    p.forEach(pav => {
      pav.fase_real = calcularFase(pav.data_entrada).fase; 
      pav.consumo_diario = Math.round(calcularConsumo(pav));
    });
    res.json({ success: true, data: p });
  } catch (err) {
    logger.error(`Erro ao listar pavilhões: ${err.message}`);
    res.status(500).json({ error: 'Erro ao listar pavilhões' });
  }
});

app.post('/api/pavilhoes/:id/evento', (req, res) => {
  try {
    const { tipo_evento, local_afetado, quantidade, notas } = req.body;
    
    // Whitelist para segurança contra SQL Injection indireta
    const colunasPermitidas = ['quantidade_principal', 'quantidade_anexo'];
    const col = local_afetado === 'anexo' ? 'quantidade_anexo' : 'quantidade_principal';
    
    if (!colunasPermitidas.includes(col)) {
      return res.status(400).json({ error: 'Local afetado inválido' });
    }

    const pav = queryOne('SELECT * FROM pavilhoes WHERE id = ?', [req.params.id]);
    if(!pav) return res.status(404).json({ error: 'Pavilhão não encontrado' });

    let sqlUpdate = '';
    const qtdNum = parseInt(quantidade) || 0;

    if (['morte', 'abatido', 'enfermaria_entrada', 'quarentena_entrada'].includes(tipo_evento)) {
      if (pav[col] < qtdNum) return res.status(400).json({ error: 'Quantidade insuficiente no local informado.' });
      // Usando placeholders para segurança
      execute(`UPDATE pavilhoes SET ${col} = ${col} - ? WHERE id = ?`, [qtdNum, pav.id]);
    } else if (['enfermaria_saida', 'quarentena_saida', 'nova_rinhada'].includes(tipo_evento)) {
      execute(`UPDATE pavilhoes SET ${col} = ${col} + ? WHERE id = ?`, [qtdNum, pav.id]);
    } else {
      execute(`UPDATE pavilhoes SET status_saude = ? WHERE id = ?`, [`${tipo_evento}`, pav.id]);
    }

    execute('INSERT INTO historico_animais (id, pavilhao_id, tipo_evento, local_afetado, quantidade, notas, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [uuidv4(), pav.id, tipo_evento, local_afetado, qtdNum, notas || '', new Date().toISOString()]);

    // AVISOS CRÍTICOS AUTOMÁTICOS
    if(tipo_evento === 'doenca_diarreia') dispararWhatsappMensagem(`Pavilhão ${pav.numero}: animais com surto de diarreia hemorrágica, favor solicitar medicamento urgente.`);
    if(notas && notas.toLowerCase().includes('medicamento')) dispararWhatsappMensagem(`Pavilhão ${pav.numero}: necessidade de medicamento reportada, favor verificar com o veterinário.`);

    res.json({ success: true, message: 'Evento registrado com sucesso!' });
  } catch(err) { 
    logger.error(`Erro ao registrar evento animal: ${err.message}`);
    res.status(500).json({ error: err.message }); 
  }
});

app.post('/api/alertas/tecnico', (req, res) => {
  try {
    const { tipo_avaria, local } = req.body;
    if(tipo_avaria === 'silo') dispararWhatsappMensagem(`Silo ${local} avariado, solicitar equipe técnica imediata.`);
    if(tipo_avaria === 'canalizacao') dispararWhatsappMensagem(`Canalização de água avariada (${local}), solicitar equipe técnica.`);
    if(tipo_avaria === 'estrutura') dispararWhatsappMensagem(`Estrutura avariada no ${local}, solicitar equipe técnica.`);
    res.json({success:true, message: 'Equipe técnica alertada via CallMeBot!'});
  } catch (err) {
    logger.error(`Erro ao disparar alerta técnico: ${err.message}`);
    res.status(500).json({ error: 'Erro ao processar alerta técnico' });
  }
});

app.get('/api/silos', (req, res) => {
  try {
    const s = queryAll('SELECT * FROM silos ORDER BY numero');
    res.json({ success: true, data: s.map(silo => montarDadosSilo(silo)) });
  } catch (err) {
    logger.error(`Erro ao listar silos: ${err.message}`);
    res.status(500).json({ error: 'Erro ao listar silos' });
  }
});

app.post('/api/silos/:id/ajuste', (req, res) => {
  try {
    const { tipo_ajuste, quantidade_kg, tipo_racao_novo, motivo } = req.body;
    const silo = queryOne('SELECT * FROM silos WHERE id = ?', [req.params.id]);
    if(!silo) return res.status(404).json({ error: 'Silo não encontrado' });

    let novaQtd = silo.racao_atual_kg;
    const qtdNum = parseFloat(quantidade_kg) || 0;

    if (tipo_ajuste === 'recarga') novaQtd += qtdNum;
    else if (tipo_ajuste === 'perda' || tipo_ajuste === 'consumo') {
      if (qtdNum > novaQtd) return res.status(400).json({ error: 'Quantidade de ajuste superior ao estoque atual.' });
      novaQtd -= qtdNum;
    }

    execute('UPDATE silos SET racao_atual_kg = ?, tipo_racao = ? WHERE id = ?', [novaQtd, tipo_racao_novo || silo.tipo_racao, silo.id]);
    
    // Registrar no histórico de silos
    execute('INSERT INTO historico_silos (id, silo_id, tipo, quantidade_kg, racao_anterior, racao_atual, motivo, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [uuidv4(), silo.id, tipo_ajuste, qtdNum, silo.racao_atual_kg, novaQtd, motivo || '', new Date().toISOString()]);

    res.json({ success: true, message: 'Estoque ajustado com sucesso.' });
  } catch (err) { 
    logger.error(`Erro ao ajustar estoque: ${err.message}`);
    res.status(500).json({ error: err.message }); 
  }
});

app.post('/api/simular-dia', async (req, res) => {
  try {
    const { consumoTotal } = await executarSimulacaoDiaria(true);
    res.json({ success: true, consumo: consumoTotal });
  } catch(e) { 
    logger.error(`Erro na simulação: ${e.message}`);
    res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/api/reverter-simulacao', async (req, res) => {
  try {
    if (restoreBackup()) {
      // Re-inicializa o banco com a nova conexão do restore
      await initDatabase();
      res.json({ success: true, message: 'Simulação revertida para o ponto anterior!' });
    } else { 
      res.status(400).json({ error: 'Nenhum backup disponível para reversão.' }); 
    }
  } catch (err) {
    logger.error(`Erro ao reverter simulação: ${err.message}`);
    res.status(500).json({ error: 'Falha crítica ao restaurar backup' });
  }
});

app.get('/api/alertas/config', (req, res) => { 
  try {
    res.json({ success: true, data: queryAll('SELECT * FROM alertas_config') }); 
  } catch (err) {
    res.status(500).json({ error: 'Erro ao carregar configurações de alerta' });
  }
});

app.post('/api/alertas/config', (req, res) => {
  try {
    const { destino, apikey, nome_responsavel } = req.body;
    if (!destino) return res.status(400).json({ error: 'Destino é obrigatório' });
    
    execute('INSERT INTO alertas_config (tipo, destino, apikey, nome_responsavel) VALUES (?, ?, ?, ?)', 
      ['whatsapp', destino, apikey || '', nome_responsavel || '']);
    res.json({ success: true });
  } catch (e) { 
    logger.error(`Erro ao salvar config de alerta: ${e.message}`);
    res.status(500).json({ error: e.message }); 
  }
});

app.delete('/api/alertas/config/:id', (req, res) => { 
  try {
    execute('DELETE FROM alertas_config WHERE id = ?', [req.params.id]); 
    res.json({ success: true }); 
  } catch (err) {
    res.status(500).json({ error: 'Erro ao remover configuração' });
  }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html')));

async function start() {
  try {
    await initDatabase();
    app.listen(PORT, () => {
      logger.info('══════════════════════════════════════');
      logger.info('  🐷 PIGFEED ERP + CALLMEBOT API');
      logger.info(`  Servidor online na porta: ${PORT}`);
      logger.info('══════════════════════════════════════');
    });
  } catch (err) {
    logger.error(`Falha ao iniciar servidor: ${err.message}`);
    process.exit(1);
  }
}

start();