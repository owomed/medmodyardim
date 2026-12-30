const {
    ActionRowBuilder,
    StringSelectMenuBuilder,
    SlashCommandBuilder,
    EmbedBuilder,
    ChannelType,
    ComponentType
} = require('discord.js');

const slashCommandData = new SlashCommandBuilder()
    .setName('help')
    .setDescription('Botun komutlarını gösterir.');

async function runHelp(client, source, isSlash) {
    const user = isSlash ? source.user : source.author;
    const allCommands = new Map();

    if (client?.slashCommands) {
        for (const [name, cmd] of client.slashCommands.entries()) {
            allCommands.set(String(name), cmd);
        }
    }
    if (client?.commands) {
        for (const [name, cmd] of client.commands.entries()) {
            const key = String(name);
            if (!allCommands.has(key)) {
                allCommands.set(key, cmd);
            }
        }
    }

    const commandOptions = [];
    const usedValues = new Set();

    for (const [key, command] of allCommands.entries()) {
        if (commandOptions.length >= 25) break;

        const rawName = (command?.data?.name || command?.name || key || '').toString().trim();
        if (!rawName || usedValues.has(rawName)) continue;
        usedValues.add(rawName);

        const rawDesc = (
            command?.data?.description ||
            command?.description ||
            'Açıklama yok.'
        ).toString().trim() || 'Açıklama yok.';

        commandOptions.push({
            label: rawName.slice(0, 100),
            description: rawDesc.slice(0, 100),
            value: rawName.slice(0, 100)
        });
    }

    if (commandOptions.length === 0) {
        const payload = { content: 'Yardım menüsü için komut bulunamadı.', flags: 64 };
        return source.reply(payload).catch(() => null);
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
            await source.reply({ embeds: [embed], components: [row] });
            sentMessage = await source.fetchReply();
        } else {
            sentMessage = await source.reply({ embeds: [embed], components: [row] });
        }
    } catch (error) {
        console.error('[HELP] Yardım menüsü gönderilirken hata oluştu:', error);
        if (isSlash && !source.replied && !source.deferred) {
            await source.reply({ content: 'Yardım menüsü gönderilemedi.', flags: 64 }).catch(() => null);
        }
        return;
    }

    if (!sentMessage) return;

    const filter = i => i.customId === 'select_commands' && i.user.id === user.id;

    try {
        const collector = sentMessage.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            filter,
            time: 60000
        });

        collector.on('collect', async i => {
            const selectedName = i.values[0];
            const selectedCommand =
                allCommands.get(selectedName) ||
                Array.from(allCommands.values()).find(
                    c => c?.data?.name === selectedName || c?.name === selectedName
                );

            if (!selectedCommand) {
                return i.reply({ content: 'Seçilen komut bulunamadı.', flags: 64 }).catch(() => null);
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

            await i.reply({ embeds: [infoEmbed], flags: 64 }).catch(() => null);
        });
    } catch (error) {
        console.error('[HELP] Collector hatası:', error);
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
