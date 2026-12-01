const { EmbedBuilder } = require("discord.js");
const { getGuild } = require("../db");

async function sendLog(guild, title, description) {
  try {
    const settings = await getGuild(guild.id);
    if (!settings.log_channel_id) return;
    const channel = await guild.channels.fetch(settings.log_channel_id).catch(() => null);
    if (!channel || !channel.isTextBased()) return;
    await channel.send({
      embeds: [new EmbedBuilder().setColor(0xe8a0c8).setTitle(title).setDescription(description).setTimestamp()]
    });
  } catch (error) {
    console.error("Log send failed:", error.message);
  }
}
module.exports = { sendLog };
