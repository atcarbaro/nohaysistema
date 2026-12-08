let audio: AudioContext | undefined;
export function sound(stamp: boolean) {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const now = audio.currentTime;
    oscillator.type = stamp ? "triangle" : "sine";
    oscillator.frequency.setValueAtTime(stamp ? 135 : 580, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      stamp ? 45 : 370,
      now + 0.1,
    );
    gain.gain.setValueAtTime(stamp ? 0.35 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.16);
  } catch {
    /* The game is playable on systems without Web Audio. */
  }
}
