const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
  ChannelType
} = require('discord.js');

const slashCommandData = new SlashCommandBuilder()
  .setName('şikayet')
  .setDescription('Üst yetkililere iletmek için bir şikayet butonu gönderir.');

module.exports = {
  name: 'şikayet',
  aliases: ['sikayet', 'ustyetkili'],
  data: slashCommandData,

  async execute(clientOrInteraction, maybeMessage) {
    const isPrefix = Boolean(maybeMessage);
    const source = isPrefix ? maybeMessage : clientOrInteraction;
    const client = isPrefix ? clientOrInteraction : source.client;

    if (isPrefix && source.channel?.type === ChannelType.DM) {
      return;
    }

    const isSlash = !isPrefix && typeof source.isChatInputCommand === 'function' && source.isChatInputCommand();

    const targetChannelId =
      client?.config?.GORUSME_CONFIG?.channelId || '1243477348746268734';
    const targetChannel =
      client.channels.cache.get(targetChannelId) ||
      await client.channels.fetch(targetChannelId).catch(() => null);

    if (!targetChannel) {
      const msg = 'Hedef kanal bulunamadı.';
      if (isSlash) {
        return source.reply({ content: msg, flags: 64 });
      }
      return source.reply(msg).catch(() => null);
    }

    const textMessage = `
\`\`\`diff
- Bir yetkilinin size gereksiz bir şekilde ceza verdiğini veya yanlış anladığını mı düşünüyorsunuz?
\`\`\`
\`\`\`yaml
=> Ya da bir konu hakkında şikayetiniz mi var?
\`\`\`
\`\`\`diff
+ Bunu üst kademedeki yetkililere iletmek için aşağıdan \`Üst Yetkiliyle Görüş\` butonuna basabilirsiniz.
\`\`\`
    `;

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('görüş')
        .setLabel('Üst Yetkiliyle Görüş')
        .setStyle(ButtonStyle.Danger)
    );

    try {
      await targetChannel.send({
        content: textMessage,
        components: [row]
      });

      if (isSlash) {
        await source.reply({
          content: `Mesaj başarıyla ${targetChannel} kanalına gönderildi.`,
          flags: 64
        });
      } else {
        await source.react('✅').catch(() => null);
      }
    } catch (error) {
      console.error('Mesaj gönderme hatası:', error);
      const errMsg = 'Mesaj gönderilirken bir hata oluştu.';
      if (isSlash) {
        if (source.deferred || source.replied) {
          await source.followUp({ content: errMsg, flags: 64 }).catch(() => null);
        } else {
          await source.reply({ content: errMsg, flags: 64 }).catch(() => null);
        }
      } else {
        await source.reply(errMsg).catch(() => null);
      }
    }
  },

  async interact(interaction) {
    return this.execute(interaction);
  }
};
