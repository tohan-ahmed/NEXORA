
require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder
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

// ANTINUKE CONFIGURATION
const antiNukeFile = path.join(dataDir, "antinuke.json");

if (!fs.existsSync(antiNukeFile)) {
  fs.writeFileSync(antiNukeFile, JSON.stringify({}, null, 2));
}

function loadAntiNuke() {
  try {
    return JSON.parse(fs.readFileSync(antiNukeFile, "utf8"));
  } catch {
    return {};
  }
}

function saveAntiNuke(config) {
  fs.writeFileSync(antiNukeFile, JSON.stringify(config, null, 2));
}

async function setupSecurityRoles(guild) {
  const me = await guild.members.fetch(client.user.id);

  if (!me.permissions.has([
    PermissionsBitField.Flags.ManageRoles,
    PermissionsBitField.Flags.ViewAuditLog
  ])) {
    throw new Error("Bot needs Manage Roles and View Audit Log permissions.");
  }

  const botHighest = me.roles.highest;

  if (botHighest.position < 3) {
    throw new Error("Move the bot role higher in Server Role Settings.");
  }

  const roleNames = [
    "NEXORA Prime Security™",
    "NEXORA Unbypassable Security™"
  ];

  const roles = [];

  for (const name of roleNames) {
    let role = guild.roles.cache.find(r => r.name === name);

    if (!role) {
      role = await guild.roles.create({
        name,
        color: "#e8a0c8",
        permissions: [],
        hoist: true,
        mentionable: false,
        reason: "NEXORA AntiNuke setup"
      });
    }

    roles.push(role);
  }

  await guild.roles.setPositions([
    { id: roles[0].id, position: botHighest.position - 1 },
    { id: roles[1].id, position: botHighest.position - 2 }
  ]);

  return roles;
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
  const embed = new EmbedBuilder()
    .setColor("#ff263b")
    .setTitle("Hey, I'm NEXORA")
    .setDescription(
      "A growing Discord bot for server management and security.\n\n" +
      "• Command Access: Owner & NPEX\n" +
      "• Total Commands: 5\n" +
      "• Choose a module below to explore commands."
    )
    .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
    .addFields({
      name: "Available Modules",
      value:
        "🛡️ » General\n" +
        "👑 » NPEX Management"
    })
    .addFields({
  name: "Links",
  value:
    "[Invite Me](https://discord.com/oauth2/authorize?client_id=1577311468096069662&permissions=84992&scope=bot%20applications.commands)\n" +
    "[Support Server](https://discord.gg/rUwzvSR5v)"
})
    .setFooter({ text: "NEXORA Development • Designed for your server" });

  const menu = new StringSelectMenuBuilder()
    .setCustomId("nexora_help_module")
    .setPlaceholder("Select Module From Here")
    .addOptions(
      {
        label: "General",
        description: "Basic bot commands",
        value: "general",
        emoji: "🌐"
      },
      {
        label: "NPEX Management",
        description: "Manage global NPEX access",
        value: "npex",
        emoji: "👑"
      }
    );

  const row = new ActionRowBuilder().addComponents(menu);

  return message.reply({
    embeds: [embed],
    components: [row]
  });
}


    // PING
    if (command === "ping") {
      return message.reply(
        `Pong! 🏓 ${client.ws.ping}ms`
      );
    }

// ANTINUKE COMMANDS
if (command === "antinuke") {
  const action = (args.shift() || "").toLowerCase();
  const config = loadAntiNuke();

  if (action === "on") {
    try {
      await setupSecurityRoles(message.guild);

      config[message.guild.id] = {
        enabled: true,
        enabledAt: new Date().toISOString()
      };

      saveAntiNuke(config);

      return message.reply(
        "🛡️ **NEXORA AntiNuke Enabled!**\n\n" +
        "✅ NEXORA Prime Security™\n" +
        "✅ NEXORA Unbypassable Security™\n" +
        "✅ Security roles created and positioned."
      );
    } catch (error) {
      console.error("AntiNuke setup error:", error);
      return message.reply(`❌ Setup failed: ${error.message}`);
    }
  }

  if (action === "off") {
    config[message.guild.id] = { enabled: false };
    saveAntiNuke(config);

    return message.reply(
      "⚠️ NEXORA AntiNuke has been disabled. Security roles were not deleted."
    );
  }

  if (action === "status") {
    const enabled = config[message.guild.id]?.enabled === true;

    return message.reply(
      `🛡️ **NEXORA AntiNuke Status:** ${enabled ? "🟢 ON" : "🔴 OFF"}`
    );
  }

  return message.reply(
    "Usage: `antinuke on`, `antinuke off`, `antinuke status`"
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

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isStringSelectMenu()) return;
  if (interaction.customId !== "nexora_help_module") return;

  let embed = new EmbedBuilder().setColor("#ff263b");

  if (interaction.values[0] === "general") {
    embed
      .setTitle("🌐 NEXORA — General")
      .setDescription(
        "`help` — Show help menu\n" +
        "`ping` — Check bot latency"
      );
  }

  if (interaction.values[0] === "npex") {
    embed
      .setTitle("👑 NEXORA — NPEX Management")
      .setDescription(
        "`npex add @user` — Give NPEX\n" +
        "`npex remove @user` — Remove NPEX\n" +
        "`npex list` — Show NPEX users"
      );
  }

  await interaction.update({ embeds: [embed] });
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
console.log("Starting Discord login...");

client.login(TOKEN)
  .then(() => {
    console.log("Discord login successful!");
  })
  .catch(error => {
    console.error("DISCORD LOGIN FAILED:", error);
  });
