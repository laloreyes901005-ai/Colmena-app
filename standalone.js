/* Colmena fuera de claude.ai: reemplaza lo que daba la plataforma.
   - Descargas: guarda archivos con un enlace de descarga normal.
   - Dictado: usa el reconocimiento de voz del navegador (Chrome / Edge; necesita internet).
   - IA: no disponible fuera de claude.ai (los botones de IA quedan ocultos). */
(function () {
  if (window.claude) return;
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      return { status: 'saved' };
    }
  };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function makeDictation() {
    let rec = null, wanted = false;
    const fin = new Set(), part = new Set(), st = new Set();
    const emit = (set, v) => set.forEach(f => { try { f(v); } catch (_) {} });
    const on = set => f => { set.add(f); return () => set.delete(f); };
    return {
      active: () => wanted,
      onFinal: on(fin), onPartial: on(part), onState: on(st),
      start(opts) {
        return new Promise((resolve, reject) => {
          if (wanted) return resolve();
          const lang = (navigator.language && navigator.language.startsWith('es')) ? navigator.language : 'es-ES';
          wanted = true; let started = false;
          const run = () => {
            rec = new SR(); rec.lang = lang; rec.continuous = true; rec.interimResults = true;
            rec.onstart = () => { if (!started) { started = true; emit(st, { state: 'listening' }); resolve(); } };
            rec.onresult = e => {
              for (let i = e.resultIndex; i < e.results.length; i++) {
                emit(e.results[i].isFinal ? fin : part, { text: e.results[i][0].transcript });
              }
            };
            rec.onerror = e => {
              if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
                wanted = false;
                if (!started) reject({ code: 'not_granted' });
                emit(st, { state: 'idle', reason: 'not_granted' });
              }
            };
            rec.onend = () => {
              if (wanted) { try { run(); return; } catch (_) {} }
              wanted = false; emit(st, { state: 'idle', reason: 'stopped' });
            };
            try { rec.start(); } catch (err) { wanted = false; reject({ code: 'failed' }); }
          };
          run();
        });
      },
      async stop() { wanted = false; try { rec && rec.stop(); } catch (_) {} }
    };
  }
  let dictation = null;
  window.claude = {
    use: async name => {
      if (name === 'downloads') return downloads;
      if (name === 'dictation') return SR ? (dictation = dictation || makeDictation()) : null;
      return null;
    }
  };
})();
