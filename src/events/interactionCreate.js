const { handleInteraction } = require('../handlers/interactionHandler');

module.exports = {
    name: 'interactionCreate',
    async execute(interaction) {
        await handleInteraction(interaction, interaction.client);
    }
};

