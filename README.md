# 🐷 PigFeed Manager ERP

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-2.0.0-green.svg)
![Node.js](https://img.shields.io/badge/node.js-%3E%3D18-339933?logo=nodedotjs)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express)
![SQLite](https://img.shields.io/badge/SQLite-Better--SQLite3-003B57?logo=sqlite)
![Frontend](https://img.shields.io/badge/Frontend-HTML5%20%2B%20CSS3%20%20JS-E34F26?logo=html5)

**Sistema inteligente de gestão de ração para suínos — 7 silos, previsão de consumo e alertas automáticos.**

Desenvolvido para granjas com múltiplos silos e milhares de animais, o PigFeed Manager calcula o consumo diário por fase de crescimento, prevê a necessidade de reabastecimento e gera alertas em tempo real através de um dashboard interativo premium.

---

## 🚀 Funcionalidades Principais

- **Dashboard Real-time** — Monitoramento de 7 silos com atualização automática e visualização de saúde do plantel.
- **Cálculo de Consumo Inteligente** — Baseado na fase de crescimento (Leitão, Maduro, Jovem, Adulto, Abate).
- **Previsão de Mortalidade** — Estimativa diária automática para gestão de riscos.
- **Alertas Premium** — Integração com CallMeBot (WhatsApp) para silos em nível crítico ou surtos de saúde.
- **Simulação Temporal** — Projeção de consumo e estado dos silos com ferramenta de reversão (Backup instantâneo).
- **Interface Glassmorphism** — Design moderno, dark mode premium e micro-animações.
- **Persistência Robusta** — SQLite nativo (Better-SQLite3) com modo WAL para alta performance.

## 🛠️ Tecnologias Utilizadas

| Componente | Tecnologia |
|-----------|-----------|
| **Backend** | Node.js, Express |
| **Banco de Dados** | SQLite (better-sqlite3) |
| **Frontend** | HTML5, CSS3 (Glassmorphism), JavaScript Vanilla |
| **Logs** | Winston |
| **Agendamento** | node-cron |
| **Integração** | CallMeBot (WhatsApp API) |

## 📦 Instalação e Execução

### Pré-requisitos
- [Node.js](https://nodejs.org/) v18 ou superior

### Passos para Inicialização

1. **Clonar o repositório**
   ```bash
   git clone https://github.com/manowell/pigfeed-manager.git
   cd pigfeed-manager
   ```

2. **Instalar dependências**
   ```bash
   cd backend
   npm install
   ```

3. **Inicializar banco de dados (Dados iniciais)**
   ```bash
   npm run seed:force
   ```

4. **Iniciar o servidor**
   ```bash
   npm start
   ```

Acesse **http://localhost:3000** no seu navegador para ver o dashboard.

---

## 📂 Estrutura do Projeto

```
pigfeed-manager/
├── backend/
│   ├── server.js          # Servidor Express, Rotas e Lógica de Negócio
│   ├── db.js              # Camada de Persistência (Better-SQLite3)
│   ├── package.json       # Dependências e Scripts
│   ├── data/              # Banco de dados e Logs
│   └── scripts/
│       └── seed.js        # Script de população inicial do banco
├── frontend/
│   ├── index.html         # Dashboard Principal (SPA)
│   ├── css/
│   │   └── styles.css     # Design System Premium Glassmorphism
│   └── js/
│       └── app.js         # Lógica do Cliente e Gestão de Estado
└── README.md
```

---

## 👨‍💻 Autor

**Wellison Oliveira (mannowell)**

[![GitHub](https://img.shields.io/badge/GitHub-mannowell-181717?logo=github)](https://github.com/manowell)
[![Upwork](https://img.shields.io/badge/Upwork-Wellison%20Oliveira-6FDA44?logo=upwork)](https://www.upwork.com/freelancers/~01a3c7e5e6e0e0e0)
[![Portfolio](https://img.shields.io/badge/Portfolio-Visit-000000?logo=vercel)](https://mannowell.dev)

---

## 📄 Licença

Este projeto está sob a licença [MIT](./LICENSE).

---

## 🤝 Contribuindo

Contribuições são bem-vindas! Siga os passos abaixo:

1. Faça um **fork** do projeto.
2. Crie uma **branch** para sua feature (`git checkout -b feature/minha-feature`).
3. Faça **commit** das suas alterações (`git commit -m 'Adiciona nova feature'`).
4. Faça **push** para a branch (`git push origin feature/minha-feature`).
5. Abra um **Pull Request**.

Por favor, siga as boas práticas de código e mantenha a consistência com o estilo existente.
