import { bikeSvg } from './bike.js';
// 車身連同陰影只畫一次；輪子、曲柄、踏板各自一層，轉動時只搬動那幾層，手機才會順
const WHEEL = /<g transform="translate\((\d+) 192\)"><g class="spin"([^>]*)>(.*?)<\/g><\/g>/g, W = 390, H = 288, [CX, CY] = [180, 196];
export function mountBike(box, theme, id = theme) {   // 同一頁有兩台同色的車時，濾鏡編號要分開，不然藏起一台、另一台也會不見
  let wheels = '';
  const ped = theme === 'day' || theme === 'home' ? '#f5b414' : 'var(--soft)';
  const body = bikeSvg(theme).replace('class="bike"', 'class="body"')
    .replace(WHEEL, (_, x, look, spokes) => { wheels += `<svg class="part wheel" viewBox="-54 -54 108 108" aria-hidden="true" style="left:${(x - 54) / W * 100}%;top:${(192 - 54) / H * 100}%;width:${108 / W * 100}%"><g fill="none" stroke-linecap="round"${look}>${spokes}</g></svg>`; return ''; })
    .replace(/<path class="(arm|ped)"[^>]*\/>/g, '').replaceAll(`f-${theme}`, `f-${id}`).replaceAll(`b-${theme}`, `b-${id}`);
  const over = (cls, d, look) => `<svg class="part over ${cls}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}" stroke-linecap="round" ${look}/></svg>`;
  const foot = `M${CX - 9} ${CY}h18`, look = `stroke="${ped}" stroke-width="9"`;
  box.innerHTML = `<div class="bike">${wheels}${body}${over('arm', `M${CX} ${CY - 34}V${CY + 34}`, 'stroke="var(--tyre)" stroke-width="7"')}${over('foot', foot, look)}${over('foot', foot, look)}</div>`;
  const el = box.querySelector('.bike'), spin = [...el.querySelectorAll('.wheel')], arm = el.querySelector('.arm'), feet = [...el.querySelectorAll('.foot')];
  const turn = deg => {
    const a = deg * Math.PI / 180, x = Math.sin(a) * 34 / W * 100, y = -Math.cos(a) * 34 / H * 100;
    for (const w of spin) w.style.transform = `rotate(${deg * 2.2 % 360}deg)`;
    arm.style.transform = `rotate(${deg % 360}deg)`;
    feet.forEach((f, i) => { const k = i ? -1 : 1; f.style.transform = `translate(${x * k}%,${y * k}%)`; });
  };
  return { el, turn };
}
