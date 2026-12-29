import { TV_CONFIG } from '../art-study-video-config.js?v=11'
import { trailers, official } from './screenings.js?v=15'

// One video-only rendition per Steam store trailer. Do not use the master
// playlist: the television is a silent part of the room.
const films = [
  [1030300, "空洞骑士：丝之歌", 95.3, 15,
    'https://video.akamai.steamstatic.com/store_trailers/1030300/970174968/f2c514c96548048dd1dca6ef500877916b75fe5a/1755841475/hls_264_3_video.m3u8?t=1764916585'],
  [3681010, "仁王３", 44.3, 6,
    'https://video.akamai.steamstatic.com/store_trailers/3681010/156602689/7779c85f5dbce3c97f70477ec732ed38447e7cad/1771561265/hls_264_3_video.m3u8?t=1771565584'],
  [3259780, "最终幻想：共鸣", 139.8, 11,
    'https://video.akamai.steamstatic.com/store_trailers/3259780/260139447/877ae56d4d7c66b081d27409fd7bcc167d246e55/1780056882/hls_264_3_video.m3u8?t=1781017078'],
  [3841510, "真・三国无双２ with 猛将传 Remastered", 47.1, 9,
    'https://video.akamai.steamstatic.com/store_trailers/3841510/1469287894/1efe90b7e9426c63c298075a8756e8ecf1473e56/1790816720/hls_264_3_video.m3u8?t=1790817203'],
  [3280350, "死亡搁浅2", 29.9, 5,
    'https://video.akamai.steamstatic.com/store_trailers/3280350/268802671/82382a7dc1240988a7faed880f0c90290e98061b/1773334709/hls_264_3_video.m3u8?t=1773930519'],
  [1623730, "幻兽帕鲁", 152.8, 12,
    'https://video.akamai.steamstatic.com/store_trailers/1623730/1248102289/5810f9197a1aa0ad560333997b04947d443c7bcd/1783607226/hls_264_3_video.m3u8?t=1783652949'],
  [587260, "东亰幻都 eX+", 65.7, 8,
    'https://video.akamai.steamstatic.com/store_trailers/587260/134734/56345fc9a53e34446bcf117766a4145c8ed70e38/1750556908/hls_264_2_video.m3u8?t=1511398376'],
  [2407270, "无限机兵", 57.6, 8,
    'https://video.akamai.steamstatic.com/store_trailers/2407270/881657/c7050c627ce063e5bf169e9239419c79bcac04ec/1750814191/hls_264_3_video.m3u8?t=1746009937'],
  [3669870, "控制: 共振", 108.5, 7,
    'https://video.akamai.steamstatic.com/store_trailers/3669870/428642765/8e0731bac1057cd604f181162347b4835909d293/1796283408/hls_264_3_video.m3u8?t=1796904106'],
  [881020, "碧蓝幻想Relink", 84.9, 15,
    'https://video.akamai.steamstatic.com/store_trailers/881020/769005/d20d6aaba80a12e1f2cedc68188023904edff45d/1750592877/hls_264_3_video.m3u8?t=1728493213'],
  [2001760, "轮回之兽", 111.0, 11,
    'https://video.akamai.steamstatic.com/store_trailers/2001760/1012452830/2625cb09e93edbbd14006ed81f1c8781640aff1a/1785802301/hls_264_3_video.m3u8?t=1785803564'],
  [870780, "控制 - 终极合辑", 88.0, 12,
    'https://video.akamai.steamstatic.com/store_trailers/870780/303219/68460e02b2f059457c83a32d8f866281a5923707/1750591918/hls_264_3_video.m3u8?t=1599146518'],
  [3768760, "007 初露锋芒", 135.7, 9,
    'https://video.akamai.steamstatic.com/store_trailers/3768760/56295509/a784c5ef513649d75f6fb9d7580ee30c65842091/1796906922/hls_264_3_video.m3u8?t=1796908548'],
  [3357650, "识质存在", 117.6, 9,
    'https://video.akamai.steamstatic.com/store_trailers/3357650/1728915087/3b224602b63f3791779b27afa7c9f4d5b6244c54/1777265812/hls_264_3_video.m3u8?t=1777271449'],
  [3447040, "空之轨迹 the 1st", 147.0, 20,
    'https://video.akamai.steamstatic.com/store_trailers/3447040/1356284197/f2fb8e7c2197bf5d9b3a1699c95208ade183de1e/1754624497/hls_264_3_video.m3u8?t=1754644383'],
]
// Times on the cut video clock, just before a parry, dodge or strike.
const inputs = {
  blade: [1.3, 7.72, 13.58, 17.24, 21.7, 25.9, 30.25],
  silk: [1.85, 6.1, 9.03, 14.65, 16.21, 19.5],
  sora: [2, 6.38, 11.57],
  sword: [1, 4.2, 8.84, 14.83, 19.14],
  duel: [1.84, 5.28, 7.17, 12.1, 16.03],
}
const personal = [
  [4115450, '影之刃零', 'blade', 32, '直播回放 · 花海与火场'],
  [1030300, '空洞骑士：丝之歌', 'silk', 22, '躲过这一屏的丝线'],
  [3920660, '空之轨迹 the 1st 体验版', 'sora', 15.47, '洛连特郊外'],
  [3974650, '鬼武者：剑之道（试玩版）', 'sword', 22, '雨中的交锋'],
  [2638890, '鬼武者：剑之道', 'duel', 18, '鬼杀难度 · 再战源义经'],
].map(([id, title, key, durationSeconds, scene]) => ({
  gameId: 'steam-' + id,
  title, scene, inputs: inputs[key], startSeconds: 0, durationSeconds, src: './loft/replays/' + key + '.mp4',
  poster: './loft/replays/' + key + '.webp',
}))
export const featured = [
  { ...TV_CONFIG, poster: './loft/frames/steam-3814504880.webp', startSeconds: 32 },
  ...personal,
  ...films.map(([id, title, durationSeconds, startSeconds, hlsURL]) => ({
    gameId: 'steam-' + id,
    title, durationSeconds, startSeconds, hlsURL,
    officialURL: 'https://store.steampowered.com/app/' + id + '/',
    poster: './game-journal/media/steam/cover-' + id + '.webp',
  })),
]
// Keep the dial small. Selecting a game adds its own program without
// preloading hundreds of posters, players or remote manifests.
const curated = new Set(featured.map((s) => s.gameId))
const cabinet = trailers.filter(([id]) => !curated.has(id)).map(
  ([gameId, title, path, track, durationSeconds, cdn = 'akamai']) => {
    const app = path.split('/')[0]
    const edition = path.startsWith('1448440/658760/') ? '完全版' :
      gameId === 'steam-' + app ? '' :
      gameId.startsWith('psn-') ? '同款 Steam 版' :
      gameId === 'steam-223870' ? '合集' : gameId === 'steam-1329410' ? '国际版' : '本篇'
    return {
      gameId, title, edition, durationSeconds,
      startSeconds: Math.min(10, Math.floor(durationSeconds * .14)),
      hlsURL: 'https://video.' + cdn + '.steamstatic.com/store_trailers/' + path + '/hls_264_' + track + '_video.m3u8',
      poster: './game-journal/media/jackets/' + gameId + '.webp',
      officialURL: 'https://store.steampowered.com/app/' + app + '/',
    }
  }
)
// Publisher players are regular, display-only HTML videos. Only use files
// whose track tables contain video and no audio. Keep the short clips together.
const originals = [
  ['psn-ppsa01340-00', '恶魔之魂', 12.03,
    'https://gmedia.playstation.com/is/content/SIEPDC/global_pdc/en/games/pdps/d/de/demons-souls/hero/',
    ['demons-souls-animated-mobile-hero-01-en-25jan21']],
  ['psn-ppsa26344-00', '羊蹄山之魂', 5.1,
    'https://gmedia.playstation.com/is/content/SIEPDC/global_pdc/en/games/pdps/g/gh/ghost-of-yotei/videos/',
    ['ghost-of-yotei-video-block-desktop-02-en-18oct24']],
  ['switch-01006b601380e000', '星之卡比 Wii 豪华版', 3.27,
    'https://www.nintendo.com/jp/switch/a2jya/assets/movie/top/', ['sec01_copy', 'sec01_haku', 'sec01_ukabu']],
  ['switch-01007ef00011e000', '塞尔达传说：旷野之息', 25.49,
    'https://www.nintendo.com/jp/zelda/botw/assets/movie/', ['top_trailer']],
  ['switch-0100ff500e34a000', '异度神剑：终极版', 15.95,
    'https://www.nintendo.com/jp/switch/aubqa/assets/video/top/', ['movie01'], '原 Switch 版'],
  ['switch-0100f43008c44000', '宝可梦传说 Z-A', 10.01,
    'https://www.pokemon.co.jp/ex/legends_z-a/assets/img/toppage/', ['megaevolution/movie1@pc', 'stage/movie@pc'], '同款游戏'],
  ['switch-040074a01bf12000', '咚奇刚 蕉力全开', 9.64,
    'https://www.nintendo.com/jp/games/switch2/aaaca/assets/mp4/', ['video_about', 'video_timelapse', 'video_bananza']],
].map(([gameId, title, durationSeconds, base, videos, edition = '']) => ({
  gameId, title, durationSeconds, edition, startSeconds: 0, officialURL: official[gameId],
  poster: './game-journal/media/jackets/' + gameId + '.webp',
  scenes: videos.map((filename) => base + filename + '.mp4'),
}))
export const channels = [...featured, ...cabinet, ...originals]
export const filmLabel = (show) => show.src ? '我的实录' : show.scenes ? show.edition + '官网片段' : (show.edition || 'Steam 官方') + '预告'
export const publisher = (id) => Object.hasOwn(official, id) ? official[id] :
  /^steam-\d+$/.test(id) ? 'https://store.steampowered.com/app/' + id.slice(6) + '/' : ''
// A shelf selection favours my own recording. The remote can also select a PV
// of the same title, so use the channel index (not just the game) for tuning.
export const byId = new Map([...channels].reverse().map((show) => [show.gameId, show]))
export const stationId = (show) => show.gameId + (byId.get(show.gameId) === show ? '' : '-pv')
export const byStation = new Map(channels.map((show) => [stationId(show), show]))
export const live = {
  space: 'https://space.bilibili.com/585942',
  room: 'https://live.bilibili.com/724418',
  player: 'https://www.bilibili.com/blackboard/live/live-activity-player.html?cid=724418&mute=1&danmaku=0&recommend=0&enableAutoPlayTips=0',
}
