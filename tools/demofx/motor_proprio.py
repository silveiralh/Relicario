# Troca o three.quarks da demo pelo motor próprio do jogo (src/render/particulas.ts).
# Chamado por build_engine.py no texto já gerado. Mesmas contas: ver tools/particulas/README.md.
import re

def patch(s):
    reps=[
     ("} from 'three.quarks';\n", "} from 'three.quarks';\nimport { BatchedRenderer as Motor, makeSystem } from '../render/particulas';\nimport { QUARKS } from '../render/waterfx';\n"),
     ("const QB=new BatchedRenderer();api.world.add(QB);", "const QB=new BatchedRenderer();api.world.add(QB);const MOTOR=QUARKS?null:new Motor();if(MOTOR)api.world.add(MOTOR);"),
     ("const mode=o.mode??RenderMode.BillBoard;\n", "const mode=o.mode??RenderMode.BillBoard;\n if(MOTOR&&!ig&&(mode===RenderMode.BillBoard||mode===RenderMode.StretchedBillBoard)){const c1=o.c1??col(),c2=o.c2??o.c1??col2();const a=(o.a??1)*(o.add!==false&&!STYLE?Math.min(1,dim()+.12):1);const ps=makeSystem(MOTOR,S,{...o,c1,c2,a,material:qm(o.tex||'drop',o.add!==false),stretch:mode===RenderMode.StretchedBillBoard});qsys.add(ps);return ps}\n"),
     ("  QB.update(dt); qsys.forEach", "  QB.update(dt); if (MOTOR) MOTOR.update(dt); qsys.forEach"),
    ]
    for a,b in reps:
        assert s.count(a)==1,(a,s.count(a))
        s=s.replace(a,b)
    return s

def final(s):
    # import do quarks -> motor próprio
    s2,n=re.subn(r"import \{BatchedRenderer,ParticleSystem,RenderMode,[^\n]*\} from 'three\.quarks';\nimport \{ BatchedRenderer as Motor, makeSystem \} from '../render/particulas';\nimport \{ QUARKS \} from '../render/waterfx';\n",
      "import { BatchedRenderer as Motor, makeSystem, RenderMode, SphereEmitter, ConeEmitter, CircleEmitter } from '../render/particulas';\n", s); assert n==1,'imp'; s=s2
    a="const QB=new BatchedRenderer();api.world.add(QB);const MOTOR=QUARKS?null:new Motor();if(MOTOR)api.world.add(MOTOR);"
    assert s.count(a)==1; s=s.replace(a,"const MOTOR=new Motor();api.world.add(MOTOR);const qsys=new Set();".replace("const qsys=new Set();",""))
    s2,n=re.subn(r"const C4=\(c,a=1\)=>\{[^\n]*\n","",s); assert n==1,'c4'; s=s2
    # QS inteiro -> motor próprio (STYLE é sempre 0 no jogo; Trail e Mesh não são usados)
    i=s.index("function QS(o){"); j=s.index("qsys.add(ps);return ps}\n",i)
    j=s.index("qsys.add(ps);return ps}\n",j+10)  # o segundo (fim da função original)
    j+=len("qsys.add(ps);return ps}\n")
    s=s[:i]+("function QS(o){if(LITE)o={...o,n:o.n?Math.ceil(o.n*.5):o.n,rate:(o.rate||0)*.5};if(sch.k==='so'&&o.add!==false)o={...o,add:false};\n"
     " // motor próprio de partículas (src/render/particulas.ts), com as mesmas contas do three.quarks\n"
     " const c1=o.c1??col(),c2=o.c2??o.c1??col2();const a=(o.a??1)*(o.add!==false?Math.min(1,dim()+.12):1);\n"
     " const ps=makeSystem(MOTOR,S,{...o,c1,c2,a,material:qm(o.tex||'drop',o.add!==false),stretch:o.mode===RenderMode.StretchedBillBoard});qsys.add(ps);return ps}\n")+s[j:]
    a="  QB.update(dt); if (MOTOR) MOTOR.update(dt); qsys.forEach"
    assert s.count(a)==1; s=s.replace(a,"  MOTOR.update(dt); qsys.forEach")
    return s

def motor_proprio(s):
    return final(patch(s))
