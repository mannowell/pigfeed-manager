const { initDatabase, queryOne, execute } = require('../db');

async function seed() {
  await initDatabase();

  console.log('🐷 PigFeed Manager — Inicializando base de dados com Pavilhões...');

  const existing = queryOne('SELECT COUNT(*) as count FROM silos');
  if (existing && existing.count > 0) {
    if (!process.argv.includes('--force')) {
      console.log('⚠️  A base de dados já contém dados. Use "npm run seed -- --force" para reiniciar.');
      process.exit(0);
    }
    execute('DELETE FROM historico_animais');
    execute('DELETE FROM historico_silos');
    execute('DELETE FROM alertas_config');
    execute('DELETE FROM pavilhoes');
    execute('DELETE FROM silos');
    console.log('🗑️  Dados anteriores removidos.');
  }

  const agora = new Date().toISOString();
  const diasAtras = (d) => {
    const date = new Date(Date.now() - d * 86400000);
    return date.toISOString().split('T')[0];
  };

  // Silos (1 a 7)
  const silosData = [
    [1, 1, 12, 12000, 8500,  'Crescimento', 'Setor A'],
    [2, 2, 10, 10000, 7000,  'Engorda',     'Setor A'],
    [3, 3, 10, 10000, 8000,  'Medicada',    'Setor B'],
    [4, 4, 10, 10000, 6000,  'Finalização', 'Setor B'],
    [5, 5, 12, 12000, 11000, 'Inicial',     'Setor C'],
    [6, 6, 12, 12000, 9000,  'Crescimento', 'Setor C'],
    [7, 7, 10, 10000, 7500,  'Engorda',     'Setor D']
  ];

  silosData.forEach(s => {
    execute('INSERT INTO silos (id, numero, capacidade_ton, capacidade_kg, racao_atual_kg, tipo_racao, localizacao) VALUES (?,?,?,?,?,?,?)', s);
  });

  // Pavilhões (1 a 7 ligados aos silos). Pavilhões 3 e 6 têm anexo.
  // id, silo_id, numero, nome, tem_anexo, qtd_principal, qtd_anexo, fase, entrada
  const pavilhoesData = [
    [1, 1, 1, 'Pavilhão 1', 0, 950, 0,   'Crescimento', diasAtras(30)],
    [2, 2, 2, 'Pavilhão 2', 0, 780, 0,   'Engorda',     diasAtras(45)],
    [3, 3, 3, 'Pavilhão 3', 1, 800, 100, 'Medicada',    diasAtras(60)], // Anexo!
    [4, 4, 4, 'Pavilhão 4', 0, 850, 0,   'Finalização', diasAtras(90)],
    [5, 5, 5, 'Pavilhão 5', 0, 1000, 0,  'Inicial',     diasAtras(15)],
    [6, 6, 6, 'Pavilhão 6', 1, 900, 50,  'Crescimento', diasAtras(35)], // Anexo!
    [7, 7, 7, 'Pavilhão 7', 0, 900, 0,   'Engorda',     diasAtras(50)]
  ];

  pavilhoesData.forEach(p => {
    execute('INSERT INTO pavilhoes (id, silo_id, numero, nome, tem_anexo, quantidade_principal, quantidade_anexo, fase_crescimento, data_entrada) VALUES (?,?,?,?,?,?,?,?,?)', p);
  });

  // Contatos de Alerta de Exemplo
  execute("INSERT INTO alertas_config (tipo, destino, nome_responsavel) VALUES ('whatsapp', '+5511988887777', 'Gerente João')");
  execute("INSERT INTO alertas_config (tipo, destino, nome_responsavel) VALUES ('email', 'gerencia@granja-suinos.com.br', 'Diretoria')");

  console.log('✅ Base de dados perfeitamente recriada com Silos e Pavilhões (incluindo anexos).');
}

seed().catch(err => { 
  console.error('❌ Erro ao semear banco de dados:', err.message); 
  process.exit(1); 
});
