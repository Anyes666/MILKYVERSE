"""Local R&D only. Hunyuan3D-2mv, separate CPU / CUDA stages, no model downloads or game dependency.
Usage in an existing compatible Python environment: python -I -B offline_shape.py engine weights views output
Optional LANTERN_PYLIB is an isolated site directory for missing dependencies.
"""
import gc, hashlib, json, os, sys, time, threading, subprocess
from pathlib import Path
engine, weights, views, out=map(lambda x:Path(x).resolve(),sys.argv[1:5])
weights/='hunyuan3d-dit-v2-mv'
out.mkdir(exist_ok=True,parents=True)
start=time.monotonic()
os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',HF_DATASETS_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',TOKENIZERS_PARALLELISM='false')
if os.environ.get('LANTERN_PYLIB'):sys.path.insert(0,os.environ['LANTERN_PYLIB'])
sys.path.insert(0,str(engine/'src'/'Hunyuan3D-2'))
from PIL import Image
import psutil, yaml, torch
from safetensors.torch import load_file
from accelerate import init_empty_weights
from hy3dgen.shapegen.pipelines import Hunyuan3DDiTFlowMatchingPipeline,instantiate_from_config
MiB=2**20
torch.set_num_threads(4)
def global_vram():
    p=subprocess.check_output(['nvidia-smi','--query-gpu=memory.used,memory.free','--format=csv,noheader,nounits','-i','0'],creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
    return [int(n) for n in p.decode().strip().split(',')]
used,free=global_vram()
split=os.environ.get('LANTERN_SPLIT_CFG','1')=='1'
cap=min(free-1570,3008 if split else 3328)
if cap<(2870 if split else 2992):raise SystemExit(f'Not enough idle VRAM for the guarded trial ({free} MiB free)')
if psutil.virtual_memory().available/MiB<8500:raise SystemExit('Not enough spare system RAM for CPU staging')
device=torch.device('cuda:0')
torch.cuda.set_per_process_memory_fraction(cap*MiB/torch.cuda.get_device_properties(device).total_memory)
torch.cuda.reset_peak_memory_stats()
samples=[(used,free)]
stop=threading.Event()
def monitor():
    while not stop.wait(.7):
        try:samples.append(global_vram())
        except (OSError,subprocess.CalledProcessError):return
threading.Thread(target=monitor,daemon=True).start()
events=[]
def status(phase):
    torch.cuda.synchronize()
    free_now=torch.cuda.mem_get_info(device)[0]//MiB
    event=dict(phase=phase,seconds=round(time.monotonic()-start,2),allocatedMiB=torch.cuda.memory_allocated()//MiB,
               reservedMiB=torch.cuda.memory_reserved()//MiB,cudaFreeMiB=free_now,systemFreeSampleMiB=samples[-1][1])
    events.append(event);print(json.dumps(event),flush=True)
    if min(samples[-1][1],free_now)<850:raise MemoryError('Too little remaining headroom. Stopping trial.')
status('staging')
config=yaml.safe_load((weights/'config.yaml').read_text(encoding='utf-8'))
checkpoint=weights/'model.fp16.safetensors'
sd=load_file(str(checkpoint),device='cpu')
def component(name):
    with init_empty_weights():
        net=instantiate_from_config(config[name])
    prefix=name+'.'
    state={k[len(prefix):]:v for k,v in sd.items() if k.startswith(prefix)}
    mismatches=net.load_state_dict(state,strict=name!='vae',assign=True)
    if name=='vae':
        # The inference path decodes. The upstream training encoder is deliberately absent from some checkpoints.
        assert all(k.startswith(('encoder.','pre_kl.')) for k in mismatches.missing_keys),mismatches
        net.encoder=None;net.pre_kl=None
    assert not any(p.is_meta for p in net.parameters())
    return net.eval()
parts={k:component(k) for k in ('conditioner','model','vae')}
del sd
pipe=Hunyuan3DDiTFlowMatchingPipeline(**parts,scheduler=instantiate_from_config(config['scheduler']),
            image_processor=instantiate_from_config(config['image_processor']),device='cpu',dtype=torch.float16)
# Keep the native dense decoder. This engine's hierarchical grid rounds sub-unit steps to integer zero.
pipe.device=device
if split:
    # Each branch has identical weights but different conditioning. Execute sequentially
    # so only one set of intermediate attention and MLP tensors lives on the GPU.
    forward=pipe.model.forward
    def one_branch(x,t,contexts,**kwargs):
        if x.shape[0]!=2:return forward(x,t,contexts,**kwargs)
        assert kwargs.get('guidance') is None
        return torch.cat([forward(x[i:i+1],t[i:i+1],{key:v[i:i+1] for key,v in contexts.items()},**kwargs)
                          for i in range(2)],dim=0)
    pipe.model.forward=one_branch
def release(net):
    net.cpu();gc.collect();torch.cuda.empty_cache()
encode=pipe.encode_cond
decode=pipe._export
def staged_encode(*args,**kwargs):
    pipe.conditioner.to(device)
    status('image encoder')
    result=encode(*args,**kwargs)
    release(pipe.conditioner)
    pipe.model.to(device);status('sampling')
    return result
def staged_export(*args,**kwargs):
    release(pipe.model)
    pipe.vae.to(device);status('surface')
    result=decode(*args,**kwargs)
    release(pipe.vae)
    return result
pipe.encode_cond=staged_encode;pipe._export=staged_export
cams={n:Image.open(views/(n+'.png')) for n in ('front','left','back','right') if (views/(n+'.png')).is_file()}
assert 'front' in cams and all(img.mode=='RGBA' and img.getextrema()[3]==(0,255) for img in cams.values())
seed=231208;steps=30;resolution=256
def tick(i,t,values):
    if i%5==0 or i+1==steps:status('step '+str(i+1))
with torch.inference_mode():
    m=pipe(image=cams,num_inference_steps=steps,octree_resolution=resolution,num_chunks=3072,
           generator=torch.Generator(device).manual_seed(seed),guidance_scale=5.,
           output_type='trimesh',enable_pbar=False,callback=tick,callback_steps=1)[0]
assert m is not None and len(m.faces)>100
status('done')
stop.set()
target=out/'reconstructed.glb'
m.export(target)
report=dict(model='Hunyuan3D-2mv',weights=checkpoint.name,seed=seed,steps=steps,resolution=resolution,
  views={k:hashlib.sha256((views/(k+'.png')).read_bytes()).hexdigest() for k in cams},
  parameters='fp16, cfg 5, dense MC, 3072 queries per chunk',graphics=torch.cuda.get_device_name(),
  pytorch=torch.__version__,splitGuidance=split,allocatorCapMiB=cap,peakTorchAllocatedMiB=torch.cuda.max_memory_allocated()//MiB,
  peakTorchReservedMiB=torch.cuda.max_memory_reserved()//MiB,baselineUsedMiB=used,
  peakSampledDeviceUsedMiB=max(row[0] for row in samples),lowestSampledDeviceFreeMiB=min(row[1] for row in samples),
  samples=len(samples),triangles=len(m.faces),vertices=len(m.vertices),watertight=bool(m.is_watertight),
  bytes=target.stat().st_size,sha256=hashlib.sha256(target.read_bytes()).hexdigest(),events=events)
(out/'inference.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print(json.dumps({k:v for k,v in report.items() if k not in ('events','views')}),flush=True)

