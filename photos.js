// 行きたい候補の写真。見る人のブラウザが Wikimedia Commons から直接読み込む（再利用できるライセンスのみ、撮影者とライセンスを表示）
{
const P = { // 候補名に含まれる言葉: Commons の検索語
  'カオサンロード': 'Khaosan Road', 'ゾウと水浴び': 'elephant bathing Thailand', 'ムエタイの体験': 'Muay Thai training', 'ムエタイ観戦': 'Rajadamnern Stadium', '料理教室': 'Thai cooking class', 'ロングテール': 'longtail boat khlong Bangkok', 'カリプソ': 'Asiatique Bangkok', 'マッサージ': 'Thai massage', 'ウェイクボード': 'wakeboarding Thailand', '屋内スカイ': 'indoor skydiving wind tunnel', 'タンデム': 'tandem skydiving Thailand', 'ラン島': 'Koh Larn beach', 'ヤワラート': 'Yaowarat night', 'マハナコン': 'MahaNakhon', 'ルーフトップ': 'Bangkok rooftop bar night', 'チャトゥチャック': 'Chatuchak market', 'トゥクトゥク': 'tuk-tuk Bangkok night', 'クルーズ': 'Chao Phraya night cruise', 'ムーカタ': 'mu kratha', 'ジョッド': 'Jodd Fairs', 'シーナカリン': 'Train Night Market Srinakarin', 'バンクラチャオ': 'Bang Krachao', 'タラートノイ': 'Talat Noi', 'クロントゥーイ': 'Khlong Toei market', 'デザインウィーク': 'Charoenkrung Road Bangkok', 'アムパワー': 'Amphawa floating market', 'カンチャナブリー': 'Erawan waterfall', 'カオヤイ': 'Khao Yai elephant', 'シーチャン': 'Ko Sichang', '花市場': 'Pak Khlong Talat', 'サイクリング': 'Bangkok night cycling', '屋台の食べ歩き': 'Khaosan Road food stall'
};
const store = (() => { try { return JSON.parse(localStorage.getItem('thai2027.photos1')) || {}; } catch (e) { return {}; } })();
const plain = s => new DOMParser().parseFromString(s || '', 'text/html').body.textContent.trim().slice(0, 40);
const find = async q => {
  if (q in store) return store[q];
  const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: 6, gsrsearch: q, gsrlimit: 12, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: 640 });
  const res = await fetch(u); if (!res.ok) throw new Error(res.status);
  const pages = Object.values((await res.json()).query?.pages || {}).sort((a, b) => a.index - b.index);
  let hit = null;
  for (const pg of pages) { const i = pg.imageinfo?.[0], m = i?.extmetadata, lic = m?.LicenseShortName?.value || '';
    if (i?.thumburl && /^(CC BY|CC0|Public domain)/.test(lic) && i.width > i.height * 1.1 && /\.jpe?g$/i.test(i.url)) { hit = { src: i.thumburl, page: i.descriptionurl, by: plain(m.Artist?.value), lic }; break; } }
  store[q] = hit; try { localStorage.setItem('thai2027.photos1', JSON.stringify(store)); } catch (e) {}
  return hit;
};
let chain = Promise.resolve();
const show = card => { chain = chain.then(async () => {
  const name = card.querySelector('h3').textContent, key = Object.keys(P).find(k => name.includes(k)); if (!key) return;
  const p = await find(P[key]); if (!p) return;
  const f = document.createElement('figure'), img = new Image(), c = document.createElement('figcaption'), a = document.createElement('a');
  img.src = p.src; img.alt = name.replace(/^\d+/, '') + 'のイメージ写真'; img.loading = 'lazy'; img.onerror = () => f.remove();
  a.href = p.page; a.target = '_blank'; a.rel = 'noopener'; a.textContent = `イメージ写真：${p.by || '撮影者不明'}（${p.lic}）`;
  c.append(a); f.append(img, c); card.prepend(f);
}).catch(() => {}); };
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); show(e.target); } }), { rootMargin: '300px' });
document.querySelectorAll('.spot').forEach(c => io.observe(c));
}
