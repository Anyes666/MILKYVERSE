/** Original line art shared by the family portraits and invitation ledger. */
const marks={
  rain:'M12 2q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8ZM5 15l-2 4m8-1-2 4m10-7-2 4',
  story:'M12 6Q7 2 2 5v14q5-3 10 0 5-3 10 0V5q-5-3-10 1v13M6 9l3 1m-3 3 3 1m7-4 3-1',
  draw:'M12 1v2m-4 0h8l1 3q9 6-1 11H8Q-2 12 7 6l1-3M7 6h10m-6 0q-4 6 0 11m2-11q4 6 0 11m-5 2h8m-4 0v4',
  team:'M8 4a4 4 0 1 1 0 8 4 4 0 1 1 0-8ZM1 20q0-6 7-6t7 6m0-15a3.5 3.5 0 0 1 0 7m2 2q5 1 5 6',
  run:'M12 2q4 4 9 4-1 12-9 16Q4 18 3 6q5 0 9-4Zm0 5 1.4 3.6L17 12l-3.6 1.3L12 17l-1.4-3.7L7 12l3.6-1.4Z',
  close:'M6 6l12 12M6 18 18 6',
  model:'M12 2 2 7v10l10 5 10-5V7L12 2Zm0 10L2 7m10 5 10-5m-10 5v10M7 4.5l10 5',
  loupe:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6M7 10h6m-3-3v6',
  ticket:'M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4ZM9 9l2 3-2 3-2-3ZM16 6v2m0 3v2m0 3v2',
  check:'M4 12l5 5L20 6',lock:'M5 10h14v11H5zm3 0V7a4 4 0 0 1 8 0v3m-4 4v3',
  next:'M4 12h16m-6-6 6 6-6 6',star:'M12 2q2 8 10 10-8 2-10 10Q10 14 2 12 10 10 12 2Z'
};
export const mark=(key:keyof typeof marks)=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${marks[key]}"/></svg>`;

// Deterministic positions keep the sky still while inspecting the other portraits.
export function valleyNight(){
  const stars=Array.from({length:96},(_,i)=>{
    const x=(i*353+41)%1440,y=(i*i*11+43*i+27)%590;
    return i%11?`<circle cx="${x}" cy="${y}" r="${.65+i%4*.4}" opacity="${.2+i%5*.1}"/>`
      :`<path d="M${x} ${y}l1.5 6 4 1-4 1-1.5 6-1.5-6-4-1 4-1Z"/>`;
  }).join('');
  return `<svg class="lm-sky" viewBox="0 0 1440 800" preserveAspectRatio="none" aria-hidden="true" stroke="none">
    <g fill="#fff1b8">${stars}</g>
    <path fill="#416076" opacity=".64" d="M0 492q62-4 144 36t120 0l50-26q40-18 119 23t138 12q116-58 178-10t124 8l150-75q86-50 171 8t138 8l108-66v390H0Z"/>
    <path fill="#1b3c54" d="M0 447q86 13 142 67t177 45q113-11 190 60l101 42H0Zm1440 15q-41 57-141 70t-143 43q-92 51-164 42l-212 42h660Z"/>
    <path fill="#11263f" d="M0 562q150 42 198 86l220 19-88 4q67 17 78 37l176 92H0Zm1440-27q-86 23-180 91l-93 28-173 14 155 9-90 55-204 68h585Z"/>
    <path fill="#11233e" opacity=".52" d="M0 654h1440v146H0Z"/>
    <path stroke="#ffd999" opacity=".28" d="M261 673h280m-33 8h76m-289 44h195m-83-6h113m367-51h137m-37 5h58m26 14h170m-57 7h-65M497 756h231m-64 8h121m-91 8h47"/>
  </svg>`;
}

// A paper lantern built in layers: brass fittings, silk ribs, tassel and a lit wick.
export const lanternArt=`<svg class="lm-lamp" aria-hidden="true" viewBox="0 0 260 322" stroke="#ffcf7d">
  <defs>
    <radialGradient id="lm-paper" cy=".58" r=".62"><stop stop-color="#fffdd2"/><stop offset=".47" stop-color="#ffcf69"/><stop offset="1" stop-color="#ee6145"/></radialGradient>
    <linearGradient id="lm-brass" x2="0" y2="1"><stop stop-color="#ffd785"/><stop offset=".5" stop-color="#ae643e"/><stop offset="1" stop-color="#ffe1a2"/></linearGradient>
  </defs>
  <g stroke-width="4"><path d="M99 42q31-65 62 0M121 227q24 18 4 35m14-35q-24 18-4 35"/>
  <path fill="url(#lm-brass)" d="M78 40h104l3 22H75ZM74 209h112l-4 21H78Z"/></g>
  <path fill="url(#lm-paper)" stroke-width="3" d="M78 57C-9 91 9 187 78 214H182C251 187 269 91 182 57Z"/>
  <path stroke="#ab4934" opacity=".53" stroke-width="3" d="M94 57C37 80 34 190 94 214M166 57c57 23 60 133 0 157M118 57c-27 40-27 117 0 157M142 57c27 40 27 117 0 157"/>
  <path stroke="#ffecaa" stroke-width="3" d="M43 82q87 23 174 0M40 186q90-20 180 0"/>
  <path fill="#ac4839" stroke="#ffeb94" stroke-width="3" d="M130 94q11 32 43 42-32 9-43 42-11-33-43-42 32-10 43-42Z"/>
  <path fill="#ffeb94" d="M130 116l13 20-13 20-13-20Z"/>
  <path fill="#e66d4b" d="M124 259h12l9 46-13-4-5 11-12-4Z"/>
  <circle cx="130" cy="257" r="8" fill="url(#lm-brass)"/>
</svg>`;
