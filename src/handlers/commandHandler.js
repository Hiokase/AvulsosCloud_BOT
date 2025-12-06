const { Collection } = require('discord.js');
const logger = require('../utils/logger');
const { loadAllCommands, getAllCommands } = require('../utils/commandRegistry');

function loadCommands(client) {
    client.commands = new Collection();
    
    loadAllCommands();
    const commands = getAllCommands();
    
    for (const commandInfo of commands) {
        client.commands.set(commandInfo.data.name, {
            data: commandInfo.data,
            execute: commandInfo.execute,
            admin: commandInfo.admin,
            public: commandInfo.public
        });
    }
    
    logger.info(`📋 Comandos carregados no client.commands:`);
    commands.forEach(cmd => {
        logger.info(`   - /${cmd.data.name}`);
    });

    logger.success(`${commands.length} comandos carregados com sucesso`);
}

module.exports = { loadCommands };

