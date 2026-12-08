import DjPluginGate from '../../components/DjPluginGate'
import DjPrepWorkspace from '../../components/dj-prep/DjPrepWorkspace'

export default function DjPrep() {
  return (
    <DjPluginGate>
      <DjPrepWorkspace />
    </DjPluginGate>
  )
}
