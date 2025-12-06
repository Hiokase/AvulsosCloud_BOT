const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const UserLevel = require('../../database/models/UserLevel');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('Mostra o ranking de níveis do servidor')
        .addStringOption(option =>
            option.setName('tipo')
                .setDescription('Tipo de ranking')
                .setRequired(false)
                .addChoices(
                    { name: 'Level/XP', value: 'level' },
                    { name: 'Economia', value: 'economy' }
                )),
    async execute(interaction) {
        const type = interaction.options.getString('tipo') || 'level';
        const guildConfig = await getGuildConfig(interaction.guild.id);

        try {
            let leaderboard = [];
            let title = '';

            if (type === 'level') {
                leaderboard = await UserLevel.getLeaderboard(interaction.guild.id, 10);
                title = '🏆 Ranking de Níveis';
            } else {
                const UserEconomy = require('../../database/models/UserEconomy');
                leaderboard = await UserEconomy.getLeaderboard(interaction.guild.id, 10);
                title = '💰 Ranking de Economia';
            }

            if (leaderboard.length === 0) {
                const embed = await createEmbed({
                    title,
                    description: 'Ainda não há dados no ranking.',
                    color: guildConfig?.colors?.primary || '#3498db'
                }, interaction.guild.id);
                return await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            }

            const leaderboardText = await Promise.all(
                leaderboard.map(async (entry, index) => {
                    const user = await interaction.client.users.fetch(entry.user_id).catch(() => null);
                    const username = user ? user.tag : `ID: ${entry.user_id}`;
                    
                    if (type === 'level') {
                        return `**${index + 1}.** ${username} - Nível ${entry.level} (${entry.total_xp} XP)`;
                    } else {
                        return `**${index + 1}.** ${username} - ${entry.balance} moedas`;
                    }
                })
            );

            const embed = await createEmbed({
                title,
                description: leaderboardText.join('\n'),
                color: guildConfig?.colors?.primary || '#3498db'
            }, interaction.guild.id);

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await createEmbed({
                title: 'Erro',
                description: 'Erro ao carregar ranking.',
                color: guildConfig?.colors?.error || '#eb344c'
            }, interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

