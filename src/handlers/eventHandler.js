const { readdirSync } = require('fs');
const logger = require('../utils/logger');

function loadEvents(client) {
    const eventFiles = readdirSync('./src/events').filter(file => file.endsWith('.js'));
    let eventCount = 0;

    for (const file of eventFiles) {
        try {
            const event = require(`../events/${file}`);
            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args));
            } else {
                client.on(event.name, (...args) => event.execute(...args));
            }
            eventCount++;
        } catch (error) {
            logger.error(`Erro ao carregar evento ${file}: ${error.message}`);
        }
    }

    logger.success(`${eventCount} eventos carregados com sucesso`);
}

module.exports = { loadEvents };

