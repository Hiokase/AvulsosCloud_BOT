# AvulsosCloud Bot

Esse bot foi criado para a Avulsos, estarei disponibilizando para quem quiser usar! Fiz algumas updates para lançar ele aqui, então espero que seja útil para vocês também.

Vai algumas das principais funções que ele tem:

- Sistema de Tickets completo com transcript
- Registro Web com detecção de VPN/Proxy e logs detalhados
- Sistema de Moderação (warns, mutes, ban, kick)
- Auto-moderação (filtro de palavras, anti-spam, anti-links)
- Sistema de Levels/XP com leaderboard
- Sistema de Economia (daily, balance, transfer)
- Sistema de Giveaway
- Sistema de Sugestões
- Sistema de Lembretes
- Sistema de Enquetes
- Mensagens de Boas-vindas e Saída
- Sistema de Logs Avançados
- Rich Presence configurável com rotação automática
- Sistema de Avaliações
- Ofertas Promocionais

## Instalação

1. Clone o repositório
```bash
git clone https://github.com/seu-usuario/avulsoscloud-bot.git
cd avulsoscloud-bot
```

2. Instale as dependências
```bash
npm install
```

3. Configure o arquivo `.env` com suas informações:
```env
TOKEN=seu_token_do_bot
CLIENT_ID=seu_client_id
GUILD_ID=seu_guild_id
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=sua_senha
DB_NAME=nome_do_banco
WEB_PORT=3000
WEB_URL=http://localhost:3000
IPQS_API_KEY=sua_chave_api (opcional)
```

4. Crie o banco de dados PostgreSQL e inicie o bot:
```bash
npm start
```

O bot criará todas as tabelas automaticamente na primeira execução.

## Hospedagem na Render

Para hospedar na Render, veja o guia completo em [RENDER_DEPLOY.md](RENDER_DEPLOY.md)

## Requisitos

- Node.js 16.0.0 ou superior
- PostgreSQL 12 ou superior

## Licença

MIT - Sinta-se livre para usar e modificar.

## Autor

SoOHokase__