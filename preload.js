const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('pc', {
  cfg: () => r.invoke('cfg'), set: o => r.invoke('set', o), brain: () => r.invoke('brain'), twNow: () => r.invoke('twnow'), screens: () => r.invoke('screens'), settings: () => r.send('settings'), asking: () => r.send('asking'), guide: () => r.send('guide'), begin: q => r.send('begin', q), ask: q => r.send('ask', q), music: () => r.send('music'), log: m => r.send('mlog', m), game: () => r.invoke('game'), peek: () => r.send('peek'), twClear: () => r.invoke('twclear'), check: () => r.invoke('check'), hit: v => r.send('hit', v), drag: v => r.send('drag', v),
  on: (ch, f) => { if (['cfg', 'shown', 'mouse', 'price', 'note'].includes(ch)) r.on(ch, (e, m) => f(m)); },
});
