require("dotenv").config();

const required = ["DISCORD_TOKEN", "CLIENT_ID", "OWNER_ID", "DATABASE_URL"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.CLIENT_ID,
  ownerId: process.env.OWNER_ID,
  databaseUrl: process.env.DATABASE_URL,
  databaseSsl: process.env.DATABASE_SSL === "true",
  globalCommands: process.env.GLOBAL_COMMANDS === "true",
  guildId: process.env.GUILD_ID || "",
  port: Number(process.env.PORT || 10000)
};
