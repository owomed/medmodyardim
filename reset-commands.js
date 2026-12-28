require('dotenv').config();
const { REST, Routes } = require('discord.js');

const token = process.env.TOKEN || process.env.DISCORD_TOKEN;
const clientId = process.env.CLIENT_ID || process.env.APPLICATION_ID;
const guildId = process.env.GUILD_ID; // İsteğe bağlı

if (!token || !clientId) {
    console.error('TOKEN veya CLIENT_ID eksik.');
    process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(token);

(async () => {
    try {
        console.log('Global slash komutları siliniyor...');
        await rest.put(Routes.applicationCommands(clientId), { body: [] });

        if (guildId) {
            console.log(`Guild (${guildId}) slash komutları siliniyor...`);
            await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: [] });
        }

        console.log('Sıfırlama tamamlandı.');
    } catch (error) {
        console.error('Sıfırlama hatası:', error);
    }
})();
