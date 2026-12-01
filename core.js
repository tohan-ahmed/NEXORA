const {
  SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits,
  ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle
} = require("discord.js");
const { pool, getGuild } = require("../db");
const { isBotOwner } = require("../lib/owners");

const commands = [
  {
    data: new SlashCommandBuilder().setName("help").setDescription("Show NEXORA commands"),
    async execute(i) {
      const e = new EmbedBuilder().setColor(0xe8a0c8).setTitle("NEXORA • Help")
        .setDescription("Public Discord security and community bot.")
        .addFields(
          { name: "General", value: "`/help` `/ping` `/serverinfo` `/userinfo`" },
          { name: "Moderation", value: "`/ban` `/kick` `/timeout` `/warn` `/warnings`" },
          { name: "Security", value: "`/antinuke` `/setlogs`" },
          { name: "Community", value: "`/welcome` `/ticket` `/daily` `/balance` `/rank`" },
          { name: "Bot Owner", value: "`/owner` (Main/Extra Owner only)" }
        );
      await i.reply({ embeds: [e], ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName("ping").setDescription("Check bot latency"),
    async execute(i) { await i.reply(`🏓 Pong! ${i.client.ws.ping}ms`); }
  },
  {
    data: new SlashCommandBuilder().setName("serverinfo").setDescription("Show this server's information"),
    async execute(i) {
      const g = i.guild;
      await i.reply({ embeds: [new EmbedBuilder().setColor(0xe8a0c8).setTitle(g.name)
        .setThumbnail(g.iconURL()).addFields(
          { name: "Members", value: String(g.memberCount), inline: true },
          { name: "Created", value: `<t:${Math.floor(g.createdTimestamp/1000)}:D>`, inline: true }
        )] });
    }
  },
  {
    data: new SlashCommandBuilder().setName("userinfo").setDescription("Show a member's information")
      .addUserOption(o => o.setName("user").setDescription("Member to inspect").setRequired(false)),
    async execute(i) {
      const user = i.options.getUser("user") || i.user;
      const member = await i.guild.members.fetch(user.id).catch(() => null);
      await i.reply({ embeds: [new EmbedBuilder().setColor(0xe8a0c8).setTitle(user.tag)
        .setThumbnail(user.displayAvatarURL()).addFields(
          { name: "User ID", value: user.id },
          { name: "Joined", value: member ? `<t:${Math.floor(member.joinedTimestamp/1000)}:R>` : "Not in server" }
        )] });
    }
  },
  {
    data: new SlashCommandBuilder().setName("owner").setDescription("Manage global extra bot owners")
      .addSubcommand(s => s.setName("add").setDescription("Add a global extra owner")
        .addUserOption(o => o.setName("user").setDescription("User").setRequired(true)))
      .addSubcommand(s => s.setName("remove").setDescription("Remove a global extra owner")
        .addUserOption(o => o.setName("user").setDescription("User").setRequired(true)))
      .addSubcommand(s => s.setName("list").setDescription("List global extra owners")),
    async execute(i) {
      if (i.user.id !== require("../config").ownerId) return i.reply({ content: "Only the Main Owner can manage Extra Owners.", ephemeral: true });
      const sub = i.options.getSubcommand();
      if (sub === "add") {
        const user = i.options.getUser("user");
        if (user.id === require("../config").ownerId) return i.reply({ content: "That user is already the Main Owner.", ephemeral: true });
        await pool.query("INSERT INTO extra_owners (user_id, added_by) VALUES ($1,$2) ON CONFLICT (user_id) DO NOTHING", [user.id, i.user.id]);
        return i.reply({ content: `✅ ${user.tag} added as a global Extra Owner.`, ephemeral: true });
      }
      if (sub === "remove") {
        const user = i.options.getUser("user");
        await pool.query("DELETE FROM extra_owners WHERE user_id=$1", [user.id]);
        return i.reply({ content: `✅ Removed ${user.tag} from Extra Owners (if listed).`, ephemeral: true });
      }
      const { rows } = await pool.query("SELECT user_id FROM extra_owners ORDER BY added_at");
      return i.reply({ content: `**Main Owner:** <@${require("../config").ownerId}>\n**Extra Owners:** ${rows.length ? rows.map(r => `<@${r.user_id}>`).join(", ") : "None"}`, ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName("antinuke").setDescription("Configure AntiNuke for this server")
      .addSubcommand(s => s.setName("on").setDescription("Enable AntiNuke"))
      .addSubcommand(s => s.setName("off").setDescription("Disable AntiNuke"))
      .addSubcommand(s => s.setName("status").setDescription("Show AntiNuke status")),
    async execute(i) {
      if (!i.memberPermissions?.has(PermissionFlagsBits.Administrator)) return i.reply({ content: "You need Administrator permission to configure AntiNuke.", ephemeral: true });
      const sub = i.options.getSubcommand();
      if (sub === "on") {
        const me = await i.guild.members.fetchMe();
        if (!me.permissions.has([PermissionFlagsBits.ViewAuditLog, PermissionFlagsBits.BanMembers, PermissionFlagsBits.ManageRoles])) {
          return i.reply({ content: "Give NEXORA View Audit Log, Ban Members and Manage Roles permissions, then try again.", ephemeral: true });
        }
        await getGuild(i.guildId);
        await pool.query("UPDATE guild_settings SET antinuke_enabled=TRUE WHERE guild_id=$1", [i.guildId]);
        return i.reply("🛡️ NEXORA AntiNuke enabled. Detection is active for supported audit-log actions.");
      }
      if (sub === "off") {
        await getGuild(i.guildId);
        await pool.query("UPDATE guild_settings SET antinuke_enabled=FALSE WHERE guild_id=$1", [i.guildId]);
        return i.reply("AntiNuke disabled for this server.");
      }
      const row = await getGuild(i.guildId);
      return i.reply({ content: `AntiNuke: **${row.antinuke_enabled ? "ON" : "OFF"}**`, ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName("setlogs").setDescription("Set the moderation/security log channel")
      .addChannelOption(o => o.setName("channel").setDescription("Log channel").addChannelTypes(ChannelType.GuildText).setRequired(true)),
    async execute(i) {
      if (!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return i.reply({ content: "You need Manage Server permission.", ephemeral: true });
      const channel = i.options.getChannel("channel");
      await getGuild(i.guildId);
      await pool.query("UPDATE guild_settings SET log_channel_id=$1 WHERE guild_id=$2", [channel.id, i.guildId]);
      await i.reply(`✅ Logs will be sent to ${channel}.`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("welcome").setDescription("Configure welcome messages")
      .addChannelOption(o => o.setName("channel").setDescription("Welcome channel").addChannelTypes(ChannelType.GuildText).setRequired(true))
      .addStringOption(o => o.setName("message").setDescription("Use {user} and {server}").setRequired(false)),
    async execute(i) {
      if (!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return i.reply({ content: "You need Manage Server permission.", ephemeral: true });
      const channel = i.options.getChannel("channel");
      const message = i.options.getString("message") || "Welcome {user} to {server}!";
      await getGuild(i.guildId);
      await pool.query("UPDATE guild_settings SET welcome_channel_id=$1, welcome_message=$2 WHERE guild_id=$3", [channel.id, message.slice(0, 1500), i.guildId]);
      await i.reply(`✅ Welcome channel set to ${channel}.`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("ban").setDescription("Ban a member")
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason").setRequired(false)),
    async execute(i) {
      const user = i.options.getUser("user"), reason = i.options.getString("reason") || "No reason provided";
      const member = await i.guild.members.fetch(user.id).catch(() => null);
      if (!member) return i.reply({ content: "Member not found in this server.", ephemeral: true });
      if (!member.bannable) return i.reply({ content: "I cannot ban this member. Check role hierarchy and permissions.", ephemeral: true });
      await member.ban({ reason: `${reason} | Moderator: ${i.user.tag}` });
      await i.reply(`🔨 Banned ${user.tag}. Reason: ${reason}`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("kick").setDescription("Kick a member")
      .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason").setRequired(false)),
    async execute(i) {
      const user = i.options.getUser("user"), reason = i.options.getString("reason") || "No reason provided";
      const member = await i.guild.members.fetch(user.id).catch(() => null);
      if (!member) return i.reply({ content: "Member not found in this server.", ephemeral: true });
      if (!member.kickable) return i.reply({ content: "I cannot kick this member. Check role hierarchy and permissions.", ephemeral: true });
      await member.kick(`${reason} | Moderator: ${i.user.tag}`);
      await i.reply(`👢 Kicked ${user.tag}. Reason: ${reason}`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("timeout").setDescription("Timeout a member")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(true))
      .addIntegerOption(o => o.setName("minutes").setDescription("Duration in minutes (1-40320)").setMinValue(1).setMaxValue(40320).setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason").setRequired(false)),
    async execute(i) {
      const user = i.options.getUser("user"), minutes = i.options.getInteger("minutes"), reason = i.options.getString("reason") || "No reason provided";
      const member = await i.guild.members.fetch(user.id).catch(() => null);
      if (!member || !member.moderatable) return i.reply({ content: "I cannot timeout this member.", ephemeral: true });
      await member.timeout(minutes * 60000, `${reason} | Moderator: ${i.user.tag}`);
      await i.reply(`⏳ Timed out ${user.tag} for ${minutes} minutes. Reason: ${reason}`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("warn").setDescription("Warn a member")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(true))
      .addStringOption(o => o.setName("reason").setDescription("Reason").setRequired(true)),
    async execute(i) {
      const user = i.options.getUser("user"), reason = i.options.getString("reason");
      await pool.query("INSERT INTO warnings (guild_id,user_id,moderator_id,reason) VALUES ($1,$2,$3,$4)", [i.guildId,user.id,i.user.id,reason]);
      await i.reply(`⚠️ Warned ${user.tag}. Reason: ${reason}`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("warnings").setDescription("Show a member's warnings")
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(true)),
    async execute(i) {
      const user = i.options.getUser("user");
      const { rows } = await pool.query("SELECT reason, moderator_id, created_at FROM warnings WHERE guild_id=$1 AND user_id=$2 ORDER BY created_at DESC LIMIT 10", [i.guildId,user.id]);
      return i.reply({ content: rows.length ? rows.map((r,n) => `${n+1}. ${r.reason} — <@${r.moderator_id}> (<t:${Math.floor(new Date(r.created_at).getTime()/1000)}:R>)`).join("\n") : "No warnings found.", ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName("daily").setDescription("Claim daily server coins"),
    async execute(i) {
      const { rows } = await pool.query("INSERT INTO economy (guild_id,user_id,coins) VALUES ($1,$2,0) ON CONFLICT (guild_id,user_id) DO UPDATE SET user_id=EXCLUDED.user_id RETURNING *", [i.guildId,i.user.id]);
      const result = await pool.query("UPDATE economy SET coins=coins+100,last_daily=NOW() WHERE guild_id=$1 AND user_id=$2 AND (last_daily IS NULL OR last_daily < NOW()-INTERVAL '24 hours') RETURNING coins", [i.guildId,i.user.id]);
      if (!result.rowCount) return i.reply({ content: "You already claimed your daily reward. Try again after 24 hours.", ephemeral: true });
      return i.reply(`🎁 Daily reward claimed! Balance: **${result.rows[0].coins}** coins.`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("balance").setDescription("Show your coin balance")
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(false)),
    async execute(i) {
      const user = i.options.getUser("user") || i.user;
      const { rows } = await pool.query("SELECT coins FROM economy WHERE guild_id=$1 AND user_id=$2", [i.guildId,user.id]);
      return i.reply(`🪙 ${user.username} has **${rows[0]?.coins || 0}** coins.`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("rank").setDescription("Show your server XP rank")
      .addUserOption(o => o.setName("user").setDescription("Member").setRequired(false)),
    async execute(i) {
      const user = i.options.getUser("user") || i.user;
      const { rows } = await pool.query("SELECT xp,level FROM user_xp WHERE guild_id=$1 AND user_id=$2", [i.guildId,user.id]);
      const data = rows[0] || {xp:0,level:0};
      return i.reply(`📈 **${user.username}** — Level ${data.level}, ${data.xp} XP`);
    }
  },
  {
    data: new SlashCommandBuilder().setName("ticket").setDescription("Create a private support ticket"),
    async execute(i) {
      const existing = await pool.query("SELECT channel_id FROM tickets WHERE guild_id=$1 AND user_id=$2 AND status='open'", [i.guildId,i.user.id]);
      if (existing.rowCount) return i.reply({ content: `You already have an open ticket: <#${existing.rows[0].channel_id}>`, ephemeral: true });
      const channel = await i.guild.channels.create({
        name: `ticket-${i.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g,"").slice(0,90),
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: i.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: i.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
          { id: i.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels] }
        ]
      });
      await pool.query("INSERT INTO tickets (channel_id,guild_id,user_id) VALUES ($1,$2,$3)", [channel.id,i.guildId,i.user.id]);
      await channel.send({ content: `Hello ${i.user}, support team will be with you soon. Use \`/close-ticket\` when finished.` });
      return i.reply({ content: `✅ Ticket created: ${channel}`, ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName("close-ticket").setDescription("Close the current ticket"),
    async execute(i) {
      const result = await pool.query("UPDATE tickets SET status='closed' WHERE channel_id=$1 AND guild_id=$2 AND status='open' RETURNING user_id", [i.channelId,i.guildId]);
      if (!result.rowCount) return i.reply({ content: "This channel is not an open NEXORA ticket.", ephemeral: true });
      await i.reply("🔒 Ticket closed. This channel will be deleted in 5 seconds.");
      setTimeout(() => i.channel.delete("Ticket closed").catch(() => {}), 5000);
    }
  }
];

module.exports = commands;
