require('dotenv').config();
const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
const config = require('./config/config');
const { loadCommands } = require('./handlers/commandHandler');
const { loadEvents } = require('./handlers/eventHandler');
const { loadAvaliacoes } = require('./interactions/avaliacao');
const logger = require('./utils/logger');
const { initializeDatabase } = require('./database');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildBans,
        GatewayIntentBits.GuildEmojisAndStickers,
        GatewayIntentBits.GuildIntegrations,
        GatewayIntentBits.GuildWebhooks,
        GatewayIntentBits.GuildInvites,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildMessageTyping,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.DirectMessageReactions,
        GatewayIntentBits.DirectMessageTyping,
        GatewayIntentBits.MessageContent
    ],
    partials: [
        Partials.User,
        Partials.Channel,
        Partials.GuildMember,
        Partials.Message,
        Partials.Reaction
    ]
});

client.commands = new Collection();
client.verificationCodes = new Map();
client.registroMessages = new Collection();
client.avaliacoes = new Set();

async function startBot() {
    try {
        const dbInitialized = await initializeDatabase();
        if (!dbInitialized) {
            logger.error('⚠️ Falha ao inicializar banco de dados. Algumas funcionalidades podem não funcionar.');
            logger.warning('   O bot continuará iniciando, mas funcionalidades que dependem do banco podem falhar.');
        }

        // Carrega avaliações mesmo se o banco falhou (já trata erro internamente)
        await loadAvaliacoes(client);
        
        loadCommands(client);
        loadEvents(client);

        await client.login(config.token);
    } catch (error) {
        logger.error(`Erro ao iniciar bot: ${error.message}`);
        if (error.stack) {
            console.error(error.stack);
        }
        process.exit(1);
    }
}

startBot();

process.on('unhandledRejection', (error) => {
    
    if (error.code === 10062 || 
        error.message?.includes('Unknown interaction') ||
        error.message?.includes('already been acknowledged') ||
        error.message?.includes('already acknowledged')) {
        return;
    }
    
    if (error.code === 50013 || error.message?.includes('Missing Permissions')) {
        logger.error(`Erro de permissões não tratado: ${error.message}`);
    } else {
        logger.error(`Erro não tratado: ${error.message}`);
        if (error.stack) {
            console.error(error.stack);
        }
    }
});

process.on('uncaughtException', (error) => {
    logger.error(`Exceção não capturada: ${error.message}`);
    process.exit(1);
});

