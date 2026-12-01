
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  PermissionsBitField
} = require("discord.js");

const fs = require("fs");
const path = require("path");
const http = require("http");
const OWNER_ID = process.env.OWNER_ID;
const TOKEN = process.env.DISCORD_TOKEN;

if (!OWNER_ID || !TOKEN) {
  console.error("Missing OWNER_ID or DISCORD_TOKEN!");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers
  ]
});

// NPEX storage
const dataDir = path.join(__dirname, "../data");
const dataFile = path.join(dataDir, "npex.json");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

if (!fs.existsSync(dataFile)) {
  fs.writeFileSync(dataFile, JSON.stringify([], null, 2));
}

function loadNpex() {
  try {
    return JSON.parse(fs.readFileSync(dataFile, "utf8"));
  } catch {
    return [];
  }
}

function saveNpex(users) {
  fs.writeFileSync(dataFile, JSON.stringify(users, null, 2));
}

function isNpex(id) {
  return id === OWNER_ID || loadNpex().includes(id);
}

client.once("ready", () => {
  console.log(`NEXORA online as ${client.user.tag}`);
  console.log(`Main Owner: ${OWNER_ID}`);
  console.log(`Servers: ${client.guilds.cache.size}`);
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;

  const content = message.content.trim();
  if (!content) return;

  // Only Owner and NPEX users can use commands without prefix
  if (!isNpex(message.author.id)) return;

  const args = content.split(/\s+/);
  const command = args.shift().toLowerCase();

  try {
    // HELP
    if (command === "help") {
      return message.reply(
        "**NEXORA COMMANDS**\n" +
        "`ping` - Bot latency\n" +
        "`npex add @user` - Give NPEX\n" +
        "`npex remove @user` - Remove NPEX\n" +
        "`npex list` - Show NPEX users"
      );
    }

    // PING
    if (command === "ping") {
      return message.reply(
        `Pong! 🏓 ${client.ws.ping}ms`
      );
    }

    // NPEX MANAGEMENT
    if (command === "npex") {
      const action = (args.shift() || "").toLowerCase();
      const target =
        message.mentions.users.first() ||
        client.users.cache.get(args[0]);

      let users = loadNpex();

      if (action === "add") {
        if (!target) {
          return message.reply("Mention a user or provide their ID.");
        }

        if (target.bot) {
          return message.reply("Bots cannot receive NPEX.");
        }

        if (target.id === OWNER_ID) {
          return message.reply("Main Owner already has full access.");
        }

        if (users.includes(target.id)) {
          return message.reply("This user already has NPEX.");
        }

        users.push(target.id);
        saveNpex(users);

        return message.reply(
          `✅ ${target.tag} has received Global NPEX access!`
        );
      }

      if (action === "remove") {
        if (!target) {
          return message.reply("Mention a user or provide their ID.");
        }

        if (target.id === OWNER_ID) {
          return message.reply("Main Owner cannot be removed.");
        }

        if (!users.includes(target.id)) {
          return message.reply("This user does not have NPEX.");
        }

        users = users.filter(id => id !== target.id);
        saveNpex(users);

        return message.reply(
          `✅ NPEX removed from ${target.tag}.`
        );
      }

      if (action === "list") {
        const list = users.length
          ? users.map(id => `<@${id}> — \`${id}\``).join("\n")
          : "No NPEX users.";

        return message.reply(`**Global NPEX Users**\n${list}`);
      }

      return message.reply(
        "Usage: `npex add @user`, `npex remove @user`, `npex list`"
      );
    }

  } catch (error) {
    console.error(error);
    message.reply("An error occurred while executing this command.");
  }
});

client.on("error", console.error);
// Render HTTP Server
const PORT = process.env.PORT || 10000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("NEXORA Bot is running!");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`HTTP Server running on port ${PORT}`);
});
client.login(TOKEN);
