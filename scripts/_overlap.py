import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
zk = json.load(open(os.path.join(ROOT, 'public/wordbanks/zhongkao.json'), encoding='utf-8'))
gk = json.load(open(os.path.join(ROOT, 'public/wordbanks/gaokao.json'), encoding='utf-8'))
zk_map = {w['word']: w for w in zk if w.get('examples')}
gk_words = [w['word'] for w in gk]
overlap = [w for w in gk_words if w in zk_map]
print(f'gaokao total={len(gk)}')
print(f'zhongkao with examples={len(zk_map)}')
print(f'overlap={len(overlap)} ({len(overlap)*100/len(gk):.1f}%)')
print(f'gaokao unique={len(gk)-len(overlap)}')
print('first 10 overlap:', overlap[:10])
# 输出 gaokao 独有词前 20 个
uniq = [w for w in gk_words if w not in zk_map]
print('first 30 unique:', uniq[:30])
