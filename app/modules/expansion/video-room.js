/**
 * Health Vibe AI - Video visit between one patient and one doctor (#995-#997)
 *
 * Audio and video go straight between the two devices, encrypted by WebRTC, and
 * nothing is recorded. Firestore only carries the connection details, which are
 * deleted when the call ends. There is no relay (TURN) server, so some mobile and
 * company networks cannot connect; the screen then says so.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) {
    root.HealthVibes = root.HealthVibes || {};
    root.HealthVibes.Expansion = Object.assign(root.HealthVibes.Expansion || {}, { VideoRoom: api });
  }
})(typeof window !== "undefined" ? window : null, function (root) {
  "use strict";
  const ICE = [{ urls: "stun:stun.l.google.com:19302" }];
  const CONNECT_TIMEOUT = 30000;

  const supported = () => Boolean(root && root.RTCPeerConnection && root.navigator.mediaDevices && root.navigator.mediaDevices.getUserMedia);

  /** Waits until the connection details are complete, so one write is enough. */
  function gathered(pc, ms = 5000) {
    if (pc.iceGatheringState === "complete") return Promise.resolve();
    return new Promise(resolve => {
      const timer = setTimeout(resolve, ms);
      pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(timer); resolve(); } });
    });
  }

  /**
   * @param {object} o role ("doctor" | "patient"), session {id, offer, offerId}, store,
   *   onRemote(stream), onState("waiting" | "connecting" | "connected" | "failed" | "ended")
   */
  async function join(o) {
    const media = await root.navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 } }, audio: { echoCancellation: true } });
    const pc = new root.RTCPeerConnection({ iceServers: ICE });
    let stopWatch = () => {}, timer = null, closed = false;
    const close = async (state, remove) => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      stopWatch();
      media.getTracks().forEach(t => t.stop());
      pc.close();
      if (remove) { try { await o.store.endVideo(o.session.id); } catch (_) { /* the other side already removed it */ } }
      o.onState(state);
    };
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => close("failed", true), CONNECT_TIMEOUT); };
    media.getTracks().forEach(t => pc.addTrack(t, media));
    pc.addEventListener("track", e => o.onRemote(e.streams[0]));
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "connected") { clearTimeout(timer); o.onState("connected"); }
      if (pc.connectionState === "failed") close("failed", true);
    });
    try {
      if (o.role === "doctor") {
        await pc.setLocalDescription(await pc.createOffer());
        await gathered(pc);
        await o.store.openVideo(o.session, pc.localDescription.sdp);
        o.onState("waiting");
      } else {
        o.onState("connecting");
        await pc.setRemoteDescription({ type: "offer", sdp: o.session.offer });
        await pc.setLocalDescription(await pc.createAnswer());
        await gathered(pc);
        await o.store.answerVideo(o.session.id, pc.localDescription.sdp);
        arm();
      }
      if (!closed) stopWatch = o.store.watchVideo(o.session.id, async s => {
        if (!s) { close("ended", false); return; }
        if (o.role === "doctor" && s.answer && !pc.currentRemoteDescription && pc.signalingState === "have-local-offer") {
          o.onState("connecting");
          arm();
          try { await pc.setRemoteDescription({ type: "answer", sdp: s.answer }); } catch (_) { close("failed", true); }
        }
      });
    } catch (err) { await close("failed", true); throw err; }
    const toggle = kind => { const t = media.getTracks().find(x => x.kind === kind); if (!t) return false; t.enabled = !t.enabled; return t.enabled; };
    return { local: media, toggleMic: () => toggle("audio"), toggleCamera: () => toggle("video"), hangUp: () => close("ended", true) };
  }

  return { supported, gathered, join };
});
