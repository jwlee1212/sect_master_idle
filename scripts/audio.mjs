import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';

const key = process.env.ELEVENLABS_API_KEY || (existsSync('.env.local') &&
  parseEnv(readFileSync('.env.local','utf8')).ELEVENLABS_API_KEY);
const remix = process.argv.includes('--remix');
if (!remix && !key) throw Error('ELEVENLABS_API_KEY를 .env.local에 설정하세요.');
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
if (spawnSync(ffmpeg, ['-version']).status !== 0) throw Error('FFmpeg가 필요합니다.');

const clips = [
  ['sfx_atk_slash', 0.5, 'Quick blade swish immediately striking a wooden shield, crisp impact'],
  ['sfx_combo_trigger', 1.2, 'Two tightly spaced metallic strikes with a sparkling ascending energy burst'],
  ['sfx_ui_gacha_open', 1.4, 'Paper seal ripping open, followed by a magical shimmering bell cascade'],
  ['bgm_bamboo_battle', 24, 'Seamless 12-bar loop at 120 bpm, cheerful lighthearted wuxia adventure, nimble plucked pipa riff, bamboo flute answers, light hand drum groove. D major pentatonic, D G D A. Steady dynamics, pickup into first beat, no fade.']
];

for (const [name, seconds, prompt] of clips) {
  const music = name.startsWith('bgm_');
  const dir = 'public/assets/audio/' + (music ? 'bgm' : 'sfx');
  mkdirSync(dir, {recursive:true});
  const output = dir + '/' + name + '.mp3';
  if (!remix && existsSync(output)) continue;
  // Cache paid takes locally so a failed encode never requests a second generation.
  const raw = '.audio-cache/' + name + '.mp3';
  mkdirSync('.audio-cache', {recursive:true});
  if (!existsSync(raw)) {
    if (remix) throw Error('Missing cached take: ' + name);
    const endpoint = music ? 'music' : 'sound-generation';
    const body = music ? {prompt, music_length_ms: seconds*1000, force_instrumental:true} :
      {text:'Single dry martial arts RPG effect. ' + prompt + '. Immediate onset, short decay, no music.', duration_seconds:seconds};
    const res = await fetch('https://api.elevenlabs.io/v1/' + endpoint + '?output_format=mp3_44100_128', {
      method:'POST', redirect:'error', headers:{'xi-api-key':key,'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    if (!res.ok || !res.headers.get('content-type')?.startsWith('audio/')) {
      const detail = (await res.json().catch(() => ({}))).detail;
      const reason = String(detail?.status || detail?.[0]?.type || '').replace(/[^a-z_]/gi,'').slice(0,40);
      throw Error(name + ' ElevenLabs HTTP ' + res.status + ' ' + reason);
    }
    writeFileSync(raw, new Uint8Array(await res.arrayBuffer()));
  }
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_duration=0.002';
  // A short second impact and a quieter reflection distinguish the joint attack.
  const echo = name === 'sfx_combo_trigger' ? 'aecho=0.75:0.85:135|315:0.85|0.32,' : '';
  const filter = music ? 'atrim=duration=24,afade=t=in:d=0.008,afade=t=out:st=23.98:d=0.02,'
    : 'aformat=channel_layouts=mono,'+trim+',areverse,'+trim+',areverse,'+echo;
  const boost = name === 'sfx_atk_slash' ? 11 : name === 'sfx_combo_trigger' ? 5 : 0;
  const limiter = music ? '' : name === 'sfx_atk_slash'
    ? ',volume='+boost+'dB,asoftclip=type=tanh:threshold=0.70'
    : ',aresample=44100,volume='+boost+'dB,alimiter=limit=0.70:release=12:level=false:latency=true';
  const target = name.startsWith('sfx_ui') ? -18 : -14;
  const result = spawnSync(ffmpeg, ['-loglevel','error','-y','-i',raw,'-af',
    filter+'loudnorm=I='+target+':TP=-1.5:LRA=7'+limiter,'-ar','44100','-ac',music?'2':'1',
    '-b:a',music?'160k':'128k',output+'.tmp.mp3'], {stdio:'inherit'});
  if (result.status !== 0) throw Error('Encoding failed: '+name);
  renameSync(output+'.tmp.mp3',output);
  console.log(output);
}
