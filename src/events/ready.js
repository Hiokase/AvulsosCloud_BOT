const { ActivityType } = require('discord.js');
const { setupCollectors } = require('../collectors/SetupCollectors');
const logger = require('../utils/logger');
const RegistroConfig = require('../database/models/RegistroConfig');
const RichPresence = require('../database/models/RichPresence');
const { createWebServer } = require('../web/server');

module.exports = {
    name: 'clientReady',
    once: true,
    async execute(client) {
        logger.success(`✅ Bot conectado como ${client.user.tag}`);
        
        
        await initializeRichPresence(client);

        try {
            const guilds = client.guilds.cache;
            for (const [guildId, guild] of guilds) {
                const registroConfig = await RegistroConfig.get(guildId);
                if (registroConfig && registroConfig.message_id && registroConfig.channel_id) {
                    const channel = client.channels.cache.get(registroConfig.channel_id);
                    if (channel) {
                        try {
                            const mensagemRegistro = await channel.messages.fetch(registroConfig.message_id);
                            const rolesConfig = registroConfig.roles || [];
                            const roles = rolesConfig.map(roleId => guild.roles.cache.get(roleId)).filter(role => role);
                            setupCollectors(client, mensagemRegistro, roles);
                            logger.info(`Sistema de registro inicializado para guild ${guildId}`);
                        } catch (error) {
                            logger.warning(`Não foi possível carregar mensagem de registro para guild ${guildId}`);
                        }
                    }
                }
            }
        } catch (error) {
            logger.warning(`Erro ao carregar configurações de registro: ${error.message}`);
        }

        createWebServer(client);

        setInterval(async () => {
            try {
                await require('../database/models/RegistroCode').cleanupExpired();
                await require('../database/models/BannedIP').cleanupExpired();
            } catch (error) {
                logger.error(`Erro na limpeza periódica: ${error.message}`);
            }
        }, 60 * 60 * 1000);

        
        let rotationInterval = null;
        
        async function startRotation() {
            
            if (rotationInterval) {
                clearInterval(rotationInterval);
            }
            
            
            const GuildConfig = require('../database/models/GuildConfig');
            const guilds = client.guilds.cache;
            let minInterval = 5; 
            
            for (const [guildId] of guilds) {
                try {
                    const interval = await GuildConfig.getRotationInterval(guildId);
                    if (interval < minInterval) {
                        minInterval = interval;
                    }
                } catch (error) {
                    logger.warning(`Erro ao obter intervalo de rotação para guild ${guildId}: ${error.message}`);
                }
            }
            
            
            rotationInterval = setInterval(async () => {
                await rotateRichPresence(client);
            }, minInterval * 60 * 1000);
            
            logger.info(`Rich Presence rotation iniciado com intervalo de ${minInterval} minuto(s)`);
        }
        
        await startRotation();
        
        
        setInterval(async () => {
            await startRotation();
        }, 60 * 60 * 1000);

        
        const { checkExpiredMutes, checkExpiredGiveaways, checkReminders, checkExpiredPolls } = require('./ready_automation');
        
        await checkExpiredMutes(client);
        await checkExpiredGiveaways(client);
        await checkReminders(client);
        await checkExpiredPolls(client);
        
        setInterval(async () => {
            await checkExpiredMutes(client);
        }, 60 * 1000);

        
        setInterval(async () => {
            await checkExpiredGiveaways(client);
        }, 30 * 1000);

        
        setInterval(async () => {
            await checkReminders(client);
        }, 60 * 1000);

        
        setInterval(async () => {
            await checkExpiredPolls(client);
        }, 60 * 1000);
    }
};

async function initializeRichPresence(client) {
    try {
        
        const guilds = client.guilds.cache;
        let allActivePresences = [];
        
        for (const [guildId] of guilds) {
            const presences = await RichPresence.getActive(guildId);
            allActivePresences = allActivePresences.concat(presences.map(p => ({ ...p, guildId })));
        }
        
        if (allActivePresences.length > 0) {
            
            const firstPresence = allActivePresences[0];
            await applyPresence(client, firstPresence);
            logger.info(`Rich Presence inicializado: ${firstPresence.name}`);
        }
    } catch (error) {
        logger.warning(`Erro ao inicializar Rich Presence: ${error.message}`);
    }
}

async function rotateRichPresence(client) {
    try {
        const guilds = client.guilds.cache;
        let allActivePresences = [];
        
        for (const [guildId] of guilds) {
            const presences = await RichPresence.getActive(guildId);
            allActivePresences = allActivePresences.concat(presences.map(p => ({ ...p, guildId })));
        }
        
        if (allActivePresences.length > 1) {
            
            const currentActivity = client.user.presence.activities[0];
            const currentName = currentActivity?.name;
            
            
            let currentIndex = allActivePresences.findIndex(p => p.name === currentName);
            
            
            if (currentIndex === -1 || currentIndex === allActivePresences.length - 1) {
                currentIndex = 0;
            } else {
                currentIndex++;
            }
            
            
            const nextPresence = allActivePresences[currentIndex];
            await applyPresence(client, nextPresence);
            logger.info(`Rich Presence rotacionado para: ${nextPresence.name}`);
        }
    } catch (error) {
        logger.warning(`Erro ao rotacionar Rich Presence: ${error.message}`);
    }
}

async function applyPresence(client, presence) {
    try {
        const activityTypeMap = {
            'Playing': ActivityType.Playing,
            'Watching': ActivityType.Watching,
            'Listening': ActivityType.Listening,
            'Streaming': ActivityType.Streaming,
            'Competing': ActivityType.Competing
        };
        
        const statusMap = {
            'online': 'online',
            'idle': 'idle',
            'dnd': 'dnd',
            'invisible': 'invisible'
        };
        
        
        let activityName = presence.name || 'Bot Online';
        if (activityName.length > 128) {
            activityName = activityName.substring(0, 128);
            logger.warning(`Nome da presence truncado para 128 caracteres: ${presence.name}`);
        }
        
        const activity = {
            name: activityName,
            type: activityTypeMap[presence.type] || ActivityType.Playing
        };
        
        
        if (presence.url && presence.type === 'Streaming') {
            let activityUrl = presence.url;
            if (activityUrl.length > 200) {
                activityUrl = activityUrl.substring(0, 200);
                logger.warning(`URL da presence truncada para 200 caracteres`);
            }
            activity.url = activityUrl;
        }
        
        client.user.setPresence({
            activities: [activity],
            status: statusMap[presence.status] || 'online'
        });
    } catch (error) {
        logger.error(`Erro ao aplicar presence: ${error.message}`);
        if (error.stack) {
            logger.error(`Stack: ${error.stack}`);
        }
    }
}

module.exports.applyPresence = applyPresence;
