// Generate one contact sheet per already-public, silent home recording.
// The frame index is the one used by stillFor() and the postcard QR.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { channels } from '../docs/loft/programs.js?v=15'
import { reelName } from '../docs/loft/pace.js'
import { stillFor } from '../docs/loft/stills.js?v=21'
for (const film of channels.filter(c => c.inputs)) {
  const cwd = fileURLToPath(new URL('../docs/loft/replays/',import.meta.url))
  const name = reelName(film)
  const frames = film.inputs.map(t=>Number(stillFor(film,t).token.split('-')[1]))
  const select = frames.map(n=>'eq(n\\,'+n+')').join('+')
  const filter = 'select='+select+',scale=176:100:flags=lanczos,tile='+frames.length+'x1'
  const run = spawnSync('ffmpeg',['-nostdin','-v','error','-n','-i',name+'.mp4','-an','-vf',filter,
    '-frames:v','1','-c:v','libwebp','-quality','85',name+'-beats.webp'],{cwd,stdio:'inherit'})
  if (run.status!==0) throw Error(name)
  console.log(name,frames)
}
