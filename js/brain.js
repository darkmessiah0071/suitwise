// Talks to the solver worker. Every request has a time limit and can be cancelled.
(function (root) {
  'use strict';
  function Brain() {
    let worker = null, next = 1; const waiting = new Map();
    const fail = msg => { for (const [, w] of waiting) { clearTimeout(w.timer); w.no(new Error(msg)); } waiting.clear(); };
    function start() {
      worker = new Worker('js/worker.js');
      worker.onmessage = e => {
        const w = waiting.get(e.data?.id); if (!w) return;
        waiting.delete(e.data.id); clearTimeout(w.timer);
        if (e.data.ok) w.yes(e.data.out); else w.no(new Error(e.data.error));
      };
      worker.onerror = e => { e.preventDefault?.(); stop('worker error'); };
    }
    function stop(msg = 'cancelled') { try { worker?.terminate(); } catch { /* already gone */ } worker = null; fail(msg); }
    function ask(job, args, limit = 15000) {
      return new Promise((yes, no) => {
        try {
          if (!worker) start();
          const id = next++;
          waiting.set(id, { yes, no, timer: setTimeout(() => stop('timeout'), limit) });
          worker.postMessage({ id, job, args });
        } catch (err) { no(err); }
      });
    }
    return { ask, stop };
  }
  root.SWBrain = Brain;
})(globalThis);
