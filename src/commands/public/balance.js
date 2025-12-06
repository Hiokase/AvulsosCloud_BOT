const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const UserEconomy = require('../../database/models/UserEconomy');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('balance')
        .setDescription('Mostra seu saldo de moedas')
        .addUserOption(option =>
            option.setName('membro')
                .setDescription('Membro para ver saldo (opcional)')
                .setRequired(false)),
    async execute(interaction) {
        const targetUser = interaction.options.getUser('membro') || interaction.user;
        const guildConfig = await getGuildConfig(interaction.guild.id);
        
        const userEconomy = await UserEconomy.getOrCreate(interaction.guild.id, targetUser.id);

        const embed = await createEmbed({
            title: `💰 Saldo de ${targetUser.tag}`,
            description: `**Moedas:** ${userEconomy.balance}`,
            color: guildConfig?.colors?.primary || '#3498db',
            thumbnail: { url: targetUser.displayAvatarURL() }
        }, interaction.guild.id);

        await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }
};

