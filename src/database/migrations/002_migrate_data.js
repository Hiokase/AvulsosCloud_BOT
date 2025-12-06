const { readFileSync, existsSync } = require('fs');
const logger = require('../../utils/logger');
const Avaliacao = require('../models/Avaliacao');
const RegistroConfig = require('../models/RegistroConfig');

async function migrateJsonData() {
    try {
        logger.info('Iniciando migração de dados JSON para PostgreSQL...');

        if (existsSync('./jsons/avaliacoes.json')) {
            try {
                const data = JSON.parse(readFileSync('./jsons/avaliacoes.json', 'utf8'));
                if (Array.isArray(data) && data.length > 0) {
                    let migrated = 0;
                    for (const userId of data) {
                        try {
                            await Avaliacao.create(userId);
                            migrated++;
                        } catch (error) {
                            if (error.code !== '23505') {
                                throw error;
                            }
                        }
                    }
                    logger.success(`Migrados ${migrated} avaliações para o banco de dados`);
                }
            } catch (error) {
                logger.warning(`Erro ao migrar avaliações: ${error.message}`);
            }
        }

        if (existsSync('./jsons/registro.json')) {
            try {
                const data = JSON.parse(readFileSync('./jsons/registro.json', 'utf8'));
                if (data.registroMessageId && data.registroChannelId && data.roles) {
                    const guildId = process.env.GUILD_ID || null;
                    if (guildId) {
                        await RegistroConfig.create(
                            guildId,
                            data.registroMessageId,
                            data.registroChannelId,
                            data.roles
                        );
                        logger.success('Configuração de registro migrada para o banco de dados');
                    }
                }
            } catch (error) {
                logger.warning(`Erro ao migrar configuração de registro: ${error.message}`);
            }
        }

        logger.success('Migração de dados concluída');
    } catch (error) {
        logger.error(`Erro durante migração: ${error.message}`);
        throw error;
    }
}

module.exports = { migrateJsonData };

