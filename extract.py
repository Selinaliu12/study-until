import re, sys
src, out = sys.argv[1:3]
s = open(src, encoding='utf-8').read()
css = re.search(r'<style>\n(.*?)</style>', s, re.S).group(1)
open(out + '/style.css', 'w', encoding='utf-8').write(css + open(out + '/extra.css', encoding='utf-8').read())
bike = s[s.index('function bike(t){'):s.index("document.querySelectorAll('[data-bike]')")].replace('function bike(t)', 'export function bikeSvg(t)')
turn = s[s.index('function turn(sel,deg){'):s.index('const data=[')].replace('function turn(sel,deg)', 'export function turnBike(s,deg)').replace('const s=$(sel),a=', 'const a=')
bike = bike.replace("t==='day'", "(t==='day'||t==='home')")   # 首頁的車跟選時間一樣，但濾鏡編號要分開
open(out + '/js/bike.js', 'w', encoding='utf-8').write('const C=[180,196];\n' + bike + turn)
