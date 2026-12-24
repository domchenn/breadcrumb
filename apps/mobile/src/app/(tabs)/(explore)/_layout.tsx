/**
 * The Home tab's stack (see TabStack): Home draws its own header (the logo). The folder
 * keeps its old name, (explore), so links and the tab's state stay the same.
 */
import { TabStack } from '@/components/TabStack'

export default function ExploreLayout() {
  return <TabStack title="Home" header={false} />
}
