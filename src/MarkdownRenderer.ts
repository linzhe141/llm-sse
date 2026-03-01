import { createMarkdownRenderer } from 'vue-mdr'
import EchartRenderer from './EchartRenderer.vue'
import Placeholder from './Placeholder.vue'
export const MarkdownRenderer = createMarkdownRenderer({
  echart: {
    renderer: EchartRenderer,
    placeholder: Placeholder,
  },
})
