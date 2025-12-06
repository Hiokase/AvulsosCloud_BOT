const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');
const UserEconomy = require('../../database/models/UserEconomy');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: false,
    public: true,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('daily')
        .setDescription('Receba sua recompensa diária'),
    async execute(interaction) {
        const guildConfig = await getGuildConfig(interaction.guild.id);
        const economyConfig = guildConfig?.economy || {};
        const dailyAmount = economyConfig.dailyAmount || 100;

        try {
            const canClaim = await UserEconomy.canClaimDaily(interaction.guild.id, interaction.user.id);
            
            if (!canClaim) {
                const user = await UserEconomy.getOrCreate(interaction.guild.id, interaction.user.id);
                const lastDaily = new Date(user.last_daily);
                const now = new Date();
                const diffHours = 24 - ((now - lastDaily) / (1000 * 60 * 60));
                const hoursLeft = Math.ceil(diffHours);

                const embed = await errorEmbed(
                    `Você já coletou sua recompensa diária hoje!\nVolte em ${hoursLeft} hora(s).`,
                    interaction.guild.id
                );
                return await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
            }

            await UserEconomy.addBalance(interaction.guild.id, interaction.user.id, dailyAmount);
            await UserEconomy.setDaily(interaction.guild.id, interaction.user.id);

            const embed = await successEmbed(
                `✅ Você recebeu ${dailyAmount} moedas!\nUse novamente em 24 horas.`,
                interaction.guild.id
            );

            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        } catch (error) {
            const embed = await errorEmbed('Erro ao coletar recompensa diária.', interaction.guild.id);
            await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
        }
    }
};

