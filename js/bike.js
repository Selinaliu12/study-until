const C=[180,196];
export function bikeSvg(t){
  const spokes=[0,30,60,90,120,150].map(a=>`<path d="M-52 0H52" transform="rotate(${a})"/>`).join('');
  const wheel=x=>`<g transform="translate(${x} 192)"><g class="spin" stroke="var(--thin)" stroke-width="2">${spokes}</g></g>`;
  return `<svg class="bike" viewBox="0 0 390 288" role="img" aria-label="架在發電架上的腳踏車" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <defs><filter id="f-${t}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="-3" dy="-3" stdDeviation="2.5" style="flood-color:var(--hi)"/><feDropShadow dx="3.5" dy="3.5" stdDeviation="3" style="flood-color:var(--lo)"/></filter>
  <linearGradient id="b-${t}"><stop stop-color="#f5b414" stop-opacity=".5"/><stop offset="1" stop-color="#f5b414" stop-opacity="0"/></linearGradient></defs>
  ${t==='night'?`<path class="beam" d="M298 108 390 66V206Z" fill="url(#b-night)"/>`:''}
  ${wheel(102)}${wheel(292)}
  <g filter="url(#f-${t})">
    <path d="M102 192 66 262M102 192 138 262M50 262H154" stroke="var(--metal)" stroke-width="9"/>
    <circle cx="102" cy="192" r="58" stroke="var(--tyre)" stroke-width="11"/><circle cx="292" cy="192" r="58" stroke="var(--tyre)" stroke-width="11"/>
    <rect x="18" y="176" width="26" height="34" rx="8" fill="var(--metal)"/>
  </g>
  <g stroke="var(--metal)" stroke-width="3"><circle cx="102" cy="192" r="51"/><circle cx="292" cy="192" r="51"/></g>
  <g filter="url(#f-${t})">
    <path d="M42 160A68 68 0 0 1 166 168L170 188 150 190Q134 154 98 152 66 150 42 160Z" fill="var(--cover)" stroke="var(--cover)" stroke-width="4"/>
    <path d="M240 151A66 66 0 0 1 344 151" stroke="var(--cover)" stroke-width="9"/>
    <path d="M256 74 278 78M260 98 312 98M296 90V106" stroke="var(--metal)" stroke-width="5"/>
    <path d="M152 106 148 90" stroke="var(--metal)" stroke-width="7"/>
    <path d="M102 192 180 196M102 192 163 142" stroke="var(--frame)" stroke-width="7"/>
    <path d="M152 106 180 196C224 196 250 160 257 90" stroke="var(--frame)" stroke-width="13"/>
    <path d="M257 90 292 192" stroke="var(--frame)" stroke-width="9"/><path d="M261 100 280 156" stroke="var(--frame)" stroke-width="19"/>
    <path d="M257 90 251 66" stroke="var(--frame)" stroke-width="9"/>
    <path d="M253 64 226 60" stroke="var(--seat)" stroke-width="9"/>
    <path d="M124 85Q146 78 172 87" stroke="var(--seat)" stroke-width="12"/>
    <path d="M272 50H326L317 90H280Z" fill="var(--seat)" stroke="var(--seat)" stroke-width="4"/>
    <circle cx="102" cy="192" r="8" fill="var(--metal)"/><circle cx="292" cy="192" r="8" fill="var(--metal)"/>
  </g>
  <path d="M275 60H323M277 70H321M279 80H319M286 52 289 89M299 52V89M312 52 309 89" stroke="var(--weave)" stroke-width="1.6"/>
  <path d="M187 201C226 198 252 168 262 112" stroke="var(--shine)" stroke-width="2"/>
  ${(t==='day'||t==='home')?'<path d="M31 212V288" stroke="var(--soft)" stroke-width="3"/>':''}
  <circle cx="294" cy="108" r="9" fill="${t==='sun'?'#fff6d8':'#f5b414'}" style="filter:drop-shadow(0 0 7px ${t==='sun'?'#fff':'#f5b414'})"/>
  <g filter="url(#f-${t})"><circle cx="180" cy="196" r="20" fill="var(--metal)"/><path class="arm" stroke="var(--tyre)" stroke-width="7"/></g>
  <path class="ped" stroke="${(t==='day'||t==='home')?'#f5b414':'var(--soft)'}" stroke-width="9"/>
  </svg>`;
}
export function turnBike(s,deg){
  const a=deg*Math.PI/180,x=Math.sin(a)*34,y=-Math.cos(a)*34,[p,q]=C;
  s.querySelector('.arm').setAttribute('d',`M${p+x} ${q+y}L${p-x} ${q-y}`);
  s.querySelector('.ped').setAttribute('d',`M${p+x-9} ${q+y}h18M${p-x-9} ${q-y}h18`);
  s.querySelectorAll('.spin').forEach(w=>w.setAttribute('transform',`rotate(${deg*2.2%360})`));
}
