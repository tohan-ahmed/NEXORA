const {
  Client, GatewayIntentBits, Partials, Events
} = require("discord.js");
const config = require("./config");
const { initDb } = require("./db");
const commands = require("./commands/core");
const { registerAntiNuke } = require("./lib/antinuke");
const onGuildMemberAdd = require("./events/guildMemberAdd");
const onMessageCreate = require("./events/messageCreate");
const http = require("node:http");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember]
});

const commandMap = new Map(commands.map(command => [command.data.name, command]));

client.once(Events.ClientReady, readyClient => {
  console.log(`NEXORA online as ${readyClient.user.tag}`);
  console.log(`Connected to ${readyClient.guilds.cache.size} servers`);
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  const command = commandMap.get(interaction.commandName);
  if (!command) return;
  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`/${interaction.commandName} failed:`, error);
    const response = { content: "An unexpected error occurred. Please check bot permissions and try again.", ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(response).catch(() => {});
    else await interaction.reply(response).catch(() => {});
  }
});

client.on(Events.GuildMemberAdd, onGuildMemberAdd);
client.on(Events.MessageCreate, message => onMessageCreate(message).catch(err => console.error("XP event:", err.message)));
registerAntiNuke(client);

client.on("shardError", error => console.error("Discord shard error:", error));
client.on("error", error => console.error("Discord client error:", error));

async function start() {
  await initDb();
  const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, service: "NEXORA", status: client.isReady() ? "online" : "starting" }));
  });
  server.listen(config.port, "0.0.0.0", () => console.log(`Health server listening on ${config.port}`));
  await client.login(config.token);
}
start().catch(error => {
  console.error("NEXORA startup failed:", error);
  process.exit(1);
});
