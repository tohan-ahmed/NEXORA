const { getGuild } = require("../db");

module.exports = async function onGuildMemberAdd(member) {
  try {
    const settings = await getGuild(member.guild.id);
    if (!settings.welcome_channel_id) return;
    const channel = await member.guild.channels.fetch(settings.welcome_channel_id).catch(() => null);
    if (!channel || !channel.isTextBased()) return;
    const text = (settings.welcome_message || "Welcome {user} to {server}!")
      .replaceAll("{user}", `${member}`)
      .replaceAll("{server}", member.guild.name);
    await channel.send({ content: text });
  } catch (error) {
    console.error("Welcome event failed:", error.message);
  }
};
