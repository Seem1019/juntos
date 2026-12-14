// Put into the streaming page by the Juntos Android app: finds the page's video, reports
// play/pause/jumps to the app, and obeys the room. Same rules as the extension's bridge.js.
(function () {
  if (window.__juntosBridge || typeof JuntosVideo === "undefined") return;
  window.__juntosBridge = true;
  const J = { mute: 0, v: null };
  const now = () => Date.now();
  const post = (o) => {
    o.url = location.href;
    o.title = document.title;
    try { JuntosVideo.event(JSON.stringify(o)); } catch (e) {}
  };
  const isNetflix = () => location.host.indexOf("netflix.") >= 0;
  function pick() {
    let best = null, area = -1;
    for (const v of document.querySelectorAll("video")) {
      const r = v.getBoundingClientRect(), a = r.width * r.height + (v.paused ? 0 : 1e7);
      if (a > area) { area = a; best = v; }
    }
    return best;
  }
  function hook(v) {
    if (!v || v.__juntos) return;
    v.__juntos = true;
    const send = (t) => {
      if (now() < J.mute) return;
      post({ t: t, pos: Math.round(v.currentTime * 1000), playing: !v.paused });
    };
    v.addEventListener("play", () => send("play"));
    v.addEventListener("pause", () => send("pause"));
    v.addEventListener("seeked", () => send("seek"));
    if (!v.paused) send("play");
  }
  function netflixPlayer() {
    try {
      const vp = netflix.appContext.state.playerApp.getAPI().videoPlayer;
      return vp.getVideoPlayerBySessionId(vp.getAllPlayerSessionIds()[0]);
    } catch (e) { return null; }
  }
  // A playback error page (Netflix's "M7111-…", Disney+'s "Error Code 83"…): tell the app once per
  // code, so it can offer another way of presenting the player.
  let reported = "";
  setInterval(() => {
    const text = document.body ? document.body.innerText.slice(0, 4000) : "";
    const m = text.match(/\b(M7\d{3}-\d{3,4}(?:-\s*\d+)?|NW-\d+-\d+|S7\d{3}-\d+|F7\d{3}-\d+)\b/) ||
      text.match(/(?:C[oó]digo de error|Error Code)[:\s]*([A-Za-z0-9-]{2,20})/i);
    if (m && m[1] !== reported) { reported = m[1]; post({ t: "problem", code: m[1].replace(/\s/g, "") }); }
  }, 1500);
  setInterval(() => {
    const v = pick();
    if (v !== J.v) { J.v = v; hook(v); }
    post({ t: "tick", pos: v ? Math.round(v.currentTime * 1000) : -1, playing: v ? !v.paused : false });
  }, 700);
  window.__juntosApply = function (playing, pos) {
    const v = J.v || pick();
    if (!v) return;
    J.mute = now() + 1200;
    const nf = isNetflix() ? netflixPlayer() : null;
    if (Math.abs(v.currentTime * 1000 - pos) > 1200) {
      if (nf) nf.seek(pos); else v.currentTime = pos / 1000;
    }
    if (playing && v.paused) { if (nf) nf.play(); else v.play().catch(() => {}); }
    if (!playing && !v.paused) { if (nf) nf.pause(); else v.pause(); }
  };
})();
