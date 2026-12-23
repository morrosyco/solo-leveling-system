let voice = null;

// The System's voice: deep, slow, robotic (uses the phone's built-in speech)
export function speak(text, on = true) {
  if (!on || typeof window === "undefined" || !window.speechSynthesis) return;
  try {
    const u = new SpeechSynthesisUtterance(String(text).toLowerCase().slice(0, 140));
    if (!voice) {
      const vs = window.speechSynthesis.getVoices();
      voice =
        vs.find((v) => /^en[-_](US|GB)/i.test(v.lang) && /male|david|daniel|alex|fred|george/i.test(v.name)) ||
        vs.find((v) => /^en/i.test(v.lang)) ||
        null;
    }
    if (voice) u.voice = voice;
    u.pitch = 0.3;
    u.rate = 0.82;
    u.volume = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
