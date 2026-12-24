let context: AudioContext | undefined;

// Browsers cap the number of contexts per page and only let one start from a
// user gesture, so every sound on the page shares this one. Call it from a
// click or key handler.
export function audioContext(): AudioContext {
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  return context;
}
