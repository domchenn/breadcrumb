/**
 * The My Trails tab's stack (see TabStack; the folder keeps its old name, saved, so links keep
 * working). My Trails draws its own header.
 */
import { TabStack } from '@/components/TabStack'

export default function SavedLayout() {
  return <TabStack title="My Trails" header={false} />
}
