import { UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';
export default class EntryAbility extends UIAbility {
  async onWindowStageCreate(stage:window.WindowStage):Promise<void>{
    const main=await stage.getMainWindow();
    await main.setPreferredOrientation(window.Orientation.AUTO_ROTATION_LANDSCAPE);
    await main.setWindowLayoutFullScreen(true);
    await main.setWindowSystemBarEnable([]);
    await main.setWindowKeepScreenOn(true);
    await stage.loadContent('pages/Index');
  }
}
