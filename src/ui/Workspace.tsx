import { Diagram2D } from '../renderers/device2d/Diagram2D';
import { DiagramSchematic } from '../renderers/schematic/DiagramSchematic';
import { useStore } from '../store/useStore';
import { CanvasToolbar } from './CanvasToolbar';

export function Workspace() {
  const view = useStore((s) => s.view);
  const running = useStore((s) => s.sim !== null);

  return (
    <main className={`workspace${running ? ' is-running' : ''}`}>
      {view === 'view2d' ? <Diagram2D /> : <DiagramSchematic />}
      <CanvasToolbar />
    </main>
  );
}
