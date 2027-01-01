import { Composition } from "remotion";
import { TopBoard } from "./Composition";
import { NewRelease } from "./NewRelease";
import { RankRise } from "./RankRise";
import { Anniversary } from "./Anniversary";
import { CoverPlayer } from "./CoverPlayer";
import { Duel } from "./Duel";
import { Zirve } from "./Zirve";
import { GtaCompare } from "./GtaCompare";
import { CanvasSong } from "./CanvasSong";
import { CanvasLyrics } from "./CanvasLyrics";
import { EraIntro } from "./EraIntro";
import { NRFragman } from "./NRFragman";
import { NRBulten } from "./NRBulten";
import { NRKilit } from "./NRKilit";
import { NRNeon } from "./NRNeon";
import { NRKaset } from "./NRKaset";
import { NRTahmin } from "./NRTahmin";
import { NRRadyo } from "./NRRadyo";
import { NRMesaj } from "./NRMesaj";
import { RiseRadar } from "./RiseRadar";
import { RiseTransfer } from "./RiseTransfer";
import { RiseRoket } from "./RiseRoket";
import { RiseKart } from "./RiseKart";
import { WeeklyRapor } from "./WeeklyRapor";
import { DailyGaleri } from "./DailyGaleri";
import { DailyGazete } from "./DailyGazete";
import { DailyPodyum } from "./DailyPodyum";
import { WeeklyCountdown } from "./WeeklyCountdown";
import { WeeklyClips } from "./WeeklyClips";
import { RiseYayin } from "./RiseYayin";
import { RiseTerminal } from "./RiseTerminal";
import board from "./data-board.json";
import fresh from "./data-new.json";
import rise from "./data-rise.json";
import anniv from "./data-anniv.json";
import player from "./data-player.json";
import duel from "./data-duel.json";
import zirve from "./data-zirve.json";
import gta from "./data-gta.json";
import cs from "./data-cs.json";
import cl from "./data-cl.json";
import eraintro from "./data-eraintro.json";
import nrvar from "./data-nrvar.json";
import risev from "./data-risev.json";
import wk from "./data-wk.json";
import wkc from "./data-wkc.json";
import dy from "./data-dy.json";

const FPS = 30;
const frames = (seconds: number) => Math.max(1, Math.round(seconds * FPS));

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="TopBoard"
        component={TopBoard}
        durationInFrames={frames(board.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NewRelease"
        component={NewRelease}
        durationInFrames={frames(fresh.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="RankRise"
        component={RankRise}
        durationInFrames={frames(rise.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="Anniversary"
        component={Anniversary}
        durationInFrames={frames(anniv.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="CoverPlayer"
        component={CoverPlayer}
        durationInFrames={frames(player.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1080}
      />
      <Composition
        id="EraIntro"
        component={EraIntro}
        durationInFrames={frames(eraintro.introSeconds + anniv.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      {/* "Yeni cikti" sablon ailesi: ortak veri dosyasi data-nrvar.json (her render tek sablonu isler) */}
      <Composition
        id="NRFragman"
        component={NRFragman}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NRBulten"
        component={NRBulten}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NRKilit"
        component={NRKilit}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NRNeon"
        component={NRNeon}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NRKaset"
        component={NRKaset}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NRTahmin"
        component={NRTahmin}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NRRadyo"
        component={NRRadyo}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="NRMesaj"
        component={NRMesaj}
        durationInFrames={frames(nrvar.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="RiseTerminal"
        component={RiseTerminal}
        durationInFrames={frames(risev.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="RiseYayin"
        component={RiseYayin}
        durationInFrames={frames(risev.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="RiseKart"
        component={RiseKart}
        durationInFrames={frames(risev.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="RiseRoket"
        component={RiseRoket}
        durationInFrames={frames(risev.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="RiseTransfer"
        component={RiseTransfer}
        durationInFrames={frames(risev.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="RiseRadar"
        component={RiseRadar}
        durationInFrames={frames(risev.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="WeeklyCountdown"
        component={WeeklyCountdown}
        durationInFrames={frames(wk.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="WeeklyRapor"
        component={WeeklyRapor}
        durationInFrames={frames(wk.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="WeeklyClips"
        component={WeeklyClips}
        durationInFrames={frames(wkc.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="DailyPodyum"
        component={DailyPodyum}
        durationInFrames={frames(dy.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="DailyGazete"
        component={DailyGazete}
        durationInFrames={frames(dy.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="DailyGaleri"
        component={DailyGaleri}
        durationInFrames={frames(dy.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="Duel"
        component={Duel}
        durationInFrames={frames(duel.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="Zirve"
        component={Zirve}
        durationInFrames={frames(zirve.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="CanvasLyrics"
        component={CanvasLyrics}
        durationInFrames={frames(cl.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="CanvasSong"
        component={CanvasSong}
        durationInFrames={frames(cs.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="GtaCompare"
        component={GtaCompare}
        durationInFrames={frames(gta.durationSeconds)}
        fps={FPS}
        width={1080}
        height={1920}
      />
    </>
  );
};
