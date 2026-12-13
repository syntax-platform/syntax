import json
p=r'C:/Users/thetj/.claude/projects/C--Users-thetj--t3-worktrees-syntax-t3-4f310a18-c321d3431be76938/b2b9a5aa-4fc1-4622-980d-2ef136a4d507.jsonl'
cmd=None
for line in open(p,encoding='utf8'):
    if '.sx-hp-legend small' in line and 'tool_use' in line:
        o=json.loads(line)
        for c in o['message']['content']:
            if c.get('type')=='tool_use' and 'command' in c.get('input',{}) and '.sx-hp-legend small' in c['input']['command']: cmd=c['input']['command']
a=cmd.index("<<'E'")+6; b=cmd.rindex("\nE\n")
src=cmd[a:b].replace('   Skeleton"','   Loading Skeletons"')
open('css1.py','w',encoding='utf8').write(src); print(len(src), src[:40])