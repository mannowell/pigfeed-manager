# 🐷 PigFeed Manager

**Sistema inteligente de gestão de ração para suínos — 7 silos, previsão de consumo e alertas automáticos.**

Desenvolvido para granjas com múltiplos silos e milhares de animais, o PigFeed Manager calcula o consumo diário por fase de crescimento, prevê a necessidade de reabastecimento e gera alertas em tempo real através de um dashboard interactivo.

---

## 🚀 Funcionalidades

- **Dashboard em tempo real** — Monitoramento de 7 silos com actualização automática (30s)
- **Cálculo inteligente de consumo** — Por fase de crescimento e temperatura ambiente
- **Previsão de mortalidade** — Estimativa diária por fase dos animais
- **Alertas multi-nível** — Crítico, Urgente, Alerta, Atenção e Normal
- **Simulação temporal** — Projecção de consumo e estado dos silos dia a dia
- **Histórico persistente** — Todas as operações registadas em SQLite
- **Integração via Webhook** — Endpoint pronto para n8n, Zapier, ou serviços customizados
- **Logs estruturados** — Winston com rotação automática de ficheiros
- **Verificação agendada** — Cron job horário para alertas de silos críticos

## 🛠️ Tecnologias

| Componente | Tecnologia |
|-----------|-----------|
| Backend | Node.js, Express |
| Base de Dados | SQLite (better-sqlite3) |
| Frontend | HTML5, CSS3 (Dark Mode), JavaScript |
| Gráficos | Chart.js |
| Logs | Winston |
| Agendamento | node-cron |
| Integração | Webhooks REST |

## 📦 Instalação e Execução

### Pré-requisitos

- [Node.js](https://nodejs.org/) v18 ou superior

### Passos

```bash
# 1. Clonar o repositório
git clone https://github.com/seu-usuario/pigfeed-manager.git
cd pigfeed-manager

# 2. Instalar dependências do backend
cd backend
npm install

# 3. Inicializar a base de dados com dados dos silos
npm run seed

# 4. Iniciar o servidor
npm start
```

Abra o browser em **http://localhost:3000** — o dashboard será apresentado automaticamente.

### Reinicializar dados

```bash
npm run seed:force   # Apaga tudo e recria os dados iniciais
```

## 🧮 Algoritmos

### Consumo Diário por Animal

| Fase | Consumo (kg/animal/dia) |
|------|------------------------|
| Inicial | 1.0 |
| Crescimento 1 | 1.5 |
| Crescimento 2 | 1.8 |
| Finalização | 2.0 |

**Fator temperatura:** `< 15°C → ×0.9` · `15–25°C → ×1.0` · `> 25°C → ×1.1`

### Mortalidade Estimada

| Fase | Taxa diária |
|------|------------|
| Inicial | 0.30% |
| Crescimento 1 | 0.20% |
| Crescimento 2 | 0.10% |
| Finalização | 0.05% |

### Níveis de Alerta

| Nível | Condição |
|-------|---------|
| 🔴 CRÍTICO | ≤ 1 dia restante |
| 🟠 URGENTE | ≤ 2 dias |
| 🟡 ALERTA | ≤ 3 dias |
| 🟢 ATENÇÃO | ≤ 5 dias |
| 🔵 NORMAL | > 5 dias |

## 📡 API — Endpoints

| Método | Rota | Descrição |
|--------|------|-----------|
| `GET` | `/api/dashboard` | Dashboard completo com todos os silos |
| `GET` | `/api/silos/:id` | Detalhes de um silo específico |
| `GET` | `/api/lotes` | Listar todos os lotes de animais |
| `GET` | `/api/historico` | Histórico de operações |
| `GET` | `/api/status` | Estado do sistema |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/consumo` | Registar consumo de ração |
| `POST` | `/api/recarga` | Registar recarga de silo |
| `POST` | `/api/simular-dia` | Simular passagem de 1 dia |
| `POST` | `/api/recalcular-alertas` | Recalcular todos os alertas |
| `POST` | `/api/webhook/teste` | Testar integração webhook |

### Exemplos

```bash
# Registar recarga
curl -X POST http://localhost:3000/api/recarga \
  -H "Content-Type: application/json" \
  -d '{"silo_id": 1, "quantidade_kg": 2000, "tipo_racao": "inicial"}'

# Registar consumo
curl -X POST http://localhost:3000/api/consumo \
  -H "Content-Type: application/json" \
  -d '{"silo_id": 2, "quantidade_kg": 500, "mortes": 2, "temperatura": 28}'
```

## 📂 Estrutura do Projecto

```
app_valpor/
├── backend/
│   ├── server.js          # Servidor Express + rotas da API
│   ├── db.js              # Módulo SQLite (better-sqlite3)
│   ├── package.json
│   ├── .env               # Variáveis de ambiente
│   ├── data/              # Base de dados SQLite (auto-gerado)
│   └── scripts/
│       └── seed.js        # Script de inicialização da BD
├── frontend/
│   ├── index.html         # Dashboard HTML
│   ├── css/
│   │   └── styles.css     # Dark mode premium CSS
│   └── js/
│       └── app.js         # Lógica do dashboard
├── .gitignore
└── README.md
```

## 📄 Licença

MIT
