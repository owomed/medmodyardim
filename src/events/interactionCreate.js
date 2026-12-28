const {
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    PermissionsBitField
} = require('discord.js');
const { createWriteStream, mkdirSync } = require('fs');

const colorRolesCommand = require('../commands/colorRoles');
const infoRolesCommand = require('../commands/infoRoles');

let ticketCounter = 1;

async function safeReply(interaction, payload) {
    if (interaction.replied || interaction.deferred) {
        return interaction.followUp(payload).catch(() => null);
    }
    return interaction.reply(payload).catch(() => null);
}

module.exports = async (clientOrInteraction, maybeInteraction) => {
    // Hem (client, interaction) hem yanlışlıkla (interaction) çağrılmasına karşı koruma
    const interaction = maybeInteraction ?? (clientOrInteraction?.user ? clientOrInteraction : null);
    const client = maybeInteraction ? clientOrInteraction : interaction?.client;

    if (!interaction) {
        console.error('[HATA] interactionCreate eventi, tanımsız bir etkileşimle tetiklendi.');
        return;
    }

    // --- ÖNCELİK 1: Slash / Chat Input Komutları ---
    if (interaction.isChatInputCommand() || interaction.isCommand()) {
        const command =
            client?.slashCommands?.get(interaction.commandName) ||
            client?.commands?.get(interaction.commandName);

        if (!command) {
            console.error(`[HATA] ${interaction.commandName} adında bir komut bulunamadı.`);
            await safeReply(interaction, { content: 'Bu komutu çalıştırırken bir hata oluştu!', ephemeral: true });
            return;
        }

        try {
            if (typeof command.interact === 'function') {
                await command.interact(interaction);
            } else if (typeof command.execute === 'function') {
                await command.execute(interaction);
            } else {
                console.error(`[UYARI] ${interaction.commandName} komut dosyasında 'interact' veya 'execute' metotları bulunamadı.`);
                await safeReply(interaction, { content: 'Bu komutu çalıştıramıyorum, geliştirici ile iletişime geçin.', ephemeral: true });
            }
        } catch (error) {
            console.error(error);
            await safeReply(interaction, { content: 'Bu komutu çalıştırırken bir hata oluştu!', ephemeral: true });
        }
        return;
    }

    // --- ÖNCELİK 2: Select Menu ve Button Etkileşimleri ---
    if (!interaction.isAnySelectMenu() && !interaction.isButton()) {
        return;
    }

    const customId = interaction.customId;
    const req = customId.split('_')[0];

    // --- SELECT MENU ---
    if (interaction.isStringSelectMenu()) {
        if (customId === 'colorSelect') {
            await colorRolesCommand.handleInteraction(client, interaction);
            return;
        }

        if (customId === 'BilgiSelect') {
            await infoRolesCommand.handleInteraction(client, interaction);
            return;
        }
    }

    // --- BUTTON (Ticket Sistemi) ---
    if (interaction.isButton()) {
        const categoryId = '1268509251911811175';

        switch (req) {
            case 'createTicket': {
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);

                const existingTicket = interaction.guild.channels.cache.find(
                    c => c.type === ChannelType.GuildText &&
                        c.topic &&
                        c.topic.includes(`Bilet ${interaction.user.username}`) &&
                        !c.name.startsWith('closed-')
                );

                if (existingTicket) {
                    return safeReply(interaction, { content: `Zaten açık bir biletiniz var: <#${existingTicket.id}>`, ephemeral: true });
                }

                const channel = await interaction.guild.channels.create({
                    name: `ticket-${ticketCounter}`,
                    type: ChannelType.GuildText,
                    topic: `Bilet ${interaction.user.username} tarafından oluşturuldu. ${new Date().toLocaleString()}`,
                    permissionOverwrites: [
                        {
                            id: interaction.guild.id,
                            deny: [PermissionsBitField.Flags.ViewChannel]
                        },
                        {
                            id: interaction.user.id,
                            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles]
                        },
                        {
                            id: client.user.id,
                            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles]
                        }
                    ],
                    parent: categoryId
                });

                ticketCounter++;

                const ticketEmbed = new EmbedBuilder()
                    .setColor('Green')
                    .setAuthor({ name: `Biletiniz başarıyla oluşturuldu ${interaction.user.username} ✅` })
                    .setDescription('*Mevcut bileti kapatmak için aşağıdaki butona tıklayın, dikkat geri dönemeyeceksiniz!*');

                await channel.send(`<@${interaction.user.id}>`);
                const closeButton = new ButtonBuilder()
                    .setStyle(ButtonStyle.Danger)
                    .setLabel('Bu bileti kapat')
                    .setCustomId(`closeTicket_${interaction.user.id}`);

                const row = new ActionRowBuilder().addComponents(closeButton);

                return safeReply(interaction, { content: `Biletiniz Açıldı <#${channel.id}> ✅`, components: [row], ephemeral: true });
            }

            case 'closeTicket': {
                const userId = customId.split('_')[1];
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', ephemeral: true });

                await channel.edit({
                    permissionOverwrites: [
                        {
                            id: interaction.guild.id,
                            deny: [PermissionsBitField.Flags.ViewChannel]
                        },
                        {
                            id: userId,
                            deny: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles]
                        },
                        {
                            id: client.user.id,
                            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles]
                        }
                    ],
                    name: channel.name.startsWith('closed-') ? channel.name : `closed-${channel.name}`
                });

                const ticketEmbed = new EmbedBuilder()
                    .setColor('Red')
                    .setAuthor({ name: `${interaction.user.username} bu bileti kapatmaya karar verdi ❌` })
                    .setDescription('*Bileti kalıcı olarak silmek veya bileti yeniden açmak için aşağıdaki butona tıklayın.*');

                const reopenButton = new ButtonBuilder().setStyle(ButtonStyle.Success).setLabel('Bu bileti yeniden aç').setCustomId(`reopenTicket_${userId}`);
                const saveButton = new ButtonBuilder().setStyle(ButtonStyle.Success).setLabel('Bu bileti kaydet').setCustomId(`saveTicket_${userId}`);
                const deleteButton = new ButtonBuilder().setStyle(ButtonStyle.Danger).setLabel('Bu bileti sil').setCustomId('deleteTicket');
                const row = new ActionRowBuilder().addComponents(reopenButton, saveButton, deleteButton);

                return safeReply(interaction, { embeds: [ticketEmbed], components: [row] });
            }

            case 'reopenTicket': {
                const userId = customId.split('_')[1];
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', ephemeral: true });

                await channel.edit({
                    permissionOverwrites: [
                        {
                            id: interaction.guild.id,
                            deny: [PermissionsBitField.Flags.ViewChannel]
                        },
                        {
                            id: userId,
                            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles]
                        },
                        {
                            id: client.user.id,
                            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.AttachFiles]
                        }
                    ],
                    name: channel.name.replace('closed-', '')
                });

                const ticketEmbed = new EmbedBuilder()
                    .setColor('Green')
                    .setAuthor({ name: 'Bilet yeniden açıldı ✅' })
                    .setDescription('*Mevcut bileti kapatmak için aşağıdaki butona tıklayın, dikkat geri dönemeyeceksiniz!*');

                const closeButton = new ButtonBuilder().setStyle(ButtonStyle.Danger).setLabel('Bu bileti kapat').setCustomId(`closeTicket_${userId}`);
                const row = new ActionRowBuilder().addComponents(closeButton);

                return safeReply(interaction, { embeds: [ticketEmbed], components: [row] });
            }

            case 'deleteTicket': {
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', ephemeral: true });
                return channel.delete();
            }

            case 'saveTicket': {
                const userId = customId.split('_')[1];
                client?.emit('ticketsLogs', req, interaction.guild, interaction.user);
                const channel = interaction.guild.channels.cache.get(interaction.channelId);
                if (!channel) return safeReply(interaction, { content: 'Kanal bulunamadı.', ephemeral: true });

                await interaction.deferReply({ ephemeral: true });

                const messages = await channel.messages.fetch({ limit: 100 });
                const ticketMessages = messages.filter(msg => !msg.author.bot).map(m => {
                    const date = new Date(m.createdTimestamp).toLocaleString();
                    const user = `${m.author.tag}${m.author.id === userId ? ' (ticket creator)' : ''}`;
                    return `${date} - ${user} : ${m.attachments.size > 0 ? m.attachments.first().proxyURL : m.content}`;
                }).reverse().join('\n');

                const fileContent = ticketMessages.length > 0
                    ? `Kullanıcı bileti ${userId} (channel #${channel.name})\n\n${ticketMessages}\n\nLogs ${new Date().toLocaleString()}`
                    : 'Bu bilette mesaj yok.';

                mkdirSync('./data', { recursive: true });
                const ticketID = Date.now();
                const fileName = `./data/ticket-${ticketID}.txt`;

                await new Promise((resolve, reject) => {
                    const stream = createWriteStream(fileName);
                    stream.on('finish', resolve);
                    stream.on('error', reject);
                    stream.write(fileContent);
                    stream.end();
                });

                await interaction.followUp({ files: [fileName], ephemeral: true });
                break;
            }
        }
    }
};
