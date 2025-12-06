const { readdirSync } = require('fs');
const logger = require('./logger');

const commandRegistry = {
    commands: []
};

function registerCommand(commandModule, folder, fileName) {
    if (!commandModule.data) {
        logger.warning(`Comando ${fileName} não possui data`);
        return;
    }

    const commandName = commandModule.data.name;
    const existingCommand = commandRegistry.commands.find(cmd => cmd.data.name === commandName);
    
    if (existingCommand) {
        logger.warning(`Comando duplicado encontrado: ${commandName}. Mantendo: ${existingCommand.file}`);
        return;
    }

    const isAdmin = commandModule.admin !== undefined ? commandModule.admin : (folder === 'admin');
    const isPublic = commandModule.public !== undefined ? commandModule.public : (folder === 'public' || folder === 'ticket');
    const commandType = commandModule.type || 'command';

    const commandInfo = {
        data: commandModule.data,
        execute: commandModule.execute,
        file: `${folder}/${fileName}`,
        admin: isAdmin,
        public: isPublic,
        type: commandType
    };

    commandRegistry.commands.push(commandInfo);
}

function loadAllCommands() {
    commandRegistry.commands = [];

    const commandFolders = ['admin', 'public', 'ticket'];
    const path = require('path');

    for (const folder of commandFolders) {
        try {
            const folderPath = path.join(__dirname, '..', 'commands', folder);
            
            if (!require('fs').existsSync(folderPath)) {
                logger.warning(`⚠️ Pasta ${folderPath} não existe!`);
                continue;
            }
            
            const commandFiles = readdirSync(folderPath).filter(file => file.endsWith('.js'));
            
            for (const file of commandFiles) {
                try {
                    const commandPath = path.join(folderPath, file);
                    delete require.cache[require.resolve(commandPath)];
                    const command = require(commandPath);
                    
                    if (!command || !command.data) {
                        logger.warning(`⚠️ Comando ${folder}/${file} não exporta 'data' corretamente.`);
                        continue;
                    }
                    
                    registerCommand(command, folder, file);
                } catch (error) {
                    logger.error(`❌ Erro ao carregar comando ${folder}/${file}: ${error.message}`);
                    if (error.stack) {
                        const stackLines = error.stack.split('\n');
                        logger.error(`   Stack: ${stackLines.slice(0, 3).join('\n   ')}`);
                    }
                }
            }
        } catch (error) {
            logger.error(`❌ Erro ao ler pasta ${folder}: ${error.message}`);
        }
    }

    const adminCount = commandRegistry.commands.filter(c => c.admin).length;
    const publicCount = commandRegistry.commands.filter(c => !c.admin).length;
    
    logger.info(`✅ Carregados ${publicCount + adminCount} comandos (${publicCount} públicos, ${adminCount} admin)`);
    
    if (commandRegistry.commands.length === 0) {
        logger.error('❌ ATENÇÃO: Nenhum comando foi carregado! Verifique os arquivos.');
    }
}

function getCommandsForDeploy(includeAdmin = true) {
    const commands = includeAdmin 
        ? commandRegistry.commands 
        : commandRegistry.commands.filter(c => !c.admin);

    return commands.map(cmd => {
        const commandData = cmd.data.toJSON();
        
        if (cmd.admin && !commandData.default_member_permissions) {
            commandData.default_member_permissions = '8';
        }
        
        return commandData;
    });
}

function getCommandNames() {
    const names = new Set();
    
    for (const cmd of commandRegistry.commands) {
        const commandData = cmd.data.toJSON();
        
        if (commandData.options && commandData.options.some(opt => opt.type === 1)) {
            for (const option of commandData.options) {
                if (option.type === 1) {
                    names.add(`${commandData.name} ${option.name}`);
                }
            }
        } else {
            names.add(commandData.name);
        }
    }
    
    return Array.from(names);
}

function getCommand(name) {
    return commandRegistry.commands.find(cmd => {
        if (cmd.data.name === name) return true;
        
        const commandData = cmd.data.toJSON();
        if (commandData.options) {
            for (const option of commandData.options) {
                if (option.type === 1 && option.name === name.split(' ')[1] && commandData.name === name.split(' ')[0]) {
                    return true;
                }
            }
        }
        return false;
    });
}

function getAllCommands() {
    return commandRegistry.commands;
}

module.exports = {
    loadAllCommands,
    getCommandsForDeploy,
    getCommandNames,
    getCommand,
    getAllCommands,
    commandRegistry
};
