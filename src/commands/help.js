const {
    ActionRowBuilder,
    StringSelectMenuBuilder,
    SlashCommandBuilder,
    EmbedBuilder,
    ChannelType
} = require('discord.js');

const slashCommandData = new SlashCommandBuilder()
    .setName('help')
    .setDescription('Botun komutlarını gösterir.');

async function runHelp(client, source, isSlash) {
    const user = isSlash ? source.user : source.author;
    const allCommands = new Map();

    if (client?.slashCommands) {
        for (const [name, cmd] of client.slashCommands.entries()) {
            allCommands.set(name, cmd);
        }
    }
    if (client?.commands) {
        for (const [name, cmd] of client.commands.entries()) {
            if (!allCommands.has(name)) {
                allCommands.set(name, cmd);
            }
        }
    }

    const validCommands = Array.from(allCommands.values()).filter(
        cmd => (cmd.data && cmd.data.description) || cmd.name
    );

    const commandOptions = validCommands.slice(0, 25).map(command => {
        const commandName = command.data ? command.data.name : command.name;
        const commandDescription =
            (command.data && command.data.description) ||
            command.description ||
            'Açıklama yok.';

        return {
            label: commandName.slice(0, 100),
            description: commandDescription.slice(0, 100),
            value: commandName.slice(0, 100)
        };
    });

    if (commandOptions.length === 0) {
        const payload = { content: 'Yardım menüsü için komut bulunamadı.', flags: 64 };
        return isSlash ? source.reply(payload) : source.reply(payload).catch(() => null);
    }

    const embed = new EmbedBuilder()
        .setTitle('MED Mod Yardım — Komut Menüsü')
        .setDescription(
            'Moderasyon, yardım, bilet ve başvuru/görüşme sistemleri tek botta birleşti. Detay görmek için aşağıdan bir komut seçin.'
        )
        .setColor(0x00ff00)
        .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('select_commands')
            .setPlaceholder('Komutları seçin')
            .addOptions(commandOptions)
    );

    let sentMessage;
    try {
        if (isSlash) {
            sentMessage = await source.reply({ embeds: [embed], components: [row], fetchReply: true });
        } else {
            sentMessage = await source.reply({ embeds: [embed], components: [row] });
        }
    } catch (error) {
        console.error('Yardım menüsü gönderilirken hata oluştu:', error);
        return;
    }

    const filter = i => i.customId === 'select_commands' && i.user.id === user.id;

    try {
        const collector = sentMessage.createMessageComponentCollector({
            filter,
            time: 60000
        });

        collector.on('collect', async i => {
            const selectedCommand = allCommands.get(i.values[0]);
            if (!selectedCommand) {
                return i.reply({ content: 'Seçilen komut bulunamadı.', flags: 64 });
            }

            const cmdName = selectedCommand.data ? selectedCommand.data.name : selectedCommand.name;
            const cmdDesc =
                (selectedCommand.data && selectedCommand.data.description) ||
                selectedCommand.description ||
                'Açıklama yok.';
            const aliases = Array.isArray(selectedCommand.aliases) && selectedCommand.aliases.length
                ? `\n**Takma adlar:** ${selectedCommand.aliases.join(', ')}`
                : '';

            const infoEmbed = new EmbedBuilder()
                .setTitle('Komut Bilgisi')
                .setDescription(`**Komut:** ${cmdName}\n**Açıklama:** ${cmdDesc}${aliases}`)
                .setColor(0x00ff00);

            await i.reply({ embeds: [infoEmbed], flags: 64 });
        });
    } catch (error) {
        console.error('Help collector hatası:', error);
    }
}

module.exports = {
    name: 'help',
    aliases: ['yardim', 'komutlar'],
    data: slashCommandData,

    async execute(clientOrSource, maybeMessage) {
        if (maybeMessage) {
            if (maybeMessage.channel?.type === ChannelType.DM) return;
            return runHelp(clientOrSource, maybeMessage, false);
        }
        const isSlash = typeof clientOrSource?.isChatInputCommand === 'function' && clientOrSource.isChatInputCommand();
        return runHelp(clientOrSource.client, clientOrSource, isSlash);
    },

    async interact(interaction) {
        return runHelp(interaction.client, interaction, true);
    }
};
