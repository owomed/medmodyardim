const fs = require('fs');
const path = require('path');
const { Collection, REST, Routes } = require('discord.js');

let slashSynced = false;

async function syncGlobalSlashCommands(slashCommands) {
    if (slashSynced) return;
    slashSynced = true;

    const token = process.env.TOKEN || process.env.DISCORD_TOKEN;
    const clientId = process.env.CLIENT_ID || process.env.APPLICATION_ID;

    if (!token || !clientId) {
        console.warn('[UYARI] Slash komut kaydı atlandı: TOKEN/DISCORD_TOKEN veya CLIENT_ID/APPLICATION_ID eksik.');
        return;
    }

    const uniqueMap = new Map();
    for (const cmd of slashCommands) {
        const json = cmd.data.toJSON();
        if (uniqueMap.has(json.name)) {
            console.warn(`[UYARI] PUT öncesi tekrarlanan slash komut atlandı: /${json.name}`);
            continue;
        }
        uniqueMap.set(json.name, json);
    }

    const body = Array.from(uniqueMap.values());
    const rest = new REST({ version: '10' }).setToken(token);

    try {
        await rest.put(Routes.applicationCommands(clientId), { body });
        console.log(`Global slash komutları senkronize edildi (${body.length} komut).`);
    } catch (error) {
        slashSynced = false; // Hata olursa sonraki açılışta tekrar deneyebilsin
        console.error('[HATA] Global slash komutları kaydedilemedi:', error);
    }
}

module.exports = (client) => {
    client.commands = new Collection();
    client.slashCommands = new Collection();

    // 1. Olayları (Events) Yükle
    const eventsPath = path.join(__dirname, 'events');
    if (fs.existsSync(eventsPath)) {
        const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

        for (const file of eventFiles) {
            const filePath = path.join(eventsPath, file);
            let event;
            try {
                event = require(filePath);
            } catch (err) {
                console.error(`[HATA] ${file} yüklenemedi:`, err);
                continue;
            }

            const eventName = file.replace('.js', '');
            const eventHandler = event.execute || event;

            if (typeof eventHandler !== 'function') {
                console.warn(`[UYARI] ${file} dosyası geçerli bir olay işleyici değil. Yüklenmedi.`);
                continue;
            }

            const runner = (...args) => {
                if (event.execute) {
                    return eventHandler(...args, client);
                }
                if (eventName === 'interactionCreate' && args.length === 1) {
                    return eventHandler(client, args[0]);
                }
                return eventHandler(client, ...args);
            };

            if (event.once) {
                client.once(eventName, runner);
            } else {
                client.on(eventName, runner);
            }
            console.log(`Olay yüklendi: ${eventName}`);
        }
    }

    // 2. Komutları Yükle
    const commandsPath = path.join(__dirname, 'commands');
    const slashPayload = [];
    const seenSlashNames = new Set();

    if (fs.existsSync(commandsPath)) {
        const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

        for (const file of commandFiles) {
            const filePath = path.join(commandsPath, file);
            let command;
            try {
                command = require(filePath);
            } catch (err) {
                console.error(`[HATA] ${file} komutu yüklenemedi:`, err);
                continue;
            }

            if (command.data && command.data.name && typeof command.data.toJSON === 'function') {
                const slashName = command.data.name;
                if (seenSlashNames.has(slashName)) {
                    console.warn(`[UYARI] Çakışan slash komut atlandı: /${slashName} (${file})`);
                } else {
                    seenSlashNames.add(slashName);
                    client.slashCommands.set(slashName, command);
                    slashPayload.push(command);
                    console.log(`Slash Komut yüklendi: ${slashName}`);
                }
            }

            if ('name' in command && 'execute' in command) {
                client.commands.set(command.name, command);
                console.log(`Normal Komut yüklendi: ${command.name}`);
            }

            if (!command.data && !('name' in command)) {
                console.warn(`[UYARI] ${file} dosyasında geçerli komut verisi eksik. Bu komut yüklenmedi.`);
            }
        }
    }

    // 3. Yardımcı Modülleri Yükle
    const utilsPath = path.join(__dirname, 'utils');
    if (fs.existsSync(utilsPath)) {
        const utilityFiles = fs.readdirSync(utilsPath).filter(file => file.endsWith('.js'));

        for (const file of utilityFiles) {
            const filePath = path.join(utilsPath, file);
            try {
                const mod = require(filePath);
                if (typeof mod === 'function') {
                    mod(client);
                    console.log(`Yardımcı modül yüklendi: ${file}`);
                } else {
                    console.warn(`[UYARI] ${file} fonksiyon değil, atlandı.`);
                }
            } catch (err) {
                console.error(`[HATA] ${file} yardımcı modülü yüklenemedi:`, err);
            }
        }
    }

    // 4. Tek seferlik Global Slash Senkronizasyonu
    const triggerSync = () => syncGlobalSlashCommands(slashPayload);
    client.once('clientReady', triggerSync);
    client.once('ready', triggerSync);
};
