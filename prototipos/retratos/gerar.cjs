const { chromium } = require('playwright');
const fs = require('fs');
const B = [['qm004_Orc','#5e4a72','#ffcf6e'],['ke021_Skeleton_Golem','#e8e4d0','#a866ff'],['ky172_PlantWarrior','#3f7a48','#9fe87a'],['qm003_Demon','#ff8a6a','#ff7a1e'],['ke020_Necromancer','#a8d4ff','#8fe4ff'],['ky139_Lorekeeper','#ffffff','#ffcf6e'],['ky183_Hoarder','#9fe0d0','#58c8e8'],['ky136_Clanker','#ffc070','#ffb450'],['kz002_Mannequin_Large','#b8f4e8','#b8f4e8']];
const RL = ['tempo','escudo','passo','raizes','brasa','gelo','ampulheta','ancora','engrenagem','fantasma'];
const pose = process.argv[2] || 'Idle', t = +(process.argv[3] || 0.6);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type()==='error' && console.log('C', m.text()));
  await p.goto('http://localhost:5199/prototipos/retratos/');
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  for (let i = 0; i < B.length; i++) {
    const d = await p.evaluate(a => window.boss(...a), [...B[i], pose, t, 480, 640]);
    fs.writeFileSync(`/tmp/ret/b${i}.png`, Buffer.from(d.split(',')[1], 'base64'));
  }
  if (process.argv[4]) for (const r of RL) {
    const d = await p.evaluate(a => window.relic(...a), [r, 256]);
    fs.writeFileSync(`/tmp/ret/r-${r}.png`, Buffer.from(d.split(',')[1], 'base64'));
  }
  await b.close();
})();
