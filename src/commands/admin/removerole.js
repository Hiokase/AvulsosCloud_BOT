const { SlashCommandBuilder, PermissionFlagsBits, ActionRowBuilder, StringSelectMenuBuilder, MessageFlags } = require('discord.js');
const { createEmbed, successEmbed, errorEmbed } = require('../../utils/embeds');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('removerole')
        .setDescription('Remove um cargo de um usuário')
        .addUserOption(option =>
            option.setName('usuario')
                .setDescription('Usuário para remover o cargo')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
    async execute(interaction) {
        const user = interaction.options.getUser('usuario');
        const member = await interaction.guild.members.fetch(user.id);

        const guildConfig = await getGuildConfig(interaction.guild.id);
        
        if (member.roles.cache.size === 1) {
            return interaction.reply({ embeds: [await errorEmbed(`${user.username} não possui cargos para remover.`, interaction.guild.id)], flags: MessageFlags.Ephemeral });
        }

        const userRoles = member.roles.cache.filter(role => role.id !== interaction.guild.id);
        const options = userRoles.map(role => ({
            label: role.name,
            value: role.id,
        }));

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId(`removerole_${user.id}`)
            .setPlaceholder('Selecione um cargo para remover...')
            .addOptions(options.slice(0, 25));

        const row = new ActionRowBuilder().addComponents(selectMenu);
        const selectEmbed = await createEmbed({
            title: 'Remova um cargo',
            description: `Selecione um cargo para remover de ${user.username}.`,
            color: guildConfig.colors.error
        }, interaction.guild.id);

        const response = await interaction.reply({ embeds: [selectEmbed], components: [row], flags: MessageFlags.Ephemeral });
        const selectMessage = await response.fetch();
        const filter = (i) => i.customId === `removerole_${user.id}` && i.user.id === interaction.user.id;
        const collector = selectMessage.createMessageComponentCollector({ filter, time: 30000 });

        collector.on('collect', async i => {
            const selectedRole = userRoles.get(i.values[0]);
            await member.roles.remove(selectedRole);
            const successMsg = await successEmbed(`Cargo ${selectedRole.name} removido de ${user.username}.`, interaction.guild.id);
            await i.update({ embeds: [successMsg], components: [], flags: MessageFlags.Ephemeral });
            collector.stop();
        });

        collector.on('end', async () => {
            await selectMessage.edit({ components: [] }).catch(() => {});
        });
    }
};

