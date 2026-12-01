const { REST, Routes } = require("discord.js");
const config = require("./config");
const commands = require("./commands/core");
const rest = new REST({ version: "10" }).setToken(config.token);

(async () => {
  try {
    const body = commands.map(command => command.data.toJSON());
    if (config.globalCommands) {
      await rest.put(Routes.applicationCommands(config.clientId), { body });
      console.log(`Registered ${body.length} global slash commands.`);
    } else {
      if (!config.guildId) throw new Error("Set GUILD_ID for fast guild command deployment, or GLOBAL_COMMANDS=true.");
      await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body });
      console.log(`Registered ${body.length} commands in guild ${config.guildId}.`);
    }
  } catch (error) {
    console.error("Command registration failed:", error);
    process.exitCode = 1;
  }
})();
