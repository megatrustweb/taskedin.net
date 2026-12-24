// This stylesheet is editable in the Block's CSS tab and lives only in its sandbox.
export const landingStyles = `.studio {
  --paper: var(--color-surface, #fff);
  --ink: var(--color-text-primary, #27212f);
  --brand: var(--color-primary, #71509e);
  --accent: var(--brand);
  --mint: var(--color-secondary, #6ebbb9);
  --tint: color-mix(in srgb, var(--accent) 7%, var(--paper));
  --line: color-mix(in srgb, var(--ink) 15%, transparent);
  --night: color-mix(in srgb, var(--brand) 28%, #1d152b);
  color: var(--ink);
  background: var(--paper);
  border-radius: clamp(14px, 2vw, 28px);
  font-size: clamp(15px, 1.2vw, 17px);
  line-height: 1.62;
  overflow: clip;
  overflow-wrap: anywhere;
}
@media (prefers-color-scheme: dark) {
  .studio {
    color-scheme: dark;
    --paper: #201c2b;
    --ink: #f6f3fb;
    --accent: #d7b6ff;
    --night: #161120;
  }
}
section {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: clamp(24px, 3.6vw, 46px) clamp(18px, 6.6vw, 94px);
}
.pair { display: grid; gap: clamp(20px, 5vw, 78px); align-items: center; }
h1, h2, p, ul, ol, blockquote { margin: 0; padding: 0; }
h1, h2 {
  font-family: var(--font-heading, inherit);
  text-wrap: balance;
  line-height: 1.16;
  letter-spacing: -.03em;
}
h1 { font-size: clamp(32px, 4.2vw, 64px); }
h1 em { color: var(--accent); font-style: normal; }
h2 { font-size: clamp(23px, 2.55vw, 36px); }
:lang(ar) :is(h1, h2) { line-height: 1.45; letter-spacing: normal; }
.label { color: var(--accent); font-size: .83em; font-weight: 720; margin-block-end: 9px; }
.label b { font-size: 1.32em; padding-inline-end: 12px; border-inline-end: 1px solid var(--line); margin-inline-end: 9px; }
:is(h1, h2) + p { margin-block-start: 14px; }
ul, ol { list-style: none; }
.intro {
  background: linear-gradient(124deg, var(--tint) 40%, color-mix(in srgb, var(--mint) 22%, var(--tint)));
  padding-block: clamp(30px, 5.4vw, 76px);
}
.intro::before, .night::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset-block: -20%;
  inset-inline-end: -10%;
  inline-size: 74%;
  mask-image: radial-gradient(ellipse, #000 30%, transparent 70%);
  background: repeating-linear-gradient(-50deg, transparent 0 18px, var(--line) 19px, transparent 20px 29px);
}
.night {
  color: white;
  background: linear-gradient(120deg, var(--night) 18%, color-mix(in srgb, var(--brand) 65%, var(--night)));
}
.night::before { --line: #ffffff22; inset-inline-end: 30%; }
.night .label { color: color-mix(in srgb, var(--mint) 50%, white); }
summary { cursor: pointer; list-style: none; font-weight: 680; }
summary::-webkit-details-marker { display: none; }
summary::after { content: "+"; font-size: 1.1em; }
details[open] summary::after { content: "−"; }
.action summary {
  background: var(--brand);
  color: white;
  display: inline-flex;
  align-items: center;
  gap: 20px;
  padding: 9px 21px;
  min-block-size: 46px;
  margin-block-start: 20px;
  border-radius: 28px;
}
.action p {
  margin-block-start: 16px;
  border-inline-start: 3px solid var(--mint);
  padding-inline-start: 16px;
  text-align: start;
}
:focus-visible { outline: 3px solid var(--accent); outline-offset: 4px; }
.night :focus-visible { outline-color: white; }
.board {
  background: linear-gradient(132deg, var(--night), color-mix(in srgb, var(--brand) 47%, var(--night)));
  color: #fff;
  border-radius: 20px;
  padding: clamp(16px, 2.4vw, 32px);
  box-shadow: 0 20px 42px -18px #20133190;
}
.head, .board li, .people { display: flex; align-items: center; }
.head { justify-content: space-between; gap: 8px; margin-block-end: 12px; font-size: .85em; color: #e9def6; }
.people i {
  display: grid;
  place-items: center;
  inline-size: 32px;
  aspect-ratio: 1;
  border: 2px solid var(--night);
  border-radius: 50%;
  margin-inline-start: -6px;
  font-style: normal;
  font-weight: bold;
  color: var(--night);
  background: #d8c3f4;
}
.people i:nth-child(2) { background: #b3e5dc; }
.people i:last-child { background: #ffdbb8; }
.board strong { font-size: 1.28em; }
.meter { block-size: 5px; margin-block: 15px 10px; border-radius: 5px; background: #ffffff22; }
.meter::after { content: ""; display: block; inline-size: 33%; block-size: 100%; border-radius: inherit; background: var(--mint); }
.board li { --status: #b3e5dc; padding-block: 11px; gap: 10px; font-size: .93em; }
.board li + li { border-block-start: 1px solid #ffffff22; --status: #ffdbb8; }
.board li:last-child { --status: #e9def6; }
.board li i { inline-size: 9px; block-size: 9px; flex: none; border-radius: 50%; background: var(--status); }
small { margin-inline-start: auto; color: var(--status); text-align: end; }
ol, .handoff ul { display: grid; gap: 20px; margin-block-start: 22px; }
ol { counter-reset: step; }
ol li { border-block-start: 1px solid var(--line); padding-block-start: 14px; }
ol li::before { counter-increment: step; content: counter(step, decimal-leading-zero); color: var(--accent); font-weight: 750; }
ol strong { display: block; font-size: 1.1em; margin-block: 4px; }
.notes { background: var(--tint); }
blockquote {
  background: var(--paper);
  padding: clamp(18px, 2.2vw, 30px);
  border-inline-start: 4px solid var(--mint);
  border-radius: 4px 12px 12px 4px;
  font-size: 1.15em;
  box-shadow: 0 12px 36px -18px #10052840;
}
blockquote footer { color: var(--accent); font-size: .8em; font-weight: 650; padding-block-start: 14px; }
.timeline {
  background: repeating-linear-gradient(to right, #ffffff20 0 1px, transparent 1px 20%);
  border-inline-end: 1px solid #ffffff20;
  font-size: .86em;
}
.timeline div { display: grid; grid-template-columns: repeat(5, 1fr); text-align: center; }
.timeline strong {
  margin-block-start: 12px;
  display: block;
  inline-size: 42%;
  text-align: center;
  padding: 6px;
  border-radius: 7px;
  color: var(--night);
  background: white;
}
.timeline strong:nth-of-type(2) { margin-inline-start: 32%; background: #b3e5dc; }
.timeline strong:last-child { margin-inline-start: auto; inline-size: 32%; background: #e9d9fb; }
.review details { border-block-end: 1px solid var(--line); }
.review summary { padding-block: 13px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.review summary::after { color: var(--accent); }
.review details p { padding-block-end: 14px; }
.handoff { background: color-mix(in srgb, var(--mint) 14%, var(--paper)); }
.handoff li, button { font: inherit; color: inherit; text-align: start; }
.handoff li { display: flex; align-items: center; background: var(--paper); border-radius: 10px; }
.handoff li:not(:has(button)), button[aria-pressed] { padding: 14px; }
button { border: 0; background: none; min-block-size: 44px; cursor: pointer; }
button[aria-pressed] { display: flex; gap: 12px; align-items: center; inline-size: 100%; border-radius: inherit; }
.handoff li:not(:has(button))::before, button[aria-pressed]::before { content: "✓"; color: var(--accent); font-weight: 800; }
.handoff li:not(:has(button))::before { margin-inline-end: 12px; }
button[aria-pressed="false"]::before { content: "○"; }
button[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--mint); }
.progress { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.progress button { color: var(--accent); font-weight: 700; }
.progress button:disabled { color: inherit; opacity: .58; cursor: default; }
output { font-size: .9em; font-weight: 650; }
.closing { text-align: center; }
.closing p { max-inline-size: 62ch; margin-inline: auto; }
.closing summary { background: white; color: var(--night); }
@media (max-width: 719px) {
  section { padding-block: 20px; }
  .studio { font-size: 14px; }
  .label { margin-block-end: 5px; }
  .intro { padding-block: 22px; }
  .pair, ol, .handoff ul { gap: 12px; }
  ol, .handoff ul { margin-block-start: 14px; }
  ol li { padding-block-start: 10px; }
  ol li::before { float: inline-start; margin-inline-end: 9px; font-size: 1.1em; }
  ol strong { margin-block-start: 0; }
  .handoff li:not(:has(button)), button[aria-pressed] { padding: 9px 12px; min-block-size: 44px; }
  .timeline strong { margin-block-start: 8px; }
  .action summary { margin-block-start: 14px; }
  .review summary { padding-block: 11px; }
  .board li { padding-block: 7px; }
  .intro::before { inset-block-start: 24%; inline-size: 120%; }
  :lang(en) .studio { line-height: 1.5; }
}
@media (min-width: 720px) {
  .pair { grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); }
  .notes blockquote { order: -1; }
  ol, .handoff ul { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (prefers-reduced-motion: no-preference) {
  .intro::before, .night::before { animation: tide 24s ease-in-out infinite alternate; }
  .calendar::before { animation-direction: alternate-reverse; }
  .action summary, .board, blockquote, .timeline strong { transition: transform .25s ease; }
  .action summary:hover, .board:hover, blockquote:hover, .timeline strong:hover { transform: translateY(-3px); }
  @keyframes tide { to { transform: rotate(9deg) scale(1.15) translateY(7%); } }
}`;
