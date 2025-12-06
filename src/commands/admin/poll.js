const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');
const { createEmbed } = require('../../utils/embeds');
const Poll = require('../../database/models/Poll');
const { getGuildConfig } = require('../../utils/getConfig');

module.exports = {
    admin: true,
    public: false,
    type: 'command',
    data: new SlashCommandBuilder()
        .setName('poll')
        .setDescription('Cria uma enquete')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addStringOption(option =>
            option.setName('pergunta')
                .setDescription('Pergunta da enquete')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('opcoes')
                .setDescription('Opções separadas por vírgula (máx 10)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('duracao')
                .setDescription('Duração (ex: 1h, 1d) - opcional')
                .setRequired(false)),
    async execute(interaction) {
        const question = interaction.options.getString('pergunta');
        const optionsStr = interaction.options.getString('opcoes');
        const duration = interaction.options.getString('duracao');
        const guildConfig = await getGuildConfig(interaction.guild.id);

        try {
            const options = optionsStr.split(',').map(opt => opt.trim()).filter(opt => opt);
            
            if (options.length < 2 || options.length > 10) {
                return await interaction.reply({
                    embeds: [await createEmbed({
                        title: 'Erro',
                        description: 'A enquete deve ter entre 2 e 10 opções.',
                        color: guildConfig?.colors?.error || '#eb344c'
                    }, interaction.guild.id)],
                    flags: MessageFlags.Ephemeral
                });
            }

            let endsAt = null;
            if (duration) {
                const timeMatch = duration.match(/(\d+)([mhdw])/);
                if (timeMatch) {
                    const amount = parseInt(timeMatch[1]);
                    const unit = timeMatch[2];
                    endsAt = new Date();
                    
                    if (unit === 'm') endsAt.setMinutes(endsAt.getMinutes() + amount);
                    else if (unit === 'h') endsAt.setHours(endsAt.getHours() + amount);
                    else if (unit === 'd') endsAt.setDate(endsAt.getDate() + amount);
                    else if (unit === 'w') endsAt.setDate(endsAt.getDate() + (amount * 7));
                }
            }

            const embed = await createEmbed({
                title: '📊 Enquete',
                description: question,
                color: guildConfig?.colors?.primary || '#3498db',
                fields: options.map((opt, index) => ({
                    name: `Opção ${index + 1}`,
                    value: opt,
                    inline: false
                })),
                footer: endsAt ? { text: `Termina em: ${endsAt.toLocaleString('pt-BR')}` } : undefined
            }, interaction.guild.id);

            const buttons = options.slice(0, 5).map((opt, index) => 
                new ButtonBuilder()
                    .setCustomId(`poll_vote_${interaction.id}_${index}`)
                    .setLabel(`${index + 1}. ${opt.substring(0, 80)}`)
                    .setStyle(ButtonStyle.Primary)
            );

            const rows = [];
            for (let i = 0; i < buttons.length; i += 5) {
                rows.push(new ActionRowBuilder().addComponents(buttons.slice(i, i + 5)));
            }

            const message = await interaction.channel.send({ embeds: [embed], components: rows });

            await Poll.create(
                interaction.guild.id,
                interaction.channel.id,
                message.id,
                question,
                options,
                endsAt,
                interaction.user.id
            );

            await interaction.reply({
                content: '✅ Enquete criada com sucesso!',
                flags: MessageFlags.Ephemeral
            });
        } catch (error) {
            await interaction.reply({
                embeds: [await createEmbed({
                    title: 'Erro',
                    description: 'Erro ao criar enquete.',
                    color: guildConfig?.colors?.error || '#eb344c'
                }, interaction.guild.id)],
                flags: MessageFlags.Ephemeral
            });
        }
    }
};

