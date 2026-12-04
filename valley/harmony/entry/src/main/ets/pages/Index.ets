import { webview } from '@kit.ArkWeb';
import { displaySync } from '@kit.ArkGraphics2D';
import { display } from '@kit.ArkUI';
import { common } from '@kit.AbilityKit';

const ORIGIN='https://appassets.androidplatform.net/game/';
class DisplayInfo {
  current:number=0;
  modes:number[]=[];
}
class GameDisplay {
  target:number=120;
  sync:displaySync.DisplaySync=displaySync.create();
  controller:webview.WebviewController;
  enabled:boolean=false;
  active:boolean=false;
  waiting:boolean=false;
  constructor(controller:webview.WebviewController){this.controller=controller;}
  setTarget(value:number):void{
    if([30,60,90,120,144,210].indexOf(value)<0)return;
    this.target=value;
    const d=display.getDefaultDisplaySync();
    const modes=d.supportedRefreshRates;
    const max=modes&&modes.length?Math.max(...modes):Math.max(120,d.refreshRate);
    const rate=Math.min(value,max);
    this.sync.setExpectedFrameRateRange({min:rate,max:rate,expected:rate});
  }
  info():string {
    const d=display.getDefaultDisplaySync();
    const data=new DisplayInfo();data.current=d.refreshRate;data.modes=d.supportedRefreshRates??[d.refreshRate];
    return JSON.stringify(data);
  }
  startFrames():boolean{this.enabled=true;return true;}
  stopFrames():void{this.enabled=false;}
  start():void{
    if(this.active)return;
    this.active=true;this.setTarget(this.target);
    this.sync.on('frame',(info:displaySync.IntervalInfo)=>{
      if(!this.enabled||this.waiting)return;
      this.waiting=true;
      this.controller.runJavaScript('window.MilkwaDisplayFrame && window.MilkwaDisplayFrame('+String(info.timestamp/1e6)+')').then(()=>{this.waiting=false;}).catch(()=>{this.waiting=false;});
    });
    this.sync.start();
  }
  stop():void{if(this.active){this.sync.stop();this.sync.off('frame');this.active=false;this.waiting=false;}}
}
@Entry
@Component
struct Index{
  private controller:webview.WebviewController=new webview.WebviewController();
  private bridge:GameDisplay=new GameDisplay(this.controller);
  aboutToAppear():void {this.bridge.start();}
  aboutToDisappear():void {this.bridge.stop();}
  onPageShow():void {this.bridge.start();}
  onPageHide():void {this.bridge.stop();}
  private bundled(request:WebResourceRequest):WebResourceResponse {
    const result=new WebResourceResponse(),url=request.getRequestUrl().split('?')[0].split('#')[0];
    if(url.startsWith(ORIGIN)){
      const name=url.substring(ORIGIN.length);
      if(name.indexOf('..')<0 && /^[a-zA-Z0-9_./-]+$/.test(name)){
        try{
          const ctx=this.getUIContext().getHostContext() as common.UIAbilityContext;
          const bytes=ctx.resourceManager.getRawFileContentSync('game/'+name);
          const extension=name.substring(name.lastIndexOf('.')+1);
          const types:Record<string,string>={'js':'application/javascript','html':'text/html','css':'text/css','json':'application/json','glb':'model/gltf-binary','wasm':'application/wasm','png':'image/png','jpg':'image/jpeg','webp':'image/webp'};
          result.setResponseMimeType(types[extension]??'application/octet-stream');
          result.setResponseData(bytes.buffer as ArrayBuffer);result.setResponseEncoding('UTF-8');
          result.setResponseCode(200);result.setReasonMessage('OK');result.setResponseIsReady(true);return result;
        }catch(e){}
      }
    }
    result.setResponseCode(404);result.setReasonMessage('Not Found');result.setResponseData('');result.setResponseIsReady(true);return result;
  }
  build(){
    Stack(){
      Web({src:ORIGIN+'index.html',controller:this.controller})
        .width('100%').height('100%').javaScriptAccess(true).domStorageAccess(true)
        .javaScriptProxy({object:this.bridge,name:'EchoDisplay',methodList:['setTarget','info','startFrames','stopFrames'],controller:this.controller})
        .onInterceptRequest((e)=>this.bundled(e.request))
    }.width('100%').height('100%').backgroundColor('#29473F')
  }
}
