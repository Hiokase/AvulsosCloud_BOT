const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const os = require('os');
const { createEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('status')
        .setDescription('Mostra informações sobre o status do bot'),
    async execute(interaction) {
        const usedMemory = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
        const guildConfig = await getGuildConfig(interaction.guild.id);

        const statusEmbed = await createEmbed({
            title: 'Status do Bot',
            color: guildConfig.colors.success,
            fields: [
                { name: 'Ping', value: `${interaction.client.ws.ping}ms`, inline: true },
                { name: 'Uso de Memória', value: `${usedMemory}MB`, inline: true },
                { name: 'Versão do Discord.js', value: '14.15.0', inline: true },
                { name: 'Versão do Node.js', value: process.version, inline: true },
                { name: 'Sistema Operacional', value: os.platform(), inline: true },
                { name: 'Uptime', value: `${Math.floor(interaction.client.uptime / 1000 / 60)} minutos`, inline: true }
            ]
        });

        await interaction.reply({ embeds: [statusEmbed], flags: MessageFlags.Ephemeral });
    }
};

