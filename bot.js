const { Client, Intents, MessageEmbed } = require('discord.js');
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  entersState,
  StreamType
} = require('@discordjs/voice');
const play = require('play-dl');
require('dotenv').config();

const client = new Client({
  intents: [
    Intents.FLAGS.GUILDS,
    Intents.FLAGS.GUILD_MESSAGES,
    Intents.FLAGS.GUILD_VOICE_STATES,
  ],
});

const queues = new Map();

class Queue {
  constructor(connection) {
    this.songs = [];
    this.connection = connection;
    this.player = createAudioPlayer();
    this.isPlaying = false;
    this.currentSong = null;
    this.volume = 100;
    this.loop = false;

    this.player.on(AudioPlayerStatus.Idle, () => {
      if (this.loop && this.currentSong) {
        this.songs.unshift(this.currentSong);
      }
      this.playNext();
    });

    this.player.on('error', error => {
      console.error('Player error:', error);
      this.playNext();
    });

    this.connection.subscribe(this.player);
  }

  addSong(song) {
    this.songs.push(song);
  }

  async playNext() {
    if (this.songs.length === 0) {
      this.isPlaying = false;
      this.currentSong = null;
      return;
    }

    this.currentSong = this.songs.shift();
    this.isPlaying = true;

    try {
      console.log(`🔗 Mencoba stream: ${this.currentSong.url}`);
      
      const stream = await play.stream(this.currentSong.url, {
        discordPlayerCompatibility: true,
        quality: 0
      });

      const resource = createAudioResource(stream.stream, {
        inlineVolume: true,
        inputType: StreamType.Arbitrary,
      });

      resource.volume.setVolume(this.volume / 100);
      this.player.play(resource);
      console.log(`✅ Memutar: ${this.currentSong.title}`);
    } catch (error) {
      console.error('❌ Play error:', error.message);
      this.playNext();
    }
  }

  skip() {
    this.player.stop();
  }

  stop() {
    this.songs = [];
    this.player.stop();
    this.isPlaying = false;
    this.currentSong = null;
  }

  pause() {
    if (this.player.state.status === AudioPlayerStatus.Playing) {
      this.player.pause();
    }
  }

  resume() {
    if (this.player.state.status === AudioPlayerStatus.Paused) {
      this.player.unpause();
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(200, vol));
  }

  toggleLoop() {
    this.loop = !this.loop;
    return this.loop;
  }

  shuffle() {
    for (let i = this.songs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.songs[i], this.songs[j]] = [this.songs[j], this.songs[i]];
    }
  }
}

function getQueue(guildId) {
  return queues.get(guildId);
}

async function searchVideo(query) {
  try {
    console.log(`🔍 Mencari: ${query}`);
    
    if (play.yt_validate(query) === 'video') {
      console.log('📥 Query adalah URL YouTube');
      const info = await play.video_info(query);
      return {
        title: info.video_details.title,
        url: query,
        duration: formatDuration(info.video_details.durationInSec),
        thumbnail: info.video_details.thumbnails[0]?.url || 'https://i.ytimg.com/vi_webp/maxresdefault.webp',
      };
    }
    
    const results = await play.search(query, {
      limit: 5,
      source: { youtube: 'video' }
    });
    
    if (!results || results.length === 0) {
      console.log('❌ Tidak ada hasil');
      return null;
    }
    
    const video = results[0];
    console.log(`✅ Ditemukan: ${video.title}`);
    
    return {
      title: video.title,
      url: video.url,
      duration: formatDuration(video.durationInSec),
      thumbnail: video.thumbnails[0]?.url || 'https://i.ytimg.com/vi_webp/maxresdefault.webp',
    };
  } catch (error) {
    console.error('❌ Search error:', error.message);
    return null;
  }
}

function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

client.on('ready', () => {
  console.log(`✅ Bot siap! Login sebagai ${client.user.tag}`);
  console.log(`📋 Command tersedia: !p, !skip, !stop, !queue, !pause, !resume, !np, !volume, !loop, !shuffle, !help`);
  console.log(`🌐 Bot ada di ${client.guilds.cache.size} server`);
  
  client.user.setActivity('!help for commands', { type: 'LISTENING' });
});

client.on('messageCreate', async (message) => {
  if (message.author.bot) return;
  if (!message.content.startsWith('!')) return;

  const args = message.content.slice(1).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  if (command === 'p' || command === 'play') {
    if (!message.member.voice.channel) {
      return message.reply('❌ Kamu harus masuk voice channel dulu!');
    }

    if (args.length === 0) {
      return message.reply('❌ Mohon berikan nama musik atau URL! Contoh: `!p shape of you`');
    }

    const query = args.join(' ');
    const searchMsg = await message.reply(`🔍 Mencari: **${query.length > 50 ? query.substring(0, 50) + '...' : query}**...`);

    const video = await searchVideo(query);

    if (!video) {
      return searchMsg.edit('❌ Tidak dapat menemukan musik tersebut!');
    }

    const song = {
      title: video.title,
      url: video.url,
      duration: video.duration,
      thumbnail: video.thumbnail,
      requester: message.author.tag,
    };

    let queue = getQueue(message.guild.id);

    if (!queue) {
      try {
        const connection = joinVoiceChannel({
          channelId: message.member.voice.channel.id,
          guildId: message.guild.id,
          adapterCreator: message.guild.voiceAdapterCreator,
          selfDeaf: true,
          selfMute: false,
        });

        await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
        
        queue = new Queue(connection);
        queues.set(message.guild.id, queue);

        connection.on(VoiceConnectionStatus.Disconnected, async (oldState, newState) => {
          try {
            await Promise.race([
              entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
              entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
            ]);
          } catch (error) {
            console.log('🔌 Koneksi terputus permanen');
            connection.destroy();
            queues.delete(message.guild.id);
          }
        });

        connection.on('error', error => {
          console.error('❌ Voice connection error:', error);
        });

      } catch (error) {
        console.error('❌ Connection error:', error.message);
        return searchMsg.edit(`❌ Gagal terhubung: ${error.message}`);
      }
    }

    queue.addSong(song);

    if (!queue.isPlaying) {
      await queue.playNext();
      const embed = new MessageEmbed()
        .setColor('#00FF00')
        .setTitle('🎵 Sedang Memutar')
        .setDescription(`[${song.title}](${song.url})`)
        .addFields(
          { name: '⏱️ Durasi', value: song.duration, inline: true },
          { name: '👤 Diminta oleh', value: song.requester, inline: true }
        )
        .setThumbnail(song.thumbnail)
        .setFooter(`Volume: ${queue.volume}%`)
        .setTimestamp();
      
      searchMsg.edit({ content: null, embeds: [embed] });
    } else {
      const embed = new MessageEmbed()
        .setColor('#FFA500')
        .setTitle('➕ Ditambahkan ke Queue')
        .setDescription(`[${song.title}](${song.url})`)
        .addFields(
          { name: '⏱️ Durasi', value: song.duration, inline: true },
          { name: '📊 Posisi', value: `#${queue.songs.length}`, inline: true },
          { name: '👤 Diminta oleh', value: song.requester, inline: true }
        )
        .setThumbnail(song.thumbnail)
        .setTimestamp();
      
      searchMsg.edit({ content: null, embeds: [embed] });
    }
  }

  else if (command === 'skip') {
    const queue = getQueue(message.guild.id);

    if (!queue || !queue.isPlaying) {
      return message.reply('❌ Tidak ada musik yang sedang diputar!');
    }

    const skippedSong = queue.currentSong;
    queue.skip();
    
    const embed = new MessageEmbed()
      .setColor('#FF9900')
      .setTitle('⏭️ Melewati Musik')
      .setDescription(skippedSong.title)
      .setTimestamp();
    
    message.reply({ embeds: [embed] });
  }

  else if (command === 'stop') {
    const queue = getQueue(message.guild.id);

    if (!queue) {
      return message.reply('❌ Bot tidak sedang diputar di server ini!');
    }

    if (queue.connection) {
      queue.connection.destroy();
    }
    queue.stop();
    queues.delete(message.guild.id);
    
    const embed = new MessageEmbed()
      .setColor('#FF0000')
      .setTitle('⏹️ Musik Dihentikan')
      .setDescription('Semua musik telah dihentikan dan queue telah dikosongkan')
      .setTimestamp();
    
    message.reply({ embeds: [embed] });
  }

  else if (command === 'pause') {
    const queue = getQueue(message.guild.id);

    if (!queue || !queue.isPlaying) {
      return message.reply('❌ Tidak ada musik yang sedang diputar!');
    }

    queue.pause();
    
    const embed = new MessageEmbed()
      .setColor('#FFFF00')
      .setTitle('⏸️ Musik Dijeda')
      .setDescription(queue.currentSong.title)
      .setTimestamp();
    
    message.reply({ embeds: [embed] });
  }

  else if (command === 'resume') {
    const queue = getQueue(message.guild.id);

    if (!queue || queue.player.state.status !== AudioPlayerStatus.Paused) {
      return message.reply('❌ Tidak ada musik yang dijeda!');
    }

    queue.resume();
    
    const embed = new MessageEmbed()
      .setColor('#00FF00')
      .setTitle('▶️ Musik Dilanjutkan')
      .setDescription(queue.currentSong.title)
      .setTimestamp();
    
    message.reply({ embeds: [embed] });
  }

  else if (command === 'volume' || command === 'vol') {
    const queue = getQueue(message.guild.id);

    if (!queue) {
      return message.reply('❌ Tidak ada musik yang sedang diputar!');
    }

    if (args.length === 0) {
      return message.reply(`🔊 Volume saat ini: **${queue.volume}%**\nGunakan: \`!volume <0-200>\``);
    }

    const volume = parseInt(args[0]);

    if (isNaN(volume) || volume < 0 || volume > 200) {
      return message.reply('❌ Volume harus antara 0-200!');
    }

    queue.setVolume(volume);
    message.reply(`🔊 Volume diatur ke: **${volume}%**`);
  }

  else if (command === 'queue' || command === 'q') {
    const queue = getQueue(message.guild.id);

    if (!queue || (!queue.currentSong && queue.songs.length === 0)) {
      return message.reply('🎵 Queue kosong! Gunakan `!p <musik>` untuk menambahkan lagu.');
    }

    const embed = new MessageEmbed()
      .setColor('#0099FF')
      .setTitle('🎵 Music Queue')
      .setTimestamp();

    if (queue.currentSong) {
      embed.addField('▶️ Sedang Diputar', 
        `[${queue.currentSong.title}](${queue.currentSong.url})\n⏱️ ${queue.currentSong.duration} • 👤 ${queue.currentSong.requester}`, 
        false
      );
    }

    if (queue.songs.length > 0) {
      const songList = queue.songs
        .slice(0, 10)
        .map((song, i) => `**${i + 1}.** [${song.title}](${song.url}) - \`${song.duration}\` • ${song.requester}`)
        .join('\n');

      embed.addField(
        `📋 Selanjutnya (${queue.songs.length} lagu)`,
        songList + (queue.songs.length > 10 ? `\n\n*...dan ${queue.songs.length - 10} lagu lainnya*` : ''),
        false
      );
    }

    embed.addField('⚙️ Pengaturan', `🔊 Volume: ${queue.volume}% | 🔁 Loop: ${queue.loop ? 'ON' : 'OFF'}`, false);

    message.reply({ embeds: [embed] });
  }

  else if (command === 'np' || command === 'nowplaying') {
    const queue = getQueue(message.guild.id);

    if (!queue || !queue.currentSong) {
      return message.reply('❌ Tidak ada musik yang sedang diputar!');
    }

    const song = queue.currentSong;
    const embed = new MessageEmbed()
      .setColor('#FF0000')
      .setTitle('🎵 Now Playing')
      .setDescription(`[${song.title}](${song.url})`)
      .addFields(
        { name: '⏱️ Durasi', value: song.duration, inline: true },
        { name: '👤 Diminta oleh', value: song.requester, inline: true },
        { name: '🔊 Volume', value: `${queue.volume}%`, inline: true }
      )
      .setThumbnail(song.thumbnail)
      .setFooter(`Loop: ${queue.loop ? 'ON' : 'OFF'}`)
      .setTimestamp();

    message.reply({ embeds: [embed] });
  }

  else if (command === 'loop') {
    const queue = getQueue(message.guild.id);

    if (!queue) {
      return message.reply('❌ Tidak ada musik yang sedang diputar!');
    }

    const loopStatus = queue.toggleLoop();
    
    const embed = new MessageEmbed()
      .setColor(loopStatus ? '#00FF00' : '#FF0000')
      .setTitle(loopStatus ? '🔁 Loop Diaktifkan' : '🔁 Loop Dimatikan')
      .setDescription(loopStatus ? 'Lagu saat ini akan diulang setelah selesai' : 'Loop telah dimatikan')
      .setTimestamp();
    
    message.reply({ embeds: [embed] });
  }

  else if (command === 'shuffle') {
    const queue = getQueue(message.guild.id);

    if (!queue || queue.songs.length < 2) {
      return message.reply('❌ Tidak cukup lagu di queue untuk diacak!');
    }

    queue.shuffle();
    
    const embed = new MessageEmbed()
      .setColor('#9C27B0')
      .setTitle('🔀 Queue Diacak')
      .setDescription(`${queue.songs.length} lagu telah diacak`)
      .setTimestamp();
    
    message.reply({ embeds: [embed] });
  }

  else if (command === 'help') {
    const embed = new MessageEmbed()
      .setColor('#00FF00')
      .setTitle('🎵 Bot Musik Discord - Command List')
      .setDescription('Daftar semua command yang tersedia\nPrefix: `!`')
      .addFields(
        { name: '🎶 **MUSIC**', value: '────────────────' },
        { name: '`!p` atau `!play` `<nama/url>`', value: 'Putar musik dari YouTube', inline: false },
        { name: '`!skip`', value: 'Lewati musik yang sedang diputar', inline: true },
        { name: '`!stop`', value: 'Hentikan musik dan keluar', inline: true },
        { name: '`!pause`', value: 'Jeda musik', inline: true },
        { name: '`!resume`', value: 'Lanjutkan musik', inline: true },
        { name: '`!volume` `<0-200>`', value: 'Atur volume (default: 100)', inline: true },
        { name: '\u200B', value: '\u200B' },
        { name: '📋 **QUEUE**', value: '────────────────' },
        { name: '`!queue` atau `!q`', value: 'Lihat daftar queue', inline: true },
        { name: '`!np` atau `!nowplaying`', value: 'Info musik yang diputar', inline: true },
        { name: '`!loop`', value: 'Aktifkan/matikan loop lagu saat ini', inline: true },
        { name: '`!shuffle`', value: 'Acak antrian lagu', inline: true },
        { name: '\u200B', value: '\u200B' },
        { name: 'ℹ️ **INFO**', value: '────────────────' },
        { name: '`!help`', value: 'Tampilkan bantuan ini', inline: true }
      )
      .setFooter(`Bot aktif sejak: ${new Date().toLocaleString()}`)
      .setTimestamp();

    message.reply({ embeds: [embed] });
  }
});

client.on('error', console.error);

process.on('unhandledRejection', error => {
  console.error('Unhandled promise rejection:', error);
});

client.login(process.env.DISCORD_TOKEN);