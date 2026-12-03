import { ArrowLeft, Play } from "lucide-react";
import { initAudio, play } from "../audio";
import { useUI } from "../store";
import { Button } from "@/components/ui/button";

const CONTENT = [
  null,
  {
    title: "Armazenagem e entrega",
    subtitle: "Os produtos da fase 1 chegam ao recebimento em paletes.",
    steps: [
      ["1 · Armazene", "Use E na paleteira ou empilhadeira. Alinhe a carga a uma posição livre do porta-paletes."],
      ["2 · Expedição", "Retire um palete já armazenado e leve à área amarela de expedição."],
      ["3 · Empilhadeira", "W/S acelera e dá ré; A/D gira; R/F sobem e descem o garfo; E entra ou sai."],
      ["4 · Caixas coloridas", "E pega a caixa no balcão e coloca ou retira pela traseira do caminhão. Beni usa ENTER. A caçamba leva até 6 caixas."],
      ["5 · Motorista e carona", "F entra ou sai; Beni usa Ctrl direito. O primeiro dirige com WASD/setas, o segundo ocupa o carona. Pare antes de desembarcar."],
      ["6 · Entrega", "Siga a seta até a casa azul ou laranja. Retire a caixa na traseira e use E/ENTER na casa da mesma cor: +50 TurnoCoins."],
      ["7 · AGV", "Com 30% do contrato, o AGV é liberado. No ponto de carga, E/ENTER deposita uma carga; libere a faixa para ele partir e descarregar no estoque."],
      ["8 · Automatize", "Na estação junto à parede: nível 2 custa 30 coins, acelera e leva duas cargas; nível 3 custa 50 e libera outro AGV para expedição. Melhorias duram só este turno."],
      ["9 · Óleo", "Perto da poça, E/ENTER limpa por 1,5 s e dá +5 coins. Mover ou sofrer uma interrupção cancela a limpeza."],
    ],
  },
  {
    title: "Distribuição multimodal",
    subtitle: "Cada caixa ou palete tem uma etiqueta de destino.",
    steps: [
      ["1 · Leia", "Confira se a etiqueta pede Rodoviário, Ferroviário, Aéreo ou Marítimo."],
      ["2 · Transporte", "Caixas vão à mão com Espaço ou E (Beni: K ou ENTER). Paletes vão na paleteira: E/ENTER conecta e solta."],
      ["3 · Distribua", "Leve a carga à área com a mesma cor e sinalização da etiqueta."],
      ["4 · Evite infrações", "Leia a etiqueta antes de distribuir; modal errado, atraso ou queda de carga tiram pontos. E/ENTER limpa poças de óleo."],
    ],
  },
] as const;

export function LogisticsHowTo({ level }: { level: number }) {
  const start = useUI(s => s.start); const close = useUI(s => s.closeTutorial); const inGame = useUI(s => s.screen !== "menu");
  const content = CONTENT[level] ?? CONTENT[1];
  if (!content) return null;
  return <div className="fixed inset-0 z-50 overflow-y-auto bg-background/95 backdrop-blur-sm">
    <div className="plate mx-auto my-6 max-w-3xl overflow-hidden rounded-lg">
      <div className="hazard-stripes h-2" />
      <div className="p-5 md:p-7">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Turno Caótico · briefing da fase {level + 1}</div>
        <h2 className="mt-1 font-display text-5xl font-black uppercase">{content.title}</h2>
        <p className="mt-2 text-muted-foreground">{content.subtitle}</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">{content.steps.map(([title, text]) => <section key={title} className="rounded-md bg-background/60 p-4"><h3 className="font-display text-xl font-black uppercase text-primary">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{text}</p></section>)}</div>
        {level === 1 && <div className="mt-5 border-t border-border pt-3 text-sm"><strong>Câmera compartilhada:</strong> a pé, primeira pessoa com mouse/analógico direito; nos veículos, acompanha por trás. X interage e Y entra no caminhão no controle. Esc pausa e libera o mouse.</div>}
        <div className="mt-6 flex justify-end gap-2"><Button variant="outline" className="btn-steel" onClick={() => { play("click"); close(); }}><ArrowLeft /> Voltar</Button><Button className="btn-industrial" onClick={() => { initAudio(); play("click"); start(); }}><Play /> {inGame ? "Reiniciar turno" : "Iniciar turno"}</Button></div>
      </div>
    </div>
  </div>;
}
