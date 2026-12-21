/** Text with one *marked* part, which each language places for itself; `render` draws that part. */
export function Marked({ text, render }) {
  return text.split('*').map((part, index) => (index % 2 ? <span key={index}>{render(part)}</span> : part))
}
