import { ArrowUpRight, Boxes, PackageCheck } from "lucide-react";
import { useUI } from "../store";

export function LogisticsHud() {
  const hud = useUI(s => s.hud.logistics);
  if (!hud) return null;
  return <>
    <div className="absolute left-3 top-3 max-w-48 rounded-md bg-background/60 px-2 py-1.5 text-xs backdrop-blur-sm">
      {hud.mode === "warehouse" ? <>
        <div className="flex items-center gap-2"><Boxes className="h-3.5 w-3.5" /><span className="text-dock-azul" title="Caixas azuis">■ {hud.blue}</span><span className="text-dock-laranja" title="Caixas laranjas">■ {hud.orange}</span><span className="text-muted-foreground">/ 6</span></div>
        {hud.forkHeight !== null && <div className="mt-1 text-primary">Garfo ↕ {hud.forkHeight.toFixed(1)} m</div>}
        {hud.guide && <div className={`mt-1 flex items-center gap-1 ${hud.guide.color === 'azul' ? 'text-dock-azul' : 'text-dock-laranja'}`}><ArrowUpRight className="h-3.5 w-3.5" /> Casa {hud.guide.color} · {Math.round(hud.guide.distance)} m</div>}
      </> : <>
        <div className="flex items-center gap-1.5"><PackageCheck className="h-3.5 w-3.5 text-success" /> {hud.distributed} distribuídos</div>
      </>}
    </div>
    {hud.firstPerson && <div className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/80 bg-foreground/25 shadow-sm" />}
  </>;
}
