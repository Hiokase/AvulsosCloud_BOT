const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { successEmbed, errorEmbed } = require('../../utils/embeds');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('removecargoall')
        .setDescription('Remove um cargo específico de todos os membros do servidor')
        .addRoleOption(option =>
            option.setName('cargo')
                .setDescription('Cargo para remover de todos')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),
    async execute(interaction) {
        const role = interaction.options.getRole('cargo');

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const members = await interaction.guild.members.fetch();
            let count = 0;

            for (const member of members.values()) {
                if (member.roles.cache.has(role.id)) {
                    await member.roles.remove(role);
                    count++;
                }
            }

            const successMsg = successEmbed(`Cargo \`${role.name}\` removido com sucesso de \`${count}\` membros.`);
            const sentMessage = await interaction.editReply({ embeds: [successMsg] });
            
            setTimeout(() => {
                sentMessage.delete().catch(() => {});
            }, 5000);
        } catch (error) {
            console.error(`Erro ao remover cargos: ${error}`);
            await interaction.editReply({ embeds: [errorEmbed('Erro ao remover cargos. Tente novamente mais tarde.')] });
        }
    }
};

